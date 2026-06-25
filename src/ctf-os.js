/*
 * ctf-os.js — a tiny, PURE in-memory "OS" for the Tier-2 CTF engine: path resolution
 * (with `..` and symlinks) and a fake shell. The Unicorn worker drives this from the
 * open/openat/read/close/execve syscalls; keeping it pure makes the exploitable logic
 * (path traversal, symlink escape, command injection) unit-testable without a browser.
 *
 * FS shape: { "/abs/path": "file contents", "/abs/link": { symlink: "/target" }, ... }
 * Directories are implicit (any path that is a prefix of a file).
 */
(function (G) {
  'use strict';
  var OS = (G.CTFOS = {});

  function dirOf(p) { var i = p.lastIndexOf('/'); return i <= 0 ? '/' : p.slice(0, i); }

  // Lexically normalize a path (resolve '.', '..', '//') against cwd. NO symlink following.
  function normalize(path, cwd) {
    if (!path) path = '.';
    if (path.charAt(0) !== '/') path = (cwd || '/') + '/' + path;
    var parts = path.split('/'), out = [];
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p === '' || p === '.') continue;
      if (p === '..') { out.pop(); continue; }
      out.push(p);
    }
    return '/' + out.join('/');
  }

  // Canonical path with symlinks followed (component-wise). Returns null on a loop.
  function resolve(path, cwd, fs, depth) {
    depth = depth || 0;
    if (depth > 24) return null;
    var norm = normalize(path, cwd);
    var entry = fs[norm];
    if (entry && typeof entry === 'object' && entry.symlink != null) {
      return resolve(entry.symlink, dirOf(norm), fs, depth + 1);   // exact path is a symlink
    }
    // a parent component may itself be a symlink
    var parts = norm.split('/').filter(Boolean), acc = '';
    for (var i = 0; i < parts.length; i++) {
      acc += '/' + parts[i];
      var e = fs[acc];
      if (e && typeof e === 'object' && e.symlink != null) {
        var rest = parts.slice(i + 1).join('/');
        return resolve(e.symlink + (rest ? '/' + rest : ''), dirOf(acc), fs, depth + 1);
      }
    }
    return norm;
  }

  // File contents (string) or null if missing / a directory / a broken link.
  function readFile(path, cwd, fs) {
    var r = resolve(path, cwd, fs);
    if (r == null) return null;
    var e = fs[r];
    return (typeof e === 'string') ? e : null;
  }

  function listDir(path, cwd, fs) {
    var d = resolve(path, cwd, fs); if (d == null) return [];
    if (d !== '/') d += '/';
    var seen = {}, names = [];
    Object.keys(fs).forEach(function (k) {
      if (k.indexOf(d) !== 0 || k === d) return;
      var rest = k.slice(d.length), name = rest.split('/')[0];
      if (name && !seen[name]) { seen[name] = 1; names.push(name); }
    });
    return names.sort();
  }

  function tokenize(line) {
    var toks = [], re = /"([^"]*)"|'([^']*)'|(\S+)/g, m;
    while ((m = re.exec(line))) toks.push(m[1] !== undefined ? m[1] : (m[2] !== undefined ? m[2] : m[3]));
    return toks;
  }

  // A deliberately-minimal /bin/sh. Honors ; && | and newlines as command separators —
  // which is exactly what makes the command-injection challenge exploitable.
  function shell(cmd, cwd, fs) {
    var out = '';
    var seq = String(cmd).split(/\s*(?:;|&&|\|\||\||\n)\s*/);
    for (var i = 0; i < seq.length; i++) {
      var line = seq[i].trim(); if (!line) continue;
      var tok = tokenize(line); if (!tok.length) continue;
      var c = tok[0], args = tok.slice(1);
      if (c === 'cat') {
        for (var a = 0; a < args.length; a++) {
          var data = readFile(args[a], cwd, fs);
          out += (data != null) ? data : ('cat: ' + args[a] + ': No such file or directory\n');
        }
      } else if (c === 'echo') { out += args.join(' ') + '\n'; }
      else if (c === 'ls') { out += listDir(args[0] || cwd, cwd, fs).join('  ') + '\n'; }
      else if (c === 'pwd') { out += cwd + '\n'; }
      else if (c === 'id') { out += 'uid=1000(ctf) gid=1000(ctf) groups=1000(ctf)\n'; }
      else if (c === 'whoami') { out += 'ctf\n'; }
      else { out += 'sh: ' + c + ': not found\n'; }
    }
    return out;
  }

  OS.normalize = normalize; OS.resolve = resolve; OS.readFile = readFile;
  OS.listDir = listDir; OS.shell = shell;
})(typeof self !== 'undefined' ? self : (typeof globalThis !== 'undefined' ? globalThis : this));
