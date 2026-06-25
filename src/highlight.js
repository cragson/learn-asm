/*
 * learn-asm — lightweight syntax highlighters (no dependencies).
 * ASM.highlight.asm(source, arch) and ASM.highlight.cpp(source) return HTML
 * with <span class="tok-*"> wrappers, used by the editor overlay + C++ panel.
 */
(function (G) {
  'use strict';
  var ASM = (G.ASM = G.ASM || {});
  var H = (ASM.highlight = ASM.highlight || {});

  function esc(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  function span(cls, text) { return '<span class="tok-' + cls + '">' + esc(text) + '</span>'; }
  H.escape = esc;

  // find index of the first comment char that is not inside a '...' string
  function commentStart(line, chars) {
    var inStr = false;
    for (var i = 0; i < line.length; i++) {
      var c = line[i];
      if (c === "'") inStr = !inStr;
      else if (!inStr && chars.indexOf(c) >= 0) return i;
    }
    return -1;
  }

  H.asm = function (source, arch) {
    var regSet = {}, mnSet = {};
    var syn = (arch && arch.syntax) || {};
    (syn.registers || []).forEach(function (r) { regSet[String(r).toLowerCase()] = 1; });
    (syn.mnemonics || []).forEach(function (m) { mnSet[String(m).toLowerCase()] = 1; });
    var cchars = (arch && arch.comment) || [';', '#'];

    return source.split('\n').map(function (line) {
      var cs = commentStart(line, cchars);
      var code = cs >= 0 ? line.slice(0, cs) : line;
      var comment = cs >= 0 ? line.slice(cs) : '';
      var html = '';

      // leading label  e.g.  "name:"
      var lab = code.match(/^(\s*)([A-Za-z_.$][\w.$]*)(\s*:)/);
      if (lab) { html += esc(lab[1]) + span('label', lab[2]) + esc(lab[3]); code = code.slice(lab[0].length); }

      var re = /(\s+)|('(?:\\.|[^'])*')|([#$]?-?0x[0-9a-fA-F]+|[#$]?-?0b[01]+|#-?\d+|\b-?\d+\b)|([A-Za-z_.$][\w.$]*)|([\[\],*+:!{}\-])|(.)/g;
      var m, firstWord = true;
      while ((m = re.exec(code)) !== null) {
        if (m[1]) { html += esc(m[1]); }
        else if (m[2]) { html += span('string', m[2]); }
        else if (m[3]) { html += span('num', m[3]); }
        else if (m[4]) {
          var w = m[4], lw = w.toLowerCase();
          if (firstWord && mnSet[lw]) { html += span('mnem', w); firstWord = false; }
          else if (regSet[lw]) { html += span('reg', w); }
          else if (firstWord) { html += span('mnem', w); firstWord = false; }
          else { html += span('ident', w); }
        }
        else if (m[5]) { html += span('punct', m[5]); }
        else if (m[6]) { html += esc(m[6]); }
      }
      if (comment) html += span('comment', comment);
      return html;
    }).join('\n');
  };

  // ---- C++ highlighter ----------------------------------------------
  var CPP_KW = ('alignas alignof asm auto bool break case catch char char8_t char16_t char32_t ' +
    'class const constexpr const_cast continue decltype default delete do double dynamic_cast else ' +
    'enum explicit export extern false float for friend goto if inline int long mutable namespace new ' +
    'noexcept nullptr operator private protected public register reinterpret_cast return short signed ' +
    'sizeof static static_cast struct switch template this throw true try typedef typeid typename ' +
    'union unsigned using virtual void volatile wchar_t while').split(/\s+/);
  var CPP_TYPE = 'int unsigned signed char short long float double bool void size_t uint32_t int32_t uint64_t int64_t'.split(/\s+/);
  var KWSET = {}; CPP_KW.forEach(function (k) { KWSET[k] = 1; });
  var TYSET = {}; CPP_TYPE.forEach(function (k) { TYSET[k] = 1; });

  H.cpp = function (source) {
    var re = /(\/\/[^\n]*|\/\*[\s\S]*?\*\/)|(#[^\n]*)|("(?:\\.|[^"])*"|'(?:\\.|[^'])*')|(\b0x[0-9a-fA-F]+\b|\b\d+\.?\d*[fFuUlL]*\b)|([A-Za-z_]\w*)|(\s+)|([{}()\[\];,])|(.)/g;
    var out = '', m;
    while ((m = re.exec(source)) !== null) {
      if (m[1]) out += span('comment', m[1]);
      else if (m[2]) out += span('pre', m[2]);
      else if (m[3]) out += span('string', m[3]);
      else if (m[4]) out += span('num', m[4]);
      else if (m[5]) {
        var w = m[5];
        if (TYSET[w]) out += span('type', w);
        else if (KWSET[w]) out += span('kw', w);
        else {
          // function-call/def name if followed by '('
          var rest = source.slice(re.lastIndex);
          out += /^\s*\(/.test(rest) ? span('fn', w) : esc(w);
        }
      }
      else if (m[6]) out += esc(m[6]);
      else if (m[7]) out += span('punct', m[7]);
      else if (m[8]) out += esc(m[8]);
    }
    return out;
  };

  // ---- Python highlighter (CTF exploit editor) ----------------------
  // Comments are '#' ONLY — ';' is a statement separator in Python, NOT a comment.
  var PY_KW = ('and as assert async await break class continue def del elif else except finally for ' +
    'from global if import in is lambda nonlocal not or pass raise return try while with yield ' +
    'True False None print len range int hex').split(/\s+/);
  var PYKW = {}; PY_KW.forEach(function (k) { PYKW[k] = 1; });
  H.py = function (source) {
    // string may carry a b/r/f prefix (e.g. b"A"*8); comment is # to EOL (';' is NOT a comment)
    var re = /(#[^\n]*)|([bBrRfF]{0,2}"(?:\\.|[^"])*"|[bBrRfF]{0,2}'(?:\\.|[^'])*')|(\b0x[0-9a-fA-F]+\b|\b\d+\.?\d*\b)|([A-Za-z_]\w*)|(\s+)|([{}()\[\].,:;=+\-*/%<>!&|^~@])|(.)/g;
    var out = '', m;
    while ((m = re.exec(source)) !== null) {
      if (m[1]) out += span('comment', m[1]);
      else if (m[2]) out += span('string', m[2]);
      else if (m[3]) out += span('num', m[3]);
      else if (m[4]) {
        var w = m[4];
        if (PYKW[w]) out += span('kw', w);
        else { var rest = source.slice(re.lastIndex); out += /^\s*\(/.test(rest) ? span('fn', w) : esc(w); }
      }
      else if (m[5]) out += esc(m[5]);
      else if (m[6]) out += span('punct', m[6]);
      else if (m[7]) out += esc(m[7]);
    }
    return out;
  };
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
