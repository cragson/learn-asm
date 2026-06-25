/*
 * learn-asm — UI controller. Wires the catalog, editor, debugger and the
 * compile-option panel to the engine abstraction. No code runs on a server;
 * everything here drives the in-browser engines.
 */
(function () {
  'use strict';
  var ASM = window.ASM;
  var $ = function (id) { return document.getElementById(id); };
  var ARCH_ORDER = ['x64', 'x86', 'arm', 'mips', 'ppc'];

  // ---- persistent state ---------------------------------------------
  var LS = {
    code: function (a, p) { return 'asm:code:' + a + ':' + p; },
    solved: 'asm:solved', last: 'asm:last'
  };
  function loadSolved() { try { return new Set(JSON.parse(localStorage.getItem(LS.solved) || '[]')); } catch (e) { return new Set(); } }
  function saveSolved(s) { try { localStorage.setItem(LS.solved, JSON.stringify(Array.from(s))); } catch (e) {} }

  var state = {
    archId: 'x64',
    engineMode: 'auto',
    problemId: ASM.problems[0].id,
    caseIdx: 0,
    solved: loadSolved(),
    session: null,
    opts: { aslr: false, pie: false, canary: false, endian: null, maxSteps: 2000000, seed: 0x1234 },
    cflags: { opt: 'O0', debug: true, compiler: 'g++' },
    sortDir: 'asc', hideSolved: false, collapsed: new Set(), lcol: false, rcol: false,
    breakpoints: new Set()        // debugger breakpoints (instruction indices)
  };
  function saveUi() {
    try { localStorage.setItem('asm:ui', JSON.stringify({ ver: 2, sortDir: state.sortDir, hideSolved: state.hideSolved, collapsed: Array.from(state.collapsed), lcol: state.lcol, rcol: state.rcol })); } catch (e) {}
  }
  // an exercise may be limited to certain ISAs (e.g. Windows calling conventions)
  function available(p) { return !!(p && p.ctf) || !p.arches || p.arches.indexOf(state.archId) >= 0; }   // CTF runs on Unicorn — not gated by the JS-VM ISA

  // ---- helpers ------------------------------------------------------
  function arch() { return ASM.arch[state.archId]; }
  function problem() { return ASM.problemById[state.problemId]; }
  function toast(msg, isErr) {
    var t = document.createElement('div');
    t.className = 'toast' + (isErr ? ' err' : '');
    t.textContent = msg; document.body.appendChild(t);
    requestAnimationFrame(function () { t.classList.add('show'); });
    setTimeout(function () { t.classList.remove('show'); setTimeout(function () { t.remove(); }, 250); }, 2600);
  }

  // ---- arch + engine selectors --------------------------------------
  function initArchSelect() {
    var sel = $('archSel');
    ARCH_ORDER.forEach(function (id) {
      if (!ASM.arch[id]) return;
      var o = document.createElement('option');
      o.value = id; o.textContent = ASM.arch[id].name; sel.appendChild(o);
    });
    sel.value = state.archId;
    sel.addEventListener('change', function () {
      persistCode();
      state.archId = sel.value;
      // if the current exercise isn't available on this ISA, jump to one that is
      if (!available(problem())) {
        var f = ASM.problems.filter(available)[0];
        if (f) { state.problemId = f.id; state.caseIdx = 0; }
      }
      invalidateSession();
      loadEditorForCurrent();
      renderAll();
    });
    $('engineSel').addEventListener('change', function () {
      state.engineMode = $('engineSel').value; invalidateSession();
      updateEngineStatus(); renderMachineCode();
    });
  }

  function updateEngineStatus() {
    var d = ASM.engine.describe(state.archId, state.engineMode);
    var el = $('engineStatus');
    el.textContent = d.label;
    el.className = 'status ' + d.backend;
    $('regEngineTag').textContent = '· ' + (d.backend === 'wasm' ? 'Unicorn' : 'JS');
    $('execNote').textContent = 'Executes via: ' + d.label;
  }

  // ---- problem list -------------------------------------------------
  function problemSolved(p) {
    return ARCH_ORDER.some(function (a) { return state.solved.has(a + ':' + p.id); });
  }
  var ARCH_SHORT = { x64: 'x64', x86: 'x86', arm: 'ARM', mips: 'MIPS', ppc: 'PPC' };
  // short label of the ISAs an exercise supports, in display order (e.g. "x86/x64")
  function availArchLabel(p) {
    return (p.arches || ARCH_ORDER).slice()
      .sort(function (a, b) { return ARCH_ORDER.indexOf(a) - ARCH_ORDER.indexOf(b); })
      .map(function (id) { return ARCH_SHORT[id] || id; }).join('/');
  }
  // CTF challenges wear cheekier difficulty labels (internal p.difficulty stays Easy/…/Expert for sorting)
  var CTF_DIFF = { Easy: 'Script Kiddie', Medium: 'AI will replace you', Hard: 'okay', Expert: 'stinky nerd' };
  function diffLabel(p) { return (p && p.ctf && CTF_DIFF[p.difficulty]) || (p ? p.difficulty : ''); }
  function makeProbItem(p) {
    var item = document.createElement('div');
    item.dataset.id = p.id;
    var ok = available(p);
    item.className = 'prob-item' + (p.id === state.problemId ? ' active' : '') + (ok ? '' : ' unavailable') +
      (p.ctf && p.difficulty === 'Expert' ? ' ctf-expert' : '');   // scary-hard: red lightning treatment
    var badge = ok ? '' : ('<span class="parch" title="Not available on ' + arch().name +
      ' — only ' + availArchLabel(p) + '. Click to switch ISA.">' + availArchLabel(p) + '</span>');
    var sparks = (p.ctf && p.difficulty === 'Expert')   // floating glowing lightning particles (animated in CSS)
      ? '<span class="ctf-sparks" aria-hidden="true">' + new Array(13).join('<i class="ctf-spark"></i>') + '</span>' : '';
    item.innerHTML = sparks + '<span class="dot' + (problemSolved(p) ? ' solved' : '') + '"></span>' +
      '<span class="pname"></span>' + badge + '<span class="pdiff ' + p.difficulty + '">' + escapeHtml(diffLabel(p)) + '</span>';
    item.querySelector('.pname').textContent = p.title;
    item.addEventListener('click', function () {
      persistCode();
      if (!available(p)) {                         // jump to the first ISA that supports it
        var target = (p.arches || [])[0];
        if (target && ASM.arch[target]) { state.archId = target; $('archSel').value = target; }
      }
      state.problemId = p.id; state.caseIdx = 0; invalidateSession();
      loadEditorForCurrent(); renderAll();
      try { localStorage.setItem(LS.last, state.archId + '|' + state.problemId); } catch (e) {}
    });
    return item;
  }
  function groupOf(p) { return (ASM.groupOf && ASM.groupOf[p.category]) || p.category; }
  function groupComplete(g) {
    var inG = ASM.problems.filter(function (p) { return groupOf(p) === g; });
    return inG.length > 0 && inG.every(problemSolved);
  }
  // a small, dependency-free confetti burst (auto-cleans; respects reduced motion)
  function confetti() {
    try {
      if (typeof document === 'undefined' || !document.body) return;
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var colors = ['#3fb950', '#58a6ff', '#d29922', '#ff8c5a', '#d2a8ff', '#f85149', '#56d4dd'];
      var wrap = document.createElement('div'); wrap.className = 'confetti-wrap';
      for (var i = 0; i < 90; i++) {
        var c = document.createElement('div'); c.className = 'confetti-piece';
        c.style.cssText = 'left:' + (Math.random() * 100).toFixed(2) + '%;' +
          'background:' + colors[i % colors.length] + ';' +
          '--dx:' + (Math.random() * 260 - 130).toFixed(0) + 'px;' +
          '--rot:' + (Math.random() * 900 + 360).toFixed(0) + 'deg;' +
          'animation-duration:' + (Math.random() * 1.2 + 1.7).toFixed(2) + 's;' +
          'animation-delay:' + (Math.random() * 0.4).toFixed(2) + 's;' +
          (Math.random() < 0.5 ? 'border-radius:50%;' : '');
        wrap.appendChild(c);
      }
      document.body.appendChild(wrap);
      setTimeout(function () { try { wrap.remove(); } catch (e) {} }, 3400);
    } catch (e) {}
  }
  // CTF flag captured: a short green pulse — a glow that grows out from the center and frames the whole UI
  function flagPulse() {
    try {
      if (typeof document === 'undefined' || !document.body) return;
      if (typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      var edge = document.createElement('div'); edge.className = 'flag-pulse-edge';
      var burst = document.createElement('div'); burst.className = 'flag-pulse-burst';
      document.body.appendChild(edge); document.body.appendChild(burst);
      setTimeout(function () { try { edge.remove(); burst.remove(); } catch (e) {} }, 1300);
    } catch (e) {}
  }
  function renderProblemList() {
    var box = $('problemList'); box.innerHTML = '';
    var groups = ASM.groups || ASM.categories || [], rank = ASM.difficultyRank || {};
    var dir = state.sortDir === 'desc' ? -1 : 1, first = true;
    groups.forEach(function (g) {
      var all = ASM.problems.filter(function (p) { return groupOf(p) === g; });
      if (!all.length) return;
      var items = all.filter(function (p) {
        return !state.hideSolved || !problemSolved(p) || p.id === state.problemId;
      }).sort(function (a, b) {
        var av = (available(a) ? 0 : 1) - (available(b) ? 0 : 1);   // available first
        return av || dir * ((rank[a.difficulty] || 9) - (rank[b.difficulty] || 9));
      });
      if (!items.length) return;                     // all solved + hidden
      var collapsed = state.collapsed.has(g);
      var solvedN = all.filter(problemSolved).length, complete = solvedN === all.length;
      var head = document.createElement('div');
      head.className = 'cat-head' + (first ? ' first' : '') + (collapsed ? ' collapsed' : '') + (complete ? ' complete' : ''); first = false;
      head.dataset.group = g;
      head.innerHTML = '<span class="cat-caret">▾</span><span class="cat-name"></span>' +
        (complete ? '<span class="cat-trophy" title="All solved!">🏆</span>' : '') +
        '<span class="cat-count">' + solvedN + '/' + all.length + '</span>';
      head.querySelector('.cat-name').textContent = g;
      head.addEventListener('click', function () {
        if (state.collapsed.has(g)) state.collapsed.delete(g); else state.collapsed.add(g);
        saveUi(); renderProblemList();
      });
      box.appendChild(head);
      if (!collapsed) items.forEach(function (p) { box.appendChild(makeProbItem(p)); });
    });
    var avail = ASM.problems.filter(available);
    $('solvedCount').textContent = avail.filter(problemSolved).length + '/' + avail.length;
    updateFoldBtn();
  }
  function updateFoldBtn() {
    var b = $('foldAllBtn'); if (!b) return;
    var groups = ASM.groups || [];
    var allCollapsed = groups.length > 0 && groups.every(function (g) { return state.collapsed.has(g); });
    b.textContent = allCollapsed ? '⊞ Expand all' : '⊟ Collapse all';
  }
  function updateSortBtn() {
    var b = $('sortBtn'); if (b) b.textContent = (state.sortDir === 'desc' ? '▼ Difficulty' : '▲ Difficulty');
  }
  function updateHideBtn() {
    var b = $('hideSolvedBtn'); if (!b) return;
    b.textContent = state.hideSolved ? 'Show solved' : 'Hide solved';
    if (state.hideSolved) b.classList.add('active'); else b.classList.remove('active');
  }

  // ---- problem panel ------------------------------------------------
  // CTF: strip inline hint comments (keep the leading description block); revealed via "Reveal hints"
  function stripHints(src) {
    var lines = src.split('\n'), out = [], inTop = true;
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i], t = line.trim();
      if (inTop) { if (t === '' || t.slice(0, 2) === '//') { out.push(line); continue; } inTop = false; }
      var cs = line.indexOf('//');
      if (cs >= 0) { var code = line.slice(0, cs).replace(/\s+$/, ''); if (code.trim() === '') continue; out.push(code); }
      else out.push(line);
    }
    return out.join('\n');
  }
  var lastRenderId = null;
  function renderProblem() {
    var p = problem(), ctf = !!p.ctf;
    if (state.problemId !== lastRenderId) { state.hintsShown = false; lastRenderId = state.problemId; }
    if (ctf) document.body.classList.add('ctf-mode'); else document.body.classList.remove('ctf-mode');  // streamlined pwn layout for CTF
    if (editor) editor.placeholder = ctf ? '# write your pwntools exploit here' : '; write your assembly here';
    $('probTitle').textContent = p.title;
    var diff = $('probDiff'); diff.textContent = diffLabel(p); diff.className = 'badge ' + p.difficulty;
    $('probSig').textContent = p.signature;
    $('probDesc').textContent = p.description;
    var shownCpp = p.cpp;                                  // censor the flag in the target view
    if (p.ctf && p.ctf.flag) shownCpp = shownCpp.split(p.ctf.flag).join('flag{ ❮ pwn the binary to reveal ❯ }');
    if (ctf && !state.hintsShown) shownCpp = stripHints(shownCpp);   // hide inline hints until "Reveal hints"
    $('cppCode').innerHTML = ASM.highlight.cpp(shownCpp);
    var hl = $('hintList'); hl.innerHTML = '';
    (p.hints || []).forEach(function (h) { var li = document.createElement('li'); li.textContent = h; hl.appendChild(li); });
    // CTF: the C++ shown IS the target to pwn; no hints, no calling-convention view —
    // the third panel is repurposed as a Gadgets & symbols list for building ROP chains.
    function showReveal(id, on) { var el = $(id); if (el) el.style.display = on ? '' : 'none'; }
    showReveal('hintsReveal', !ctf);
    showReveal('ccReveal', !ctf);                          // CTF symbols live in the right column now
    var cs = $('cppSummary'); if (cs) cs.textContent = ctf ? 'Target program — pwn this' : 'C++ reference';
    var cr = $('cppReveal'); if (cr) cr.open = ctf;            // show the source up-front for CTF
    var ccs = $('ccSummary'); if (ccs) ccs.textContent = ctf ? 'Gadgets & symbols' : 'Calling convention';
    var sb = $('solutionBtn'); if (sb) sb.textContent = ctf ? (state.hintsShown ? 'Show solution' : 'Reveal hints') : 'Solution';
    if (ctf) renderCtfGadgets(p); else renderCC();
    renderCaseSelect();
    updateArchOptions();
  }
  // The locked vulnerable binary's symbols (from the compiled asset) — addresses to aim at.
  function renderCtfGadgets(p) {
    var sy = (p.ctf.asset && p.ctf.asset.symbols) || {}, ls = ['<b>symbols</b>'];
    Object.keys(sy).filter(function (k) { return k.charAt(0) !== '_' || k === '_start'; })
      .sort(function (a, b) { return sy[a] - sy[b]; })
      .forEach(function (k) { ls.push('<code>0x' + sy[k].toString(16) + '</code> ' + escapeHtml(k)); });
    var box = $('ctfSyms') || $('ccInfo');     // CTF symbols live in the right column
    box.innerHTML = ls.join('<br>');
  }
  // annotate the ISA dropdown so the user sees which ISAs run the current exercise
  function updateArchOptions() {
    var p = problem(), sel = $('archSel');
    if (!sel || !p) return;
    var opts = sel.options || sel.children || [];   // <select>.children are its <option>s
    Array.prototype.forEach.call(opts, function (o) {
      if (!o || !o.value || !ASM.arch[o.value]) return;
      var ok = !p.arches || p.arches.indexOf(o.value) >= 0;
      o.textContent = ASM.arch[o.value].name + (ok ? '' : ' — n/a');
    });
  }
  function renderCC() {
    var a = arch(), p = problem();
    var cc = (ASM.runner.resolveAbi ? ASM.runner.resolveAbi(a, p.abi) : a.cc);
    var lines = [];
    lines.push('<b>ISA:</b> ' + a.name + ' &nbsp; <b>bits:</b> ' + a.bits + ' &nbsp; <b>endian:</b> ' + (a.endian || 'little'));
    if (p.abi) lines.push('<b>ABI:</b> ' + p.abi + (cc.calleeClean ? ' — callee cleans the stack (ret N)' : (cc.shadow ? ' — 32-byte shadow space' : '')));
    if (cc.argRegs.length) lines.push('<b>args:</b> ' + cc.argRegs.join(', ') + (cc.returnVia === 'stack' ? ' (then stack)' : ''));
    else lines.push('<b>args:</b> passed on the stack: [' + cc.spReg + '+' + cc.wordBytes + '], [' + cc.spReg + '+' + (cc.wordBytes * 2) + '], …');
    lines.push('<b>return:</b> ' + cc.retReg + ' &nbsp; <b>stack ptr:</b> ' + cc.spReg);
    lines.push('<b>return via:</b> ' + (cc.returnVia === 'stack' ? ('ret' + (cc.calleeClean ? ' N (pop args)' : '')) : (cc.lrReg + ' (link register)')));
    // map params to argument registers for clarity
    if (cc.argRegs.length && p.params) {
      lines.push('<b>this function:</b> ' + p.params.map(function (pr, i) {
        return pr.name + '→' + (cc.argRegs[i] || 'stack');
      }).join(', ') + ' → return in ' + cc.retReg);
    }
    $('ccInfo').innerHTML = lines.join('<br>');
  }
  function renderCaseSelect() {
    var p = problem(), sel = $('caseSel'); sel.innerHTML = '';
    if (p.ctf) { var co = document.createElement('option'); co.value = 0; co.textContent = 'your exploit payload'; sel.appendChild(co); sel.value = 0; state.caseIdx = 0; sel.onchange = function () {}; return; }
    p.tests.forEach(function (tc, i) {
      var o = document.createElement('option'); o.value = i;
      o.textContent = fmtArgs(tc.args) + ' → ' + expectedLabel(tc);
      sel.appendChild(o);
    });
    if (state.caseIdx >= p.tests.length) state.caseIdx = 0;
    sel.value = state.caseIdx;
    sel.onchange = function () { state.caseIdx = parseInt(sel.value, 10); invalidateSession(); resetDebugger(); };
  }
  function fmtArgs(args) {
    return '(' + args.map(function (a) {
      if (a && typeof a === 'object') {
        if ('arr' in a) return a.arr.length > 8 ? ('[' + a.arr.length + ' bytes]') : ('[' + a.arr.join(',') + ']');
        if ('str' in a) return JSON.stringify(a.str);
      }
      return String(a);
    }).join(', ') + ')';
  }
  // expected result label for a test case: a return value, or the output buffer
  // (for in-place exercises that have no return value).
  function expectedLabel(tc) {
    if (tc.expected != null) return String(tc.expected);
    if (tc.out && tc.out.words) return fmtOut(tc.out.words, true);
    if (tc.out && tc.out.bytes) return bytesPretty(tc.out.bytes);
    return '—';
  }

  // ---- editor -------------------------------------------------------
  var editor, hlCode, gutter, viewport;
  function initEditor() {
    editor = $('editor'); hlCode = $('hlCode'); gutter = $('gutter'); viewport = $('editorViewport');
    editor.addEventListener('input', function () { highlight(); onCaretMove(); invalidateSession(); persistCodeDebounced(); });
    viewport.addEventListener('scroll', syncGutter);  // gutter follows the single scroller
    editor.addEventListener('keydown', onEditorKey);
    // caret-reveal ONLY on caret-moving events (type/keys/click) — never on
    // plain scroll, so scrolling the touchpad never repositions the line.
    editor.addEventListener('keyup', onCaretMove);
    editor.addEventListener('click', onCaretMove);
  }
  function currentLine() {
    var pos = editor.selectionStart || 0;
    return editor.value.slice(0, pos).split('\n').length;
  }
  function onCaretMove() { updateCursor(); scrollLineIntoView(currentLine()); }
  function onEditorKey(e) {
    if (e.key === 'Tab') {
      e.preventDefault();
      var s = editor.selectionStart, en = editor.selectionEnd, v = editor.value;
      editor.value = v.slice(0, s) + '    ' + v.slice(en);
      editor.selectionStart = editor.selectionEnd = s + 4;
      highlight(); onCaretMove(); invalidateSession(); persistCodeDebounced();
    }
  }
  function highlight(curLine) {
    var html, p = problem();
    // CTF exploits are Python (';' is a separator, not a comment); everything else is assembly
    try { html = (p && p.ctf) ? ASM.highlight.py(editor.value) : ASM.highlight.asm(editor.value, arch()); }
    catch (e) { html = ASM.highlight.escape(editor.value); } // never let the overlay desync from the textarea
    hlCode.innerHTML = html;
    var n = editor.value.split('\n').length;
    var parts = [];
    // keep glyph width constant on the current line (no ▶ prefix) so the
    // right-aligned number column never shifts while stepping the debugger
    for (var i = 1; i <= n; i++) parts.push(i === curLine ? '<span class="cur">' + i + '</span>' : ('' + i));
    gutter.innerHTML = parts.join('\n');
    syncGutter();
  }
  // the textarea + highlight scroll together natively (one container); only the
  // separate gutter column needs to be moved to match the vertical scroll.
  function syncGutter() {
    if (viewport && gutter) gutter.style.transform = 'translateY(' + (-(viewport.scrollTop || 0)) + 'px)';
  }
  function scrollLineIntoView(line) {
    if (!viewport || !line) return;
    var lh = 19.5, padTop = 10;                 // 13px * 1.5 line-height
    var y = (line - 1) * lh + padTop;
    var top = viewport.scrollTop || 0, h = viewport.clientHeight || 0;
    if (!h) return;
    if (y < top + lh) viewport.scrollTop = Math.max(0, y - lh);
    else if (y > top + h - lh * 2) viewport.scrollTop = y - h + lh * 3;
    syncGutter();
  }
  function updateCursor() {
    var pos = editor.selectionStart, before = editor.value.slice(0, pos);
    var line = before.split('\n').length, col = pos - before.lastIndexOf('\n');
    $('cursorInfo').textContent = 'Ln ' + line + ', Col ' + col;
  }
  function setEditor(text) { editor.value = text; if (viewport) viewport.scrollTop = 0; highlight(); updateCursor(); }
  function loadEditorForCurrent() {
    state.breakpoints = new Set();        // breakpoints are per-program
    var p = problem(), saved = null;
    try { saved = localStorage.getItem(LS.code(state.archId, state.problemId)); } catch (e) {}
    if (saved == null) {
      if (p.ctf) saved = p.ctf.starter || '';                 // CTF: the editor holds a payload, not asm
      else { var st = (ASM.starters[state.archId] || {})[state.problemId]; saved = st != null ? st : ('; ' + p.signature + '\n'); }
    }
    setEditor(saved);
  }
  function persistCode() { try { localStorage.setItem(LS.code(state.archId, state.problemId), editor.value); } catch (e) {} }
  var pcTimer = null;
  function persistCodeDebounced() { clearTimeout(pcTimer); pcTimer = setTimeout(persistCode, 400); }

  // ---- run / check --------------------------------------------------
  function isPwn(p) { return !!(p && p.ctf && p.ctf.engine === 'unicorn'); }   // real-binary CTF
  function runCheck() {
    persistCode();
    var p = problem();
    if (isPwn(p)) { runPwnCheck(p); return; }
    var r = ASM.engine.runAll(state.archId, editor.value, p, runtimeOpts(), state.engineMode);
    renderResults(r);
    if (r.assembled && r.passed) {
      var g = groupOf(p), wasComplete = groupComplete(g);
      state.solved.add(state.archId + ':' + p.id); saveSolved(state.solved);
      renderProblemList();
      if (!wasComplete && groupComplete(g)) {
        confetti();
        toast('🏆 Group complete — ' + g + '! Every exercise solved.');
      } else {
        toast('✓ All tests passed — ' + p.title + ' solved on ' + arch().name + '!');
      }
    }
    // refresh the debugger with the selected test case's end state
    resetDebugger(); if (state.session) { state.session.run(); renderDebug(); }
    renderMachineCode();
  }
  // Real-binary CTF: run the player's Python (pwntools-lite) exploit on Pyodide,
  // firing at the Unicorn-emulated binary. The engine loads lazily (~20 MB once).
  // CTF output goes to the right-column log; mirrored to the middle panel for narrow screens (debugger hidden)
  function pwnLog(html) { ['ctfLog', 'resultsPanel'].forEach(function (id) { var el = $(id); if (el) el.innerHTML = html; }); }
  function runPwnCheck(p) {
    if (!ASM.ctfpwn) { pwnLog('<div class="assemble-error">CTF engine unavailable.</div>'); return; }
    if (!ASM.ctfpwn.ready) {
      pwnLog('<div class="results-empty">Loading the CTF engine — Pyodide + Unicorn (~20 MB, first time only)…</div>');
      ASM.ctfpwn.load().then(function () { runPwnCheck(p); }, function (e) {
        pwnLog('<div class="assemble-error">⚠ engine failed to load: ' + escapeHtml('' + (e && e.message ? e.message : e)) + '</div>');
      });
      return;
    }
    pwnLog('<div class="results-empty">Running your Python exploit…</div>');
    ASM.ctfpwn.runExploit(p.ctf.asset, editor.value, p.ctf.flag, p.ctf.randomize, p.ctf.fs, p.ctf.cwd, p.ctf.kernel).then(function (r) {
      var won = !!(r.stdout && r.stdout.indexOf(p.ctf.flag) >= 0);
      renderPwnResults(r, won);
      if (won) {
        var g = groupOf(p), wasComplete = groupComplete(g);
        state.solved.add(state.archId + ':' + p.id); saveSolved(state.solved);
        renderProblemList(); confetti(); flagPulse();
        toast(!wasComplete && groupComplete(g) ? ('🏆 Group complete — ' + g + '!') : ('🚩 PWNED — ' + p.title + '! Flag captured.'));
      }
    });
  }
  function renderPwnResults(r, won) {
    // unknown name/method? point the user at the cheat sheet (tooling friction, not a logic bug)
    var hint = (r.error && /AttributeError|NameError|not defined|has no attribute/.test(r.error))
      ? '<div class="cs-hint">⚠ Unknown name or method — open <b>📖 Cheat sheet</b> for the available pwnlite API.</div>' : '';
    pwnLog('<div class="result-head"><span class="verdict ' + (won ? 'ok' : 'fail') + '">' +
      (won ? '🚩 PWNED' : '✗ no flag') + '</span><span class="meta">Python exploit · real x86-64 on Unicorn</span></div>' +
      '<pre class="pwn-stdout">' + escapeHtml(r.stdout || '(no output)') +
      (r.error ? ('\n\n[python error]\n' + escapeHtml(r.error)) : '') + '</pre>' + hint);
  }
  function renderResults(r) {
    var box = $('resultsPanel');
    if (!r.assembled) {
      box.innerHTML = '<div class="assemble-error">⚠ Assembly error\n' +
        (r.errors || []).map(function (e) { return (e.line ? 'line ' + e.line + ': ' : '') + e.msg; }).join('\n') + '</div>';
      return;
    }
    var p = problem(), tier = '';                      // Cycle Wars: grade efficiency vs par (tiers never block)
    if (r.passed && p && p.par) {
      var mx = 0; r.results.forEach(function (c) { if ((c.steps || 0) > mx) mx = c.steps; });
      var gold = mx <= p.par, silver = !gold && mx <= Math.ceil(p.par * 1.5);
      tier = '<span class="tier ' + (gold ? 'gold' : silver ? 'silver' : 'bronze') + '">' +
        (gold ? '🥇' : silver ? '🥈' : '🥉') + ' ' + mx + ' steps · par ' + p.par + (gold ? ' · beat par!' : '') + '</span>';
    }
    var html = '<div class="result-head"><span class="verdict ' + (r.passed ? 'ok' : 'fail') + '">' +
      (r.passed ? '✓ PASS' : '✗ FAIL') + '</span><span class="meta">' + r.passCount + ' / ' + r.total +
      ' test cases · engine: ' + (r.backend === 'wasm' ? 'WASM/Unicorn' : 'JS interpreter') + '</span>' + tier + '</div>';
    r.results.forEach(function (c) {
      var got = caseDetail(c);
      html += '<div class="case"><span class="mark ' + (c.pass ? 'ok' : 'fail') + '">' + (c.pass ? '✓' : '✗') +
        '</span><span class="args">' + escapeHtml(fmtArgs(c.args)) + '</span>' +
        '<span class="detail">' + got + (c.steps ? ' · ' + c.steps + ' steps' : '') + '</span></div>';
    });
    box.innerHTML = html;
  }
  // render bytes as a readable string ("svool") when printable, else as [..]
  function bytesPretty(arr) {
    var printable = arr.every(function (b) { return b != null && b >= 32 && b < 127; });
    if (printable) return '"' + arr.map(function (b) { return String.fromCharCode(b); }).join('') + '"';
    return '[' + arr.join(', ') + ']';
  }
  // format an output buffer: hex words for word-output, string/bytes otherwise
  function fmtOut(arr, isWords) {
    if (isWords) return '[' + arr.map(function (w) { return w == null ? '?' : ('0x' + BigInt.asUintN(32, BigInt(w)).toString(16)); }).join(', ') + ']';
    return bytesPretty(arr);
  }
  function caseDetail(c) {
    if (c.error) return '<span class="got-bad">error: ' + escapeHtml(c.error) + '</span>';
    if (c.out) {   // in-place / output-memory exercise: show the resulting buffer
      var w = c.out.words;
      if (c.pass) return 'output <span class="got-ok">' + escapeHtml(fmtOut(c.out.got, w)) + '</span>';
      return 'output <span class="got-bad">' + escapeHtml(fmtOut(c.out.got, w)) + '</span> ≠ ' + escapeHtml(fmtOut(c.out.expected, w));
    }
    return 'got <span class="' + (c.pass ? 'got-ok' : 'got-bad') + '">' + c.got + '</span>, expected ' + c.expected;
  }
  function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  // ---- options ------------------------------------------------------
  function runtimeOpts() {
    return {
      aslr: state.opts.aslr, pie: state.opts.pie, canary: state.opts.canary,
      endian: state.opts.endian, maxSteps: state.opts.maxSteps, seed: state.opts.seed
    };
  }
  function endianApplicable() { return ['arm', 'mips', 'ppc'].indexOf(state.archId) >= 0; }
  function renderOptions() {
    var a = arch();
    if (!endianApplicable()) state.opts.endian = null;
    var v = $('optsView');
    v.innerHTML =
      '<div class="opt-group-title">● affects emulation</div>' +
      optCheck('opt-aslr', 'ASLR', state.opts.aslr, 'randomize stack &amp; data base addresses') +
      optCheck('opt-pie', 'PIE / position-independent', state.opts.pie, 'randomize the code base address') +
      optCheck('opt-canary', 'Stack canary', state.opts.canary, 'plant + verify a guard word (stack-smash check)') +
      (endianApplicable() ? endianRow() : '') +
      '<div class="opt-row"><label>Instruction budget' +
      ' <input type="number" id="opt-budget" min="1000" step="1000" value="' + state.opts.maxSteps + '"></label>' +
      '<span class="hintlabel">runaway-loop guard</span></div>' +
      '<div class="opt-row"><label>ASLR seed <input type="number" id="opt-seed" value="' + state.opts.seed + '"></label>' +
      '<span class="hintlabel">reproducible randomization</span></div>' +
      '<div class="opt-group-title">illustrative compiler flags</div>' +
      '<div class="opt-row"><label>Optimization ' + optSelect() + '</label></div>' +
      optCheck('opt-debug', 'Debug info (-g)', state.cflags.debug, 'emit source-level debug symbols') +
      '<div class="opt-row"><label>Compiler ' + compilerSelect() + '</label></div>' +
      '<div class="cmdline" id="cmdline"></div>' +
      '<div class="disabled-note">The reference solution shown is hand-written; the command line above is how an equivalent C++ build would be configured.</div>';

    bindOpt('opt-aslr', 'aslr'); bindOpt('opt-pie', 'pie'); bindOpt('opt-canary', 'canary');
    $('opt-budget').addEventListener('change', function () { state.opts.maxSteps = Math.max(1000, parseInt(this.value, 10) || 2000000); invalidateSession(); });
    $('opt-seed').addEventListener('change', function () { state.opts.seed = parseInt(this.value, 10) || 0; invalidateSession(); });
    $('opt-debug').addEventListener('change', function () { state.cflags.debug = this.checked; renderCmdLine(); });
    $('opt-opt').addEventListener('change', function () { state.cflags.opt = this.value; renderCmdLine(); });
    $('opt-compiler').addEventListener('change', function () { state.cflags.compiler = this.value; renderCmdLine(); });
    if (endianApplicable()) {
      Array.prototype.forEach.call(document.getElementsByName('endian'), function (r) {
        r.addEventListener('change', function () {
          state.opts.endian = (this.value === 'default') ? null : this.value; invalidateSession(); renderCmdLine();
        });
      });
    }
    renderCmdLine();
  }
  function optCheck(id, label, checked, hint) {
    return '<div class="opt-row"><label class="switch-label">' +
      '<span class="switch"><input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') +
      '><span class="slider"></span></span><span class="switch-text">' + label + '</span></label>' +
      '<span class="hintlabel">' + hint + '</span></div>';
  }
  function bindOpt(id, key) {
    $(id).addEventListener('change', function () { state.opts[key] = this.checked; invalidateSession(); renderCmdLine(); });
  }
  function endianRow() {
    var def = arch().endian || 'little', cur = state.opts.endian || 'default';
    function r(val, lbl) { return '<label><input type="radio" name="endian" value="' + val + '"' + (cur === val ? ' checked' : '') + '> ' + lbl + '</label>'; }
    return '<div class="opt-row" style="gap:14px">' + r('default', 'default (' + def + ')') + r('little', 'LE') + r('big', 'BE') + '</div>';
  }
  function optSelect() {
    return '<select id="opt-opt">' + ['O0', 'O1', 'O2', 'O3', 'Os'].map(function (o) {
      return '<option' + (state.cflags.opt === o ? ' selected' : '') + '>' + o + '</option>';
    }).join('') + '</select>';
  }
  function compilerSelect() {
    return '<select id="opt-compiler">' + ['g++', 'clang++'].map(function (o) {
      return '<option' + (state.cflags.compiler === o ? ' selected' : '') + '>' + o + '</option>';
    }).join('') + '</select>';
  }
  function renderCmdLine() {
    var a = arch(), c = state.cflags, flags = [];
    flags.push('-' + c.opt);
    flags.push(state.opts.pie ? '-fPIE -pie' : '-no-pie -fno-pic');
    flags.push(state.opts.canary ? '-fstack-protector-all' : '-fno-stack-protector');
    if (c.debug) flags.push('-g');
    var archFlag = { x64: '-m64', x86: '-m32', arm: '-marm', mips: '-mips32', ppc: '-m32' }[a.id] || '';
    if (archFlag) flags.push(archFlag);
    var endian = state.opts.endian || a.endian || 'little';
    if (endianApplicable()) flags.push(endian === 'big' ? '-mbig-endian' : '-mlittle-endian');
    var target = { x64: '', x86: '', arm: ' --target=arm-none-eabi', mips: '', ppc: '' };
    var cc = (a.id === 'arm' || a.id === 'mips' || a.id === 'ppc') && c.compiler === 'g++'
      ? ({ arm: 'arm-linux-gnueabi-g++', mips: 'mips-linux-gnu-g++', ppc: 'powerpc-linux-gnu-g++' }[a.id]) : c.compiler;
    $('cmdline').innerHTML = escapeHtml(cc + ' -S -masm=intel ' + flags.join(' ') + ' ' + problem().id + '.cpp -o ' + problem().id + '.s');
  }

  // ---- debugger -----------------------------------------------------
  function invalidateSession() { state.session = null; }
  function ensureSession() {
    if (state.session) return state.session;
    var p = problem();
    if (isPwn(p)) return null;          // real binary: no JS-VM session (native debugger is P4)
    var src = editor.value;
    var tc = p.tests[state.caseIdx];
    var sess;
    try { sess = ASM.engine.createSession(state.archId, src, runtimeOpts(), state.engineMode); }
    catch (e) { renderResults({ assembled: false, errors: [{ line: 0, msg: '' + e }] }); return null; }
    if (!sess.assembled()) { renderResults({ assembled: false, errors: sess.errors() }); return null; }
    try { sess.prepare(p, tc); } catch (e) { toast('debug setup failed: ' + e, true); return null; }
    state.session = sess;
    return sess;
  }
  function resetDebugger() {
    invalidateSession();
    if (isPwn(problem())) {            // no JS-VM debugger for real binaries
      ['regGrid', 'flagsRow', 'stackView', 'memView'].forEach(function (id) { var el = $(id); if (el) el.innerHTML = ''; });
      var ds = $('dbgState'); if (ds) ds.innerHTML = '<span class="muted">real binary — exploit it with Python (Run); a native debugger is coming in P4.</span>';
      return;
    }
    var s = ensureSession();
    if (s) renderDebug();
  }
  // What the function produced when it returned: the value in the return register,
  // or — for void in-place exercises (verified by output memory) — the buffer.
  function completionText(s) {
    var tc = problem().tests[state.caseIdx];
    if (tc && tc.out && s.argMeta) {
      var meta = (s.argMeta() || [])[tc.out.arg];
      if (meta && meta.ptr != null) {
        if (tc.out.words) {
          var elem = tc.out.elem || 4, little = arch().endian !== 'big', ws = [];
          for (var i = 0; i < tc.out.words.length; i++) {
            var bs = s.memBytes(meta.ptr + i * elem, elem), v = 0;
            for (var k = 0; k < elem; k++) { v += (bs[little ? k : elem - 1 - k] || 0) * Math.pow(2, 8 * k); }
            ws.push('0x' + (v >>> 0).toString(16));
          }
          return 'output [' + ws.join(', ') + ']';
        }
        if (tc.out.bytes) return 'output ' + bytesPretty(s.memBytes(meta.ptr, tc.out.bytes.length));
      }
    }
    return 'returned ' + s.result();
  }
  function stepDebug() {
    var s = ensureSession(); if (!s) return;
    var more = s.step(); renderDebug();
    if (!more) toast(s.snapshot().error ? ('halted: ' + s.snapshot().error) : ('function ' + completionText(s)));
  }
  function runDebug() {
    var s = ensureSession(); if (!s) return;
    var bps = state.breakpoints, guard = 0, hitBp = false;
    var more = s.step();                       // always advance off the current line
    while (more && guard++ < 5000000) {
      if (bps.has(s.pcIndex())) { hitBp = true; break; }
      more = s.step();
    }
    renderDebug();
    var snap = s.snapshot();
    if (hitBp && !snap.halted) toast('⏸ stopped at breakpoint — ' + (snap.addr || ('index ' + s.pcIndex())));
    else toast(snap.error ? ('halted: ' + snap.error) : ('function ' + completionText(s)));
  }
  function renderDebug() {
    var s = state.session; if (!s) { $('regGrid').innerHTML = ''; return; }
    var snap = s.snapshot(), a = arch();
    // flags
    var fr = $('flagsRow'); fr.innerHTML = '';
    (a.flagsShown || []).forEach(function (fn) {
      var on = snap.flags[fn] ? ' on' : '';
      fr.innerHTML += '<span class="flag' + on + '">' + fn + ' ' + (snap.flags[fn] | 0) + '</span>';
    });
    if (!(a.flagsShown || []).length) fr.innerHTML = '<span class="muted" style="font-size:11px">(this ISA has no condition flags)</span>';
    // registers
    var grid = $('regGrid'); grid.innerHTML = '';
    a.registers.forEach(function (name) {
      var r = snap.regs[name]; if (!r) return;
      var cls = 'reg' + (r.changed ? ' changed' : '') + (name === a.cc.spReg ? ' sp' : '');
      grid.innerHTML += '<div class="' + cls + '" title="' + r.dec + '"><span class="rn">' + name + '</span><span class="rv">' + r.hex + '</span></div>';
    });
    // state line
    var st = $('dbgState');
    var msg = 'PC: ' + (snap.addr || '-') + (snap.line ? '  (line ' + snap.line + ')' : '') + '  ·  steps: ' + snap.steps;
    if (snap.error) msg += '\n<span class="err">⚠ ' + escapeHtml(snap.error) + '</span>';
    else if (snap.halted) msg += '\n<span class="ok">● ' + escapeHtml(completionText(s)) + '</span>';
    st.innerHTML = msg;
    highlight(snap.halted ? -1 : snap.line);
    if (!snap.halted) scrollLineIntoView(snap.line);
    renderStack(); renderMemory(); renderMachineCode(snap.pc);
  }

  function hexByte(b) { return b == null ? '..' : ('0' + b.toString(16)).slice(-2); }
  function dumpRows(session, base, count, opts) {
    opts = opts || {};
    var per = 8, rows = [];
    for (var r = 0; r < count; r++) {
      var addr = base + r * per;
      var bytes = session.memBytes(addr, per);
      var hex = bytes.map(function (b, i) {
        var cls = '';
        if (opts.sp != null && addr + i >= opts.sp && addr + i < opts.sp + (opts.spWord || 0)) cls = 'sp';
        if (opts.hl && addr + i >= opts.hl[0] && addr + i < opts.hl[1]) cls = 'hl';
        return cls ? '<span class="' + cls + '">' + hexByte(b) + '</span>' : hexByte(b);
      }).join(' ');
      var ascii = bytes.map(function (b) { return (b != null && b >= 32 && b < 127) ? String.fromCharCode(b) : '.'; }).join('');
      rows.push('<span class="addr">0x' + addr.toString(16).padStart(6, '0') + '</span>  ' + hex + '  <span class="ascii">' + escapeHtml(ascii) + '</span>');
    }
    return rows.join('\n');
  }
  function renderStack() {
    var s = state.session, box = $('stackView');
    if (!s || !s.stackInfo) { box.textContent = '—'; return; }
    var si = s.stackInfo();
    var base = (si.sp - 8) & ~7;
    box.innerHTML = dumpRows(s, base, 8, { sp: si.sp, spWord: si.wordBytes }) +
      '\n<span class="ascii">sp = 0x' + si.sp.toString(16) + (state.opts.aslr ? '  (ASLR on)' : '') + '</span>';
  }
  function renderMemory() {
    var s = state.session, box = $('memView');
    if (!s || !s.argMeta) { box.textContent = '—'; return; }
    var meta = s.argMeta(), ptrs = meta.filter(function (m) { return m.ptr != null; });
    if (!ptrs.length) { box.innerHTML = '<span class="empty">No pointer/array arguments for this test case.</span>'; return; }
    var base = ptrs.reduce(function (a, b) { return Math.min(a, b.ptr); }, Infinity) & ~7;
    box.innerHTML = dumpRows(s, base, 6, {}) +
      '\n' + ptrs.map(function (m) {
        return '<span class="ascii">' + (m.kind === 'str' ? 'string' : 'array') + ' @ 0x' + m.ptr.toString(16) + '</span>';
      }).join('\n');
  }
  // The Keystone/Capstone disassembly only changes when the code changes, so we
  // cache it per (arch, source) and re-paint synchronously on each step — which
  // both restores the current-instruction highlight and avoids a per-step worker
  // round-trip (and its races). The disasm row index lines up 1:1 with the JS
  // engine's instruction index for these solutions.
  var mcCache = { key: null, rows: null, bytes: null, err: null };
  var mcCurIdx = -1;
  function mcSource() { return editor.value; }
  function renderMachineCode(curIdx) {
    mcCurIdx = (curIdx == null ? -1 : curIdx);
    var box = $('codeView'), a = arch();
    if (isPwn(problem())) {            // real binary runs on Unicorn, not the JS view
      $('codeEngineTag').textContent = '· real x86-64 (Unicorn)';
      box.innerHTML = '<div class="row"><span class="hint">Real compiled binary — exploit it with the Python editor (Run). ' +
        'Symbols are in the Gadgets &amp; symbols panel. A native disassembly/debugger view is coming in P4.</span></div>';
      return;
    }
    var ready = !!(ASM.wasm && ASM.wasm.ready && ASM.wasm.asmdis);
    $('codeEngineTag').textContent = ready ? '· Keystone + Capstone' : '· assembled view';
    var src = mcSource();
    if (!ready) { renderJsCodeView(box, a, mcCurIdx, false, src); return; }
    var archId = a.id, key = archId + ' ' + src;
    if (mcCache.key === key) { paintMachineCode(box); return; }   // cached → repaint with highlight (sync)
    renderJsCodeView(box, a, mcCurIdx, true, src);                     // baseline while the worker assembles
    ASM.wasm.asmdis(archId, src, 0x400000, 0x400000).then(function (res) {
      if (archId !== arch().id || src !== mcSource()) return;   // editor moved on
      if (!res) mcCache = { key: key, rows: null, bytes: null, err: 'WASM worker unavailable' };
      else if (!res.asm || !res.asm.ok) mcCache = { key: key, rows: null, bytes: null, err: (res.asm && res.asm.error) || 'assembly failed' };
      else mcCache = { key: key, rows: res.rows || null, bytes: res.asm.bytes || [], err: null };
      paintMachineCode(box);
    });
  }
  function paintMachineCode(box) {
    if (mcCache.err) { box.innerHTML = '<span class="hint">' + escapeHtml(mcCache.err) + '</span>'; return; }
    var dis = mcCache.rows;
    if (dis && dis.length) {
      box.innerHTML = dis.map(function (d, i) {
        return '<div class="row' + (i === mcCurIdx ? ' cur' : '') + (state.breakpoints.has(i) ? ' bp' : '') + '" data-i="' + i + '">' +
          '<span class="bpdot"></span><span class="a">0x' + d.addr.toString(16) + '</span>' +
          '<span class="b">' + d.bytes.map(hexByte).join('') + '</span>' +
          '<span class="t">' + escapeHtml(d.mnemonic + ' ' + d.opStr) + '</span></div>';
      }).join('');
    } else {
      box.innerHTML = '<div class="row"><span class="a">bytes</span><span class="b">' +
        (mcCache.bytes || []).map(hexByte).join(' ') + '</span><span class="t">(disassembler unavailable)</span></div>';
    }
  }
  function renderJsCodeView(box, a, curIdx, wasmComing, src) {
    var parsed = a.parse(src != null ? src : editor.value);
    if (!parsed.ok) { box.innerHTML = '<span class="hint">' + (parsed.errors[0] ? escapeHtml('line ' + parsed.errors[0].line + ': ' + parsed.errors[0].msg) : 'parse error') + '</span>'; return; }
    var stride = 4, codeBase = 0x400000;
    var hint = wasmComing ? 'assembling real bytes…' : 'Load WASM engines for real machine-code bytes &amp; disassembly.';
    box.innerHTML = parsed.program.map(function (ins, i) {
      var cur = (i === curIdx) ? ' cur' : '';
      return '<div class="row' + cur + (state.breakpoints.has(i) ? ' bp' : '') + '" data-i="' + i + '">' +
        '<span class="bpdot"></span><span class="a">0x' + (codeBase + i * stride).toString(16) + '</span>' +
        '<span class="b">·</span><span class="t">' + escapeHtml(ins.raw) + '</span></div>';
    }).join('') + '<div class="row"><span class="a"></span><span class="b"></span><span class="hint">' + hint + '</span></div>';
  }

  // ---- wasm loader --------------------------------------------------
  function loadWasmEngines(silent) {
    var btn = $('loadWasmBtn');
    btn.disabled = true; btn.textContent = 'Loading…';
    return ASM.wasm.load().then(function () {
      if (ASM.wasm.ready) {
        try { localStorage.setItem('asm:wasm', '1'); } catch (e) {}
        btn.textContent = 'WASM ready'; btn.disabled = true;
        if (!silent) toast('Keystone + Capstone loaded — the Machine-code panel now shows real bytes & disassembly.');
      } else {
        btn.disabled = false; btn.textContent = 'Retry WASM';
        if (!silent) toast('Could not load the WASM assembler — using the sandboxed JS interpreter.', true);
      }
      updateEngineStatus(); renderMachineCode();
    }).catch(function () {
      btn.disabled = false; btn.textContent = 'Retry WASM';
      if (!silent) toast('WASM load failed — using the JS interpreter.', true);
    });
  }
  function initWasmButton() {
    var btn = $('loadWasmBtn');
    if (!ASM.wasm) { btn.style.display = 'none'; return; }
    btn.title = 'Load the real Keystone assembler + Capstone disassembler from vendor/ (offline; for real machine-code bytes). Code still runs on the JS engine.';
    ASM.wasm.onstatus = function () { updateEngineStatus(); renderMachineCode(); };
    btn.addEventListener('click', function () { loadWasmEngines(false); });
    // WASM is OPT-IN ONLY — never auto-loaded. The engines (~17 MB, incl. a 9 MB
    // Unicorn build) parse + instantiate synchronously on the main thread, which
    // can freeze the tab; that path is also unverified in CI. The app always runs
    // on the tested JS engine until you explicitly click "Load WASM engines".
  }

  // ---- share via URL fragment (client-only, never hits a server) -----
  // Security model: the payload lives in the URL FRAGMENT (#...), which browsers
  // do NOT send to the server, so shared code is never transmitted/logged host-side.
  // On load the code is treated purely as DATA: validated (known arch/problem,
  // size-capped), set as textarea.value (not innerHTML), escaped by the highlighter,
  // never eval'd, and never auto-executed (the user must press Run).
  function b64urlEncode(s) {
    return btoa(unescape(encodeURIComponent(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64urlDecode(s) {
    s = s.replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    return decodeURIComponent(escape(atob(s)));
  }
  function buildShareUrl() {
    var payload = JSON.stringify({ v: 1, a: state.archId, p: state.problemId, c: editor.value });
    return location.origin + location.pathname + '#s=' + b64urlEncode(payload);
  }
  function execCopy(text) {                                   // legacy fallback — silent, works on file:// + non-secure contexts
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus(); ta.select(); try { ta.setSelectionRange(0, text.length); } catch (e) {}
      var ok = !!(document.execCommand && document.execCommand('copy'));
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function shareCurrent() {
    persistCode();
    var url = buildShareUrl();
    if (url.length > 8000) { toast('This solution is too long to share via a link (' + url.length + ' chars).', true); return; }
    var ok = function () { toast('🔗 Share link copied to your clipboard!'); };
    var fallback = function () { if (execCopy(url)) ok(); else promptCopy(url); };   // prompt is the last resort only
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(url).then(ok, fallback);
    else fallback();
  }
  function promptCopy(url) { try { window.prompt('Copy this shareable link:', url); } catch (e) { toast('Link: ' + url); } }
  // Decode is strictly fail-closed: cap the raw fragment BEFORE decoding (DoS), then require an object
  // with a string `c` (size-capped), a known ISA `a`, and a known exercise `p`. Anything off -> null.
  // Fields are read explicitly (no spread), so a tampered `__proto__`/extra keys can't influence behavior.
  function parseShare() {
    var h = location.hash || '';
    var m = h.match(/[#&]s=([^&]+)/);
    if (!m || m[1].length > 200000) return null;                              // cap before decoding
    try {
      var obj = JSON.parse(b64urlDecode(m[1]));
      if (!obj || typeof obj !== 'object') return null;
      if (typeof obj.c !== 'string' || obj.c.length > 100000) return null;    // code: string, size-capped
      var has = Object.prototype.hasOwnProperty;                              // OWN keys only — an inherited
      if (typeof obj.a !== 'string' || !has.call(ASM.arch, obj.a)) return null;        // name like "constructor"/
      if (typeof obj.p !== 'string' || !has.call(ASM.problemById, obj.p)) return null; // "toString" must NOT pass
      return { arch: obj.a, problem: obj.p, code: obj.c };
    } catch (e) { return null; }
  }
  function clearHash() { try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; } }
  function shareEsc(e) { if (e.key === 'Escape') closeShareModal(); }
  function closeShareModal() {
    var modal = $('shareModal');
    modal.classList.remove('show'); modal.setAttribute('aria-hidden', 'true');
    document.removeEventListener('keydown', shareEsc);
    clearHash();
  }
  // Review-before-load: name + ISA come from the TRUSTED local catalog (looked up by the validated id),
  // and the code preview goes through the escaping highlighter (textContent fallback) — never raw innerHTML.
  function showShareModal(sh) {
    var prob = ASM.problemById[sh.problem], archObj = ASM.arch[sh.arch];   // both validated in parseShare
    var lang = prob.ctf ? 'Python exploit' : (archObj.name + ' assembly');
    $('shareModalTarget').textContent = (prob.ctf ? 'Challenge: ' : 'Exercise: ') + prob.title + '  ·  ' + lang;
    var codeEl = $('shareModalCode');
    try { codeEl.innerHTML = prob.ctf ? ASM.highlight.py(sh.code) : ASM.highlight.asm(sh.code, archObj); }
    catch (e) { codeEl.textContent = sh.code; }                            // guaranteed-escaped fallback
    var modal = $('shareModal');
    modal.classList.add('show'); modal.setAttribute('aria-hidden', 'false');
    $('shareLoad').onclick = function () { applyShare(sh); };
    $('shareDiscard').onclick = closeShareModal;
    modal.onclick = function (e) { if (e.target === modal) closeShareModal(); };   // backdrop click = discard
    document.addEventListener('keydown', shareEsc);
    $('shareDiscard').focus();
  }
  function applyShare(sh) {
    state.archId = sh.arch;
    state.problemId = sh.problem; state.caseIdx = 0;
    $('archSel').value = state.archId;
    invalidateSession();
    setEditor(sh.code);     // textarea.value — data only, highlighter escapes it; never auto-run
    persistCode();
    renderAll();
    closeShareModal();
    toast('Loaded into the editor — review it, then press Run when you’re ready.');
  }

  // ---- buttons ------------------------------------------------------
  function initButtons() {
    $('runBtn').addEventListener('click', runCheck);
    // click a machine-code row to toggle a breakpoint (Debug-run stops there)
    $('codeView').addEventListener('click', function (e) {
      var t = e.target, row = (t && t.closest) ? t.closest('.row') : null;
      if (!row || row.dataset == null || row.dataset.i == null) return;
      var i = parseInt(row.dataset.i, 10); if (isNaN(i)) return;
      if (state.breakpoints.has(i)) state.breakpoints.delete(i); else state.breakpoints.add(i);
      renderMachineCode(mcCurIdx);
    });
    $('stepBtn').addEventListener('click', stepDebug);
    $('contBtn').addEventListener('click', runDebug);
    $('resetBtn').addEventListener('click', function () { resetDebugger(); toast('Debugger reset to function entry.'); });
    $('ctfResetBtn').addEventListener('click', function () {
      var fresh = '<div class="results-empty">Target reset — fresh boot. Run your exploit to see its output here.</div>';
      if (ASM.ctfpwn && ASM.ctfpwn.ready && ASM.ctfpwn.resetTarget) { ASM.ctfpwn.resetTarget().then(function () { pwnLog(fresh); }); }
      else { pwnLog(fresh); }
      toast('↺ Target reset — next run boots fresh.');
    });
    $('cheatBtn').addEventListener('click', function () { document.body.classList.toggle('cheat-open'); });
    $('cheatClose').addEventListener('click', function () { document.body.classList.remove('cheat-open'); });
    $('lToggle').addEventListener('click', function () { state.lcol = !state.lcol; saveUi(); applyPanels(); });
    $('rToggle').addEventListener('click', function () { state.rcol = !state.rcol; saveUi(); applyPanels(); });
    document.addEventListener('click', function (e) {     // click-away closes the cheat sheet
      if (!document.body.classList.contains('cheat-open')) return;
      var panel = $('cheatPanel'), btn = $('cheatBtn');
      if ((panel && panel.contains(e.target)) || (btn && btn.contains(e.target))) return;
      document.body.classList.remove('cheat-open');
    });
    $('starterBtn').addEventListener('click', function () {
      var pst = problem(); var st = pst.ctf ? pst.ctf.starter : (ASM.starters[state.archId] || {})[state.problemId];
      if (st != null) { setEditor(st); invalidateSession(); persistCode(); toast(pst.ctf ? 'Loaded payload template.' : 'Loaded starter skeleton.'); }
    });
    $('solutionBtn').addEventListener('click', function () {
      var psl = problem();
      if (psl.ctf) {                                    // CTF: two-step — reveal hints, then load the exploit
        if (!state.hintsShown) {                        // step 1: un-hide the author's hint comments in the source
          state.hintsShown = true; renderProblem();
          toast('Hints revealed in the target program — press again for the full exploit.');
          return;
        }
        if (confirm('Replace your code with the reference exploit?')) {   // step 2: load the Python solution
          setEditor(psl.ctf.solution); invalidateSession(); persistCode(); toast('Loaded reference exploit.');
        }
        return;
      }
      var sol = (ASM.solutions[state.archId] || {})[state.problemId];
      if (sol == null) { toast('No reference solution for this ISA.', true); return; }
      if (confirm('Replace your code with the reference solution for ' + arch().name + '?')) {
        setEditor(sol); invalidateSession(); persistCode(); toast('Loaded reference solution.');
      }
    });
    $('shareBtn').addEventListener('click', shareCurrent);
    $('sortBtn').addEventListener('click', function () {
      state.sortDir = state.sortDir === 'asc' ? 'desc' : 'asc'; saveUi(); updateSortBtn(); renderProblemList();
    });
    $('foldAllBtn').addEventListener('click', function () {
      var groups = ASM.groups || [];
      var allCollapsed = groups.length > 0 && groups.every(function (g) { return state.collapsed.has(g); });
      state.collapsed = allCollapsed ? new Set() : new Set(groups);   // toggle every group at once
      saveUi(); renderProblemList();
    });
    $('hideSolvedBtn').addEventListener('click', function () {
      state.hideSolved = !state.hideSolved; saveUi(); updateHideBtn(); renderProblemList();
    });
    $('resetProgress').addEventListener('click', function () {
      if (confirm('Clear solved-status for all exercises?')) { state.solved = new Set(); saveSolved(state.solved); renderProblemList(); }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') { e.preventDefault(); runCheck(); }
      else if (e.key === 'Escape' && document.body.classList.contains('cheat-open')) document.body.classList.remove('cheat-open');
    });
  }

  // ---- boot ---------------------------------------------------------
  function renderAll() {
    renderProblemList(); renderProblem(); renderOptions(); updateEngineStatus();
    resetDebugger(); renderMachineCode();
    $('resultsPanel').innerHTML = '<div class="results-empty">Press <b>Run / Check</b> (or ⌘/Ctrl+Enter) to test your code.</div>';
  }
  function applyPanels() {                  // reflect collapsed-sidebar state on <body> + the handle chevrons
    var b = document.body.classList;
    if (state.lcol) b.add('lcol'); else b.remove('lcol');
    if (state.rcol) b.add('rcol'); else b.remove('rcol');
    var lt = $('lToggle'), rt = $('rToggle');
    if (lt) lt.textContent = state.lcol ? '›' : '‹';
    if (rt) rt.textContent = state.rcol ? '‹' : '›';
  }
  function boot() {
    try {
      var last = (localStorage.getItem(LS.last) || '').split('|');
      if (last[0] && ASM.arch[last[0]]) state.archId = last[0];
      if (last[1] && ASM.problemById[last[1]]) state.problemId = last[1];
      var ui = JSON.parse(localStorage.getItem('asm:ui') || '{}');
      if (ui.sortDir === 'desc' || ui.sortDir === 'asc') state.sortDir = ui.sortDir;
      if (ui.hideSolved) state.hideSolved = true;
      if (ui.ver === 2 && Array.isArray(ui.collapsed)) state.collapsed = new Set(ui.collapsed);
      else state.collapsed = new Set(ASM.groups || []);   // groups collapsed by default (migrate older/first-time UIs once)
      state.lcol = !!ui.lcol; state.rcol = !!ui.rcol;
    } catch (e) {}
    // if the restored exercise isn't available on the restored ISA, pick one that is
    if (!available(problem())) { var fa = ASM.problems.filter(available)[0]; if (fa) state.problemId = fa.id; }
    initArchSelect(); initEditor(); initButtons(); initWasmButton();
    updateSortBtn(); updateHideBtn(); applyPanels();
    $('archSel').value = state.archId; $('engineSel').value = state.engineMode;
    loadEditorForCurrent();
    renderAll();
    var sh = parseShare();                  // offer an incoming shared solution (non-destructive, review-first)
    if (sh) showShareModal(sh);
    else if (/[#&]s=/.test(location.hash || '')) { toast('That share link is invalid or incompatible.', true); clearHash(); }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
