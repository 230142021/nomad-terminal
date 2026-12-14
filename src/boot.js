/*
 * boot.js — анимация загрузки и темы.
 * Темы: nomad (по умолчанию), retro, cyber, granny («терминал бабушки»).
 */
(function (root) {
  'use strict';
  var Shell = root.Shell, seg = Shell.seg;

  var THEMES = {
    nomad: 'Кочевник: войлок, огонь очага, узор шырдака',
    retro: 'Ретро: зелёный фосфор, 1983 год',
    cyber: 'Киберпанк: неон над Бишкеком, 2077',
    granny: 'Терминал бабушки: крупно, тепло, с заботой'
  };

  var YURT = [
    '            _.-~~~-._',
    '        _.-~    |    ~-._',
    '     .-~________|________~-.',
    '    /___________|___________\\',
    '     |   ┌───┐  ║   ░░░░   |',
    '     |   │   │  ║   ░░░░   |',
    '  ___|___│___│__║__________|___'
  ];

  var BOOT = {
    nomad: [
      ['Разжигаем очаг…', 'muted'], ['Ставим кереге (стены юрты)… ', 'muted', 'bar'], ['Поднимаем түндүк…', 'muted'],
      ['Монтируем виртуальную ФС в /… ', 'muted', 'ok'], ['Наливаем кымыз…', 'muted']
    ],
    retro: [
      ['NOMAD BIOS v1.983', 'title'], ['MEMORY TEST: 640K OK', 'muted'], ['LOADING VIRTUAL DISK ', 'muted', 'bar'],
      ['NO REAL COMMANDS WILL BE EXECUTED.', 'warn']
    ],
    cyber: [
      ['>> NEURAL LINK: ONLINE', 'accent'], ['>> SPOOFING SKY OVER BISHKEK ', 'muted', 'bar'],
      ['>> SANDBOX FS MOUNTED // NO EXIT TO HOST', 'ok'], ['>> WELCOME BACK, NOMAD_ARSEN', 'title']
    ],
    granny: [
      ['Ой, внучек, опять ты за компьютером…', 'accent'], ['Сейчас, очки найду… ', 'muted', 'bar'],
      ['Чай заварила, боорсоки на столе.', 'muted'], ['Только ничего не ломай. Хотя тут и нечего — всё понарошку.', 'ok']
    ]
  };

  var GRANNY_ERR = [
    'Ай-ай-ай, внучек. Ничего, с кем не бывает.',
    'Наверное, очки нужны. Проверь, как написал.',
    'Не спеши. Тише едешь — дальше будешь.',
    'Спроси у бабушки: напиши help.'
  ];

  async function bar(io, line, width) {
    var span = line.appendChild(document.createElement('span'));
    span.className = 'c-ok';
    for (var i = 0; i <= width; i++) {
      span.textContent = '[' + '█'.repeat(i) + ' '.repeat(width - i) + ']';
      await io.sleep(18);
    }
  }

  async function boot(io, theme) {
    theme = THEMES[theme] ? theme : 'nomad';
    var skip = false;
    function onKey() { skip = true; }
    document.addEventListener('keydown', onKey, { once: true });
    var wait = function (ms) { return skip ? Promise.resolve() : io.sleep(ms); };

    if (theme === 'nomad' || theme === 'granny') YURT.forEach(function (l) { io.print([seg(l, 'art')]); });
    else io.print([seg(theme === 'retro' ? '**** NOMAD TERMINAL ****' : '⟦ N O M A D // T E R M I N A L ⟧', 'title')]);
    io.print([seg('')]);
    for (var i = 0; i < BOOT[theme].length; i++) {
      var b = BOOT[theme][i];
      var line = io.print([seg(b[0], b[1])]);
      if (b[2] === 'bar' && !skip) await bar(io, line, 16);
      else if (b[2] === 'bar' || b[2] === 'ok') { var s = line.appendChild(document.createElement('span')); s.className = 'c-ok'; s.textContent = b[2] === 'ok' ? 'готово' : '[████████████████]'; }
      await wait(160);
    }
    document.removeEventListener('keydown', onKey);
    io.print([seg('')]);
    io.print([seg('Nomad Terminal', 'title'), seg('  — терминал кочевника. Всё в виртуальной ФС, по-настоящему ничего не выполняется.', 'muted')]);
    io.print([seg('Введи ', 'muted'), seg('help', 'accent'), seg(', чтобы увидеть команды, или ', 'muted'), seg('quest', 'accent'), seg(', чтобы начать приключение.', 'muted')]);
    io.print([seg('')]);
  }

  // Бабушка комментирует ошибки
  var origPrint = null;
  function installGranny(io) {
    if (origPrint) return;
    origPrint = io.print;
    io.print = function (segs) {
      var el = origPrint(segs);
      if (io.getTheme() === 'granny' && segs.some(function (s) { return s.c === 'err'; })) {
        origPrint([seg('  👵 ' + GRANNY_ERR[Math.floor(Math.random() * GRANNY_ERR.length)], 'muted')]);
      }
      return el;
    };
  }

  Shell.register('theme', {
    usage: 'theme [имя]',
    desc: 'сменить тему: nomad, retro, cyber, granny',
    group: 'fun',
    run: async function (ctx) {
      var name = ctx.args[0];
      if (!name) {
        ctx.out([seg('Темы:', 'title')]);
        Object.keys(THEMES).forEach(function (k) {
          ctx.out([seg((k === ctx.io.getTheme() ? '● ' : '  ') + k.padEnd(8), 'accent'), seg(THEMES[k], 'muted')]);
        });
        return ctx.out([seg('Пример: theme retro', 'muted')]);
      }
      if (!THEMES[name]) return ctx.err('нет такой темы: ' + name + '. Есть: ' + Object.keys(THEMES).join(', '));
      ctx.io.setTheme(name);
      ctx.out([seg('Тема: ' + THEMES[name], 'ok')]);
      if (name === 'granny') ctx.out([seg('👵 Ну вот, другое дело. Буквы большие, всё видно.', 'accent')]);
      if (name === 'cyber') ctx.out([seg('>> вы вошли в сеть. шучу. это всё ещё браузер.', 'accent')]);
      if (name === 'retro') ctx.out([seg('READY.', 'accent')]);
    }
  });

  root.NomadBoot = function (io, theme) { installGranny(io); return boot(io, theme); };
  root.NomadThemes = THEMES;
})(typeof self !== 'undefined' ? self : this);
