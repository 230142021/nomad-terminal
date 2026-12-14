/*
 * terminal.js — связь с браузером: ввод, вывод, история, автодополнение.
 * ВАЖНО: весь вывод вставляется через textContent. innerHTML с данными
 * пользователя здесь не используется нигде — поэтому XSS невозможен.
 */
(function () {
  'use strict';

  var screen = document.getElementById('screen');
  var form = document.getElementById('cmdline');
  var input = document.getElementById('input');
  var promptEl = document.getElementById('prompt');
  var term = document.getElementById('terminal');

  var storage = (function () { try { localStorage.setItem('__t', '1'); localStorage.removeItem('__t'); return localStorage; } catch (e) { return null; } })();

  var cancelFlag = false;
  var busy = false;

  var io = {
    /** segs: массив { t: текст, c: класс } */
    print: function (segs) {
      var line = document.createElement('div');
      line.className = 'line';
      segs.forEach(function (s) {
        var span = document.createElement('span');
        if (s.c) span.className = 'c-' + s.c;
        span.textContent = s.t;          // ← только текст, никакого HTML
        line.appendChild(span);
      });
      if (!segs.length || segs.every(function (s) { return s.t === ''; })) line.appendChild(document.createTextNode(' '));
      screen.appendChild(line);
      scrollDown();
      return line;
    },
    clear: function () { screen.textContent = ''; },
    sleep: function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); },
    cancelled: function () { return cancelFlag; },
    setTheme: function (name) { document.documentElement.dataset.theme = name; try { storage && storage.setItem('nomad-terminal:theme', name); } catch (e) { /* noop */ } },
    getTheme: function () { return document.documentElement.dataset.theme || 'nomad'; },
    storage: storage
  };

  var history = new window.History(storage);
  var state = {};
  var shell = new window.Shell({ io: io, history: history, storage: storage, state: state });
  window.NomadTerminal = { shell: shell, io: io, state: state, history: history };

  function scrollDown() { term.scrollTop = term.scrollHeight; }
  function updatePrompt() { promptEl.textContent = shell.prompt(); }

  function echoCommand(line) {
    io.print([{ t: shell.prompt() + ' ', c: 'accent' }, { t: line, c: '' }]);
  }

  async function run(line, opts) {
    opts = opts || {};
    busy = true; cancelFlag = false;
    form.classList.add('busy');
    if (!opts.silent) echoCommand(line);
    if (!opts.noHistory) history.add(line);
    try { await shell.execute(line); }
    finally {
      busy = false; cancelFlag = false;
      form.classList.remove('busy');
      updatePrompt();
      input.focus();
      scrollDown();
    }
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (busy) return;
    var line = input.value;
    input.value = '';
    run(line);
  });

  input.addEventListener('keydown', function (e) {
    if (e.key === 'c' && e.ctrlKey) {
      e.preventDefault();
      if (busy) { cancelFlag = true; return; }
      echoCommand(input.value + '^C');
      input.value = ''; history.reset();
      return;
    }
    if (busy) { if (e.key !== 'Tab') return; e.preventDefault(); return; }
    if (e.key === 'ArrowUp') { e.preventDefault(); input.value = history.up(input.value); moveEnd(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); input.value = history.down(); moveEnd(); }
    else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); io.clear(); }
    else if (e.key === 'Tab') { e.preventDefault(); complete(); }
  });

  function moveEnd() { setTimeout(function () { input.selectionStart = input.selectionEnd = input.value.length; }, 0); }

  function complete() {
    var c = shell.complete(input.value);
    if (!c.options.length) return;
    if (c.options.length === 1) {
      var add = c.options[0];
      input.value = input.value.slice(0, input.value.length - c.word.length) + add + (add.slice(-1) === '/' ? '' : ' ');
      return;
    }
    // общий префикс
    var prefix = c.options.reduce(function (a, b) { var i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(0, i); });
    if (prefix.length > c.word.length) { input.value = input.value.slice(0, input.value.length - c.word.length) + prefix; return; }
    echoCommand(input.value);
    io.print([{ t: c.options.join('   '), c: 'muted' }]);
  }

  // Клик по терминалу — фокус в строку ввода (если не выделяют текст)
  term.addEventListener('mouseup', function () { if (!String(window.getSelection())) input.focus(); });

  // Запуск
  window.NomadTerminal.run = run;
  window.NomadTerminal.updatePrompt = updatePrompt;
  window.NomadTerminal.ready = (async function boot() {
    var theme = (storage && storage.getItem('nomad-terminal:theme')) || 'nomad';
    io.setTheme(theme);
    updatePrompt();
    if (window.NomadBoot) await window.NomadBoot(io, theme);
    else {
      io.print([{ t: 'Nomad Terminal', c: 'title' }]);
      io.print([{ t: 'Введи help, чтобы увидеть команды.', c: 'muted' }]);
    }
    updatePrompt();
    input.focus();
  })();
})();
