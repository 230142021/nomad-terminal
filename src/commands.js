/*
 * commands.js — оболочка (shell) и все команды.
 * Команды — обычные JS-функции. Они меняют только виртуальную ФС и
 * пишут через io.print(). Настоящая система не затрагивается.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory(require('./parser'), require('./vfs'), require('./world'));
  } else {
    root.Shell = factory(root.Parser, root.VFS, root.World);
  }
})(typeof self !== 'undefined' ? self : this, function (Parser, VFS, World) {
  'use strict';

  var FS_KEY = 'nomad-terminal:fs';

  // Строка вывода — массив сегментов { t: текст, c: css-класс }.
  // Класс выбирается только из этого списка, никогда из ввода пользователя.
  var CLASSES = ['', 'dir', 'file', 'locked', 'err', 'ok', 'muted', 'accent', 'warn', 'art', 'title'];
  function seg(t, c) { return { t: String(t), c: CLASSES.indexOf(c) === -1 ? '' : (c || '') }; }

  var registry = {};
  /** Регистрирует команду: register('ls', { usage, desc, run }) */
  function register(name, def) { registry[name] = def; }

  // ---------- Shell ----------
  function Shell(opts) {
    opts = opts || {};
    this.io = opts.io;
    this.storage = opts.storage || null;
    this.history = opts.history;
    this.state = opts.state || {};
    var saved = null;
    try { saved = this.storage && JSON.parse(this.storage.getItem(FS_KEY) || 'null'); } catch (e) { saved = null; }
    this.fs = saved && saved.root && saved.root.type === 'dir' ? new VFS(saved.root, saved.cwd) : new VFS(World.create(), VFS.HOME);
    var self = this;
    Shell.plugins.forEach(function (plugin) { plugin(self); });   // например, квест подключает свои обработчики
  }
  Shell.plugins = [];

  Shell.prototype.save = function () {
    try { if (this.storage) this.storage.setItem(FS_KEY, JSON.stringify(this.fs.toJSON())); } catch (e) { /* без хранилища работаем в памяти */ }
  };

  Shell.prototype.reset = function () {
    this.fs = new VFS(World.create(), VFS.HOME);
    this.save();
  };

  Shell.prototype.prompt = function () { return 'arsen@nomad:' + this.fs.prettyCwd() + '$'; };
  Shell.prototype.commandNames = function () { return Object.keys(registry).filter(function (n) { return !registry[n].hidden; }).sort(); };

  /** Выполняет строку. Возвращает Promise. */
  Shell.prototype.execute = async function (line) {
    var io = this.io;
    var parsed = Parser.parse(line);
    if (parsed.error) { io.print([seg('синтаксис: ' + parsed.error, 'err')]); return; }
    if (!parsed.cmd) return;

    var name = parsed.cmd;
    var def = Object.prototype.hasOwnProperty.call(registry, name) ? registry[name] : null;
    if (!def) {
      io.print([seg(name + ': команда не найдена. Введи help', 'err')]);
      if (this.state.onUnknown) this.state.onUnknown(name);
      return;
    }

    // Перенаправление > / >>: собираем текст вместо вывода на экран
    var captured = parsed.redirect ? [] : null;
    var self = this;
    var ctx = {
      args: parsed.args,
      raw: line,
      fs: this.fs,
      io: io,
      shell: this,
      seg: seg,
      out: function (line) {
        var parts = typeof line === 'string' || typeof line === 'number' ? [seg(line)] : line;
        if (captured) captured.push(parts.map(function (p) { return p.t; }).join(''));
        else io.print(parts);
      },
      err: function (msg) { io.print([seg(name + ': ' + msg, 'err')]); }
    };

    try {
      await def.run(ctx);
    } catch (e) {
      ctx.err('внутренняя ошибка: ' + (e && e.message));
    }

    if (captured) {
      var text = captured.length ? captured.join('\n') + '\n' : '';
      var r = self.fs.write(parsed.redirect.target, text, parsed.redirect.op === '>>');
      if (r.error) io.print([seg(parsed.redirect.target + ': ' + r.error, 'err')]);
    }
    this.save();
  };

  /** Автодополнение: первое слово — команды, остальное — пути. */
  Shell.prototype.complete = function (line) {
    var m = /(\S*)$/.exec(line);
    var word = m ? m[1] : '';
    var isFirst = !line.slice(0, line.length - word.length).trim();
    var options = isFirst
      ? this.commandNames().filter(function (n) { return n.indexOf(word) === 0; })
      : this.fs.complete(word);
    return { word: word, options: options };
  };

  // ---------- Помощники ----------
  function flags(args, allowed) {
    var f = {}, rest = [], bad = null;
    args.forEach(function (a) {
      if (/^-[a-zA-Z]+$/.test(a)) a.slice(1).split('').forEach(function (ch) { if (allowed.indexOf(ch) === -1) bad = ch; f[ch] = true; });
      else rest.push(a);
    });
    return { f: f, rest: rest, bad: bad };
  }

  // ---------- Уровень 1 ----------
  register('help', {
    usage: 'help [команда]',
    desc: 'список команд или справка по одной',
    run: function (ctx) {
      var name = ctx.args[0];
      if (name) {
        var d = registry[name];
        if (!d || d.hidden) return ctx.err('нет такой команды: ' + name);
        ctx.out([seg(d.usage, 'accent')]);
        ctx.out('  ' + d.desc);
        if (d.more) d.more.forEach(function (l) { ctx.out('  ' + l); });
        return;
      }
      ctx.out([seg('Команды Nomad Terminal', 'title')]);
      var groups = {};
      Object.keys(registry).forEach(function (n) {
        var d = registry[n]; if (d.hidden) return;
        (groups[d.group || 'base'] = groups[d.group || 'base'] || []).push(n);
      });
      var titles = { base: 'Основные', extra: 'Полезные', fun: 'Характер', quest: 'Квест «Поиск Тулпара»' };
      ['base', 'extra', 'fun', 'quest'].forEach(function (g) {
        if (!groups[g]) return;
        ctx.out('');
        ctx.out([seg(titles[g], 'muted')]);
        groups[g].sort().forEach(function (n) {
          var u = registry[n].usage;
          ctx.out([seg('  ' + u + ' '.repeat(Math.max(1, 26 - u.length)), 'accent'), seg(registry[n].desc)]);
        });
      });
      ctx.out('');
      ctx.out([seg('↑/↓ — история, Tab — дополнение, Ctrl+L — очистить, Ctrl+C — прервать', 'muted')]);
    }
  });

  register('ls', {
    usage: 'ls [-a] [путь]',
    desc: 'показать содержимое папки',
    more: ['-a  показать скрытые файлы (имя начинается с точки)'],
    run: function (ctx) {
      var p = flags(ctx.args, ['a']);
      if (p.bad) return ctx.err('неизвестный ключ -' + p.bad);
      var targets = p.rest.length ? p.rest : ['.'];
      targets.forEach(function (t, i) {
        var r = ctx.fs.ls(t, p.f.a);
        if (r.error) return ctx.err(t + ': ' + r.error);
        if (targets.length > 1) { if (i) ctx.out(''); ctx.out([seg(t + ':', 'muted')]); }
        if (!r.entries.length) return;
        var line = [];
        r.entries.forEach(function (e, k) {
          if (k) line.push(seg('  '));
          line.push(seg(e.name + (e.type === 'dir' ? '/' : ''), e.locked ? 'locked' : e.type));
        });
        ctx.out(line);
      });
    }
  });

  register('cd', {
    usage: 'cd [путь]',
    desc: 'перейти в папку (без аргумента — домой)',
    more: ['cd ..  — на уровень выше, cd ~ — домой, cd / — в корень'],
    run: function (ctx) {
      if (ctx.args.length > 1) return ctx.err('слишком много аргументов');
      var r = ctx.fs.cd(ctx.args[0]);
      if (r.error) {
        ctx.err((ctx.args[0] || '~') + ': ' + r.error);
        if (r.locked && ctx.shell.state.onLocked) ctx.shell.state.onLocked(r.path, ctx);
      } else if (ctx.shell.state.onEnter) ctx.shell.state.onEnter(r.path, ctx);
    }
  });

  register('pwd', { usage: 'pwd', desc: 'показать текущий путь', run: function (ctx) { ctx.out(ctx.fs.cwd); } });

  register('cat', {
    usage: 'cat <файл>...',
    desc: 'показать содержимое файла',
    run: function (ctx) {
      if (!ctx.args.length) return ctx.err('укажи файл, например: cat readme.txt');
      ctx.args.forEach(function (f) {
        var r = ctx.fs.read(f);
        if (r.error) return ctx.err(f + ': ' + r.error);
        var text = r.content.replace(/\n$/, '');
        if (text) text.split('\n').forEach(function (l) { ctx.out(l); });
        if (ctx.shell.state.onRead) ctx.shell.state.onRead(r.path, ctx);
      });
    }
  });

  register('mkdir', {
    usage: 'mkdir [-p] <папка>...',
    desc: 'создать папку',
    more: ['-p  создать и все промежуточные папки'],
    run: function (ctx) {
      var p = flags(ctx.args, ['p']);
      if (p.bad) return ctx.err('неизвестный ключ -' + p.bad);
      if (!p.rest.length) return ctx.err('укажи имя папки');
      p.rest.forEach(function (d) { var r = ctx.fs.mkdir(d, p.f.p); if (r.error) ctx.err(d + ': ' + r.error); });
    }
  });

  register('touch', {
    usage: 'touch <файл>...',
    desc: 'создать пустой файл',
    run: function (ctx) {
      if (!ctx.args.length) return ctx.err('укажи имя файла');
      ctx.args.forEach(function (f) { var r = ctx.fs.touch(f); if (r.error) ctx.err(f + ': ' + r.error); });
    }
  });

  register('echo', {
    usage: 'echo [текст]',
    desc: 'вывести текст (можно > файл или >> файл)',
    more: ['echo "привет мир" > hello.txt   — записать в файл', 'echo ещё >> hello.txt         — дописать'],
    run: function (ctx) { ctx.out(ctx.args.join(' ')); }
  });

  register('clear', { usage: 'clear', desc: 'очистить экран', run: function (ctx) { ctx.io.clear(); } });

  register('history', {
    usage: 'history [-c]',
    desc: 'история команд (-c очистить)',
    run: function (ctx) {
      var h = ctx.shell.history;
      if (!h) return ctx.err('история недоступна');
      if (ctx.args[0] === '-c') { h.clear(); return ctx.out([seg('История очищена', 'ok')]); }
      if (ctx.args.length) return ctx.err('неизвестный аргумент ' + ctx.args[0]);
      h.items.forEach(function (c, i) { ctx.out([seg(String(i + 1).padStart(4) + '  ', 'muted'), seg(c)]); });
    }
  });

  // ---------- Полезные ----------
  register('rm', {
    usage: 'rm [-r] <путь>...',
    desc: 'удалить файл или папку (-r)',
    group: 'extra',
    run: function (ctx) {
      var p = flags(ctx.args, ['r', 'f']);
      if (p.bad) return ctx.err('неизвестный ключ -' + p.bad);
      if (!p.rest.length) return ctx.err('укажи, что удалить');
      p.rest.forEach(function (t) { var r = ctx.fs.rm(t, p.f.r); if (r.error) ctx.err(t + ': ' + r.error); });
    }
  });

  register('tree', {
    usage: 'tree [-a] [путь]',
    desc: 'дерево папок',
    group: 'extra',
    run: function (ctx) {
      var p = flags(ctx.args, ['a']);
      var r = ctx.fs.tree(p.rest[0] || '.', p.f.a);
      if (r.error) return ctx.err(r.error);
      r.lines.forEach(function (l) { ctx.out([seg(l.text, l.type === 'dir' ? 'dir' : '')]); });
    }
  });

  register('whoami', { usage: 'whoami', desc: 'кто я', group: 'extra', run: function (ctx) { ctx.out('arsen — кочевник цифровых степей'); } });

  register('date', {
    usage: 'date', desc: 'текущая дата и время', group: 'extra',
    run: function (ctx) { ctx.out(new Date().toLocaleString('ru-RU', { dateStyle: 'full', timeStyle: 'medium' })); }
  });

  register('reset', {
    usage: 'reset', desc: 'вернуть файловую систему к исходной', group: 'extra',
    run: function (ctx) {
      ctx.shell.reset();
      if (ctx.shell.state.onReset) ctx.shell.state.onReset();
      ctx.out([seg('Файловая система восстановлена. Ты дома: ' + ctx.shell.fs.cwd, 'ok')]);
    }
  });

  Shell.register = register;
  Shell.registry = registry;
  Shell.seg = seg;
  Shell.flags = flags;
  return Shell;
});
