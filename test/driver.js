/*
 * Test driver — runs every registered arch's reference solutions against
 * the problem test cases. Designed to be concatenated after the engine
 * files and executed with: osascript -l JavaScript <bundle>
 * The final expression (the report string) is printed by osascript.
 */
(function () {
  'use strict';
  var ASM = (typeof globalThis !== 'undefined' ? globalThis : this).ASM;
  if (!ASM) return 'ERROR: ASM namespace missing';
  var report = [], fails = 0, total = 0;

  function fmtArgs(args) {
    return '[' + args.map(function (a) {
      if (a && typeof a === 'object') {
        if ('arr' in a) return '[' + a.arr.join(',') + ']';
        if ('str' in a) return JSON.stringify(a.str);
        return JSON.stringify(a);
      }
      return String(a);
    }).join(', ') + ']';
  }

  var onlyArch = (typeof $ !== 'undefined' && $.NSProcessInfo) ? null : null; // (no argv plumbing needed)
  var arches = Object.keys(ASM.arch || {}).sort();

  arches.forEach(function (archId) {
    var A = ASM.arch[archId];
    var sols = (ASM.solutions || {})[archId];
    report.push('=== ' + A.name + ' [' + archId + '] ===');
    if (!sols) { report.push('  (no solutions registered)'); return; }
    ASM.problems.forEach(function (p) {
      if (p.arches && p.arches.indexOf(archId) < 0) return;   // exercise not offered on this ISA
      var src = sols[p.id];
      if (src == null) { report.push('  ' + pad(p.id) + ' (no solution)'); return; }
      total++;
      var r;
      try { r = ASM.runner.runAll(A, src, p, {}); }
      catch (e) { fails++; report.push('  ' + pad(p.id) + ' THREW: ' + (e && e.message ? e.message : e)); return; }
      if (!r.assembled) {
        fails++;
        report.push('  ' + pad(p.id) + ' ASSEMBLE-FAIL: ' + r.errors.map(function (x) { return 'L' + x.line + ' ' + x.msg; }).join('; '));
        return;
      }
      if (r.passed) { report.push('  ' + pad(p.id) + ' PASS  (' + r.passCount + '/' + r.total + ')'); return; }
      fails++;
      var bad = r.results.filter(function (x) { return !x.pass; }).slice(0, 3).map(function (x) {
        var detail;
        if (x.error) detail = '<' + x.error + '>';
        else if (x.out) detail = 'mem=[' + x.out.got + '] exp=[' + x.out.expected + ']';
        else detail = 'got=' + (x.got == null ? '?' : x.got.toString()) + ' exp=' + (x.expected == null ? '?' : x.expected.toString());
        return fmtArgs(x.args) + ' ' + detail;
      });
      report.push('  ' + pad(p.id) + ' FAIL  (' + r.passCount + '/' + r.total + ')  ' + bad.join('  |  '));
    });
  });

  function pad(s) { s = s + ''; while (s.length < 12) s += ' '; return s; }

  report.push('');
  report.push(fails === 0 ? ('ALL PASS (' + total + ' solutions across ' + arches.length + ' arch)') : ('FAILURES: ' + fails + ' of ' + total));
  return report.join('\n');
})();
