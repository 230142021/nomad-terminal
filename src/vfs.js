/*
 * vfs.js — виртуальная файловая система: дерево объектов в памяти.
 * Никакого доступа к настоящему диску. Все операции возвращают
 * { ok: true, ... } или { error: 'текст ошибки' }.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.VFS = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var HOME = '/home/arsen';
  var ERR = {
    noent: 'нет такого файла или каталога',
    notdir: 'это не каталог',
    isdir: 'это каталог',
    exists: 'файл уже существует',
    badname: 'недопустимое имя',
    notempty: 'каталог не пуст (используй rm -r)',
    root: 'нельзя удалить корень'
  };

  function dir(children, extra) { var d = { type: 'dir', children: children || {} }; if (extra) for (var k in extra) d[k] = extra[k]; return d; }
  function file(content) { return { type: 'file', content: content || '' }; }

  function VFS(tree, cwd) {
    this.root = tree || dir();
    this.cwd = cwd || '/';
    if (!this.isDir(this.cwd)) this.cwd = '/';
  }

  /** Превращает путь в массив частей от корня, учитывая ~, ., .. Выше корня подняться нельзя. */
  VFS.prototype.normalize = function (p, base) {
    p = p == null || p === '' ? '.' : String(p);
    if (p === '~' || p.indexOf('~/') === 0) p = HOME + p.slice(1);
    var start = p.charAt(0) === '/' ? [] : this.split(base || this.cwd);
    var stack = start.slice();
    p.split('/').forEach(function (part) {
      if (part === '' || part === '.') return;
      if (part === '..') { if (stack.length) stack.pop(); return; } // в корне '..' ничего не делает
      stack.push(part);
    });
    return stack;
  };
  VFS.prototype.split = function (abs) { return String(abs).split('/').filter(Boolean); };
  VFS.prototype.resolve = function (p) { return '/' + this.normalize(p).join('/'); };

  /** Находит узел по пути. */
  VFS.prototype.lookup = function (p) {
    var parts = this.normalize(p);
    var node = this.root;
    for (var i = 0; i < parts.length; i++) {
      if (node.type !== 'dir') return { error: ERR.notdir };
      if (node.locked) return { error: 'доступ закрыт: ' + (node.lockMessage || 'нужен ключ'), locked: true };
      if (!Object.prototype.hasOwnProperty.call(node.children, parts[i])) return { error: ERR.noent };
      node = node.children[parts[i]];
    }
    return { node: node, path: '/' + parts.join('/'), parts: parts };
  };
  VFS.prototype.isDir = function (p) { var r = this.lookup(p); return !r.error && r.node.type === 'dir'; };

  /** Родительская папка + имя нового элемента. */
  VFS.prototype.parentOf = function (p) {
    var parts = this.normalize(p);
    if (!parts.length) return { error: ERR.exists };
    var name = parts.pop();
    var parent = this.lookup('/' + parts.join('/'));
    if (parent.error) return parent;
    if (parent.node.type !== 'dir') return { error: ERR.notdir };
    if (parent.node.locked) return { error: 'доступ закрыт: ' + (parent.node.lockMessage || 'нужен ключ') };
    return { parent: parent.node, name: name, path: '/' + parts.concat(name).join('/') };
  };

  function validName(name) {
    return typeof name === 'string' && name !== '' && name !== '.' && name !== '..' &&
      name !== '__proto__' && name.indexOf('/') === -1 && name.length <= 100;
  }
  function own(obj, key) { return Object.prototype.hasOwnProperty.call(obj, key); }

  VFS.prototype.cd = function (p) {
    var r = this.lookup(p == null || p === '' ? '~' : p);
    if (r.error) return r;
    if (r.node.type !== 'dir') return { error: ERR.notdir };
    if (r.node.locked) return { error: 'доступ закрыт: ' + (r.node.lockMessage || 'нужен ключ'), locked: true, path: r.path };
    this.cwd = r.path;
    return { ok: true, path: r.path };
  };

  VFS.prototype.ls = function (p, showHidden) {
    var r = this.lookup(p);
    if (r.error) return r;
    if (r.node.type === 'file') return { ok: true, entries: [{ name: r.parts[r.parts.length - 1], type: 'file' }] };
    if (r.node.locked) return { error: 'доступ закрыт: ' + (r.node.lockMessage || 'нужен ключ') };
    var entries = Object.keys(r.node.children).sort(function (a, b) { return a.localeCompare(b); })
      .filter(function (n) { return showHidden || n.charAt(0) !== '.'; })
      .map(function (n) { var c = r.node.children[n]; return { name: n, type: c.type, locked: !!c.locked }; });
    return { ok: true, entries: entries };
  };

  VFS.prototype.read = function (p) {
    var r = this.lookup(p);
    if (r.error) return r;
    if (r.node.type === 'dir') return { error: ERR.isdir };
    return { ok: true, content: r.node.content, path: r.path };
  };

  VFS.prototype.write = function (p, content, append) {
    var r = this.lookup(p);
    if (!r.error) {
      if (r.node.type === 'dir') return { error: ERR.isdir };
      r.node.content = append ? r.node.content + content : content;
      return { ok: true };
    }
    var pr = this.parentOf(p);
    if (pr.error) return pr;
    if (!validName(pr.name)) return { error: ERR.badname };
    pr.parent.children[pr.name] = file(content);
    return { ok: true, created: true };
  };

  VFS.prototype.touch = function (p) {
    var r = this.lookup(p);
    if (!r.error) return { ok: true }; // уже есть — не трогаем содержимое
    return this.write(p, '', false);
  };

  VFS.prototype.mkdir = function (p, parents) {
    if (parents) {
      var parts = this.normalize(p), node = this.root;
      for (var i = 0; i < parts.length; i++) {
        if (!validName(parts[i])) return { error: ERR.badname };
        var next = own(node.children, parts[i]) ? node.children[parts[i]] : null;
        if (!next) { next = node.children[parts[i]] = dir(); }
        else if (next.type !== 'dir') return { error: ERR.notdir };
        node = next;
      }
      return { ok: true };
    }
    if (!this.lookup(p).error) return { error: ERR.exists };
    var pr = this.parentOf(p);
    if (pr.error) return pr;
    if (!validName(pr.name)) return { error: ERR.badname };
    pr.parent.children[pr.name] = dir();
    return { ok: true };
  };

  VFS.prototype.rm = function (p, recursive) {
    var r = this.lookup(p);
    if (r.error) return r;
    if (!r.parts.length) return { error: ERR.root };
    if (r.node.locked) return { error: 'доступ закрыт: ' + (r.node.lockMessage || 'нужен ключ') };
    if (r.node.type === 'dir' && !recursive) return { error: ERR.isdir + ' (используй rm -r)' };
    var cwd = '/' + this.normalize('.').join('/') + '/';
    if (r.node.type === 'dir' && (cwd.indexOf(r.path + '/') === 0)) return { error: 'нельзя удалить папку, в которой ты находишься' };
    var pr = this.parentOf(p);
    delete pr.parent.children[pr.name];
    return { ok: true };
  };

  /** Список строк для дерева каталогов. */
  VFS.prototype.tree = function (p, showHidden) {
    var r = this.lookup(p);
    if (r.error) return r;
    if (r.node.type !== 'dir') return { error: ERR.notdir };
    var lines = [{ text: r.path === '/' ? '/' : r.parts[r.parts.length - 1], type: 'dir' }];
    (function walk(node, prefix) {
      var names = Object.keys(node.children).sort().filter(function (n) { return showHidden || n.charAt(0) !== '.'; });
      names.forEach(function (n, i) {
        var last = i === names.length - 1, child = node.children[n];
        lines.push({ text: prefix + (last ? '└── ' : '├── ') + n + (child.locked ? ' 🔒' : ''), type: child.type });
        if (child.type === 'dir' && !child.locked) walk(child, prefix + (last ? '    ' : '│   '));
      });
    })(r.node, '');
    return { ok: true, lines: lines };
  };

  /** Путь для приглашения: /home/arsen → ~ */
  VFS.prototype.prettyCwd = function () {
    if (this.cwd === HOME) return '~';
    if (this.cwd.indexOf(HOME + '/') === 0) return '~' + this.cwd.slice(HOME.length);
    return this.cwd;
  };

  /** Список имён для автодополнения. */
  VFS.prototype.complete = function (partial) {
    var slash = partial.lastIndexOf('/');
    var dirPart = slash === -1 ? '' : partial.slice(0, slash + 1);
    var namePart = slash === -1 ? partial : partial.slice(slash + 1);
    var r = this.lookup(dirPart || '.');
    if (r.error || r.node.type !== 'dir') return [];
    return Object.keys(r.node.children)
      .filter(function (n) { return n.indexOf(namePart) === 0 && (namePart.charAt(0) === '.' || n.charAt(0) !== '.'); })
      .map(function (n) { return dirPart + n + (r.node.children[n].type === 'dir' ? '/' : ''); });
  };

  VFS.prototype.toJSON = function () { return { root: this.root, cwd: this.cwd }; };

  VFS.HOME = HOME;
  VFS.ERR = ERR;
  VFS.dir = dir;
  VFS.file = file;
  return VFS;
});
