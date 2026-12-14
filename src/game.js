/*
 * game.js — текстовый квест «Поиск Тулпара».
 * Мир квеста — обычные папки и файлы в /quest. Пройти можно только через cd и cat
 * (и одну подсказку для ls -a). Прогресс хранится в localStorage.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./commands'), require('./vfs'), require('./world'));
  else factory(root.Shell, root.VFS, root.World);
})(typeof self !== 'undefined' ? self : this, function (Shell, VFS, World) {
  'use strict';
  var seg = Shell.seg, dir = VFS.dir, file = VFS.file;
  var KEY = 'nomad-terminal:quest';
  var SECRET = 'алатоо';

  var PARTS = {
    '/quest/ayil/yurt/sandyk.txt': { n: 1, piece: 'АЛ' },
    '/quest/jailoo/.stone': { n: 2, piece: 'АТ' },
    '/quest/lake/fisherman.txt': { n: 3, piece: 'ОО' }
  };

  var SCENES = {
    '/quest': 'Ты у подножия Ала-Тоо. Отсюда видны аил, джайлоо, озеро и закрытый перевал.',
    '/quest/ayil': 'Аил. Пахнет дымом и свежими боорсоками. Собаки лениво лают.',
    '/quest/ayil/yurt': 'Внутри юрты тепло. Посередине очаг, у стены — старый сундук.',
    '/quest/jailoo': 'Джайлоо. Бескрайний луг, табун лошадей, пастух у костра.',
    '/quest/lake': 'Берег горного озера. Вода бирюзовая и ледяная.',
    '/quest/pass': 'Перевал открыт. Ветер свистит в камнях. Тропа ведёт к вершине.',
    '/quest/pass/summit': 'Вершина! Облака под ногами. Кто-то бьёт копытом за скалой…'
  };

  var TULPAR = [
    '                 .    ✦      .        ✦',
    '        ✦      /\\                .',
    '              /  \\     /\\        ✦',
    '       /\\    /    \\   /  \\   /\\',
    '      /  \\__/      \\_/    \\_/  \\___',
    '',
    '            ~~ \\\\\\\\   ~~',
    '         ~~~~ \\\\\\\\\\\\\\   ~~~~        крылатый конь',
    '      .--.__   \\\\\\\\\\\\\\\\__.-.     ТУЛПАР',
    '     (  o   \'--.________.\'  \\    вернулся домой',
    '      \'-._.\'   |  |   |  |   \\',
    '               |__|   |__|'
  ];

  function questTree() {
    return dir({
      'start.txt': file(
        'ПОИСК ТУЛПАРА\n' +
        '=============\n' +
        'Крылатый конь Тулпар, гордость твоего дедушки, улетел на вершину за перевалом.\n' +
        'Перевал сторожит дух гор: он пропустит того, кто назовёт заветное слово.\n\n' +
        'Дедушка разделил слово на три части и спрятал их: в аиле, на джайлоо и у озера.\n\n' +
        'Как играть:\n' +
        '  ls            — посмотреть, что вокруг\n' +
        '  cd ayil       — пойти в аил\n' +
        '  cat файл      — прочитать записку\n' +
        '  quest         — твой прогресс\n\n' +
        'Начни с аила: cd ayil\n'
      ),
      ayil: dir({
        'letter.txt': file(
          'Письмо от дедушки:\n\n' +
          '«Балам, если ты читаешь это — Тулпар снова улетел.\n' +
          ' Первую часть слова я спрятал в сундуке, в нашей юрте.\n' +
          ' Зайди внутрь (cd yurt) и открой сундук (cat sandyk.txt).»\n'
        ),
        yurt: dir({
          'sandyk.txt': file(
            'Скрип… Ты открываешь сундук. Под войлочным шырдаком — свиток:\n\n' +
            '    ЧАСТЬ 1 из 3:  АЛ\n\n' +
            'На обороте: «Вторую часть знает пастух на джайлоо» (cd /quest/jailoo)\n'
          ),
          'tunduk.txt': file('Ты смотришь вверх, в түндүк — купол юрты. Сквозь него видно небо. Красиво, но слова тут нет.\n')
        })
      }),
      jailoo: dir({
        'shepherd.txt': file(
          'Пастух подкидывает кизяк в костёр:\n\n' +
          '«Вторая часть лежит под камнем, здесь, на джайлоо.\n' +
          ' Только камень этот видят лишь внимательные —\n' +
          ' он прячется, как файлы, чьё имя начинается с точки.\n' +
          ' Посмотри вокруг повнимательнее…»   (подсказка: ls -a)\n'
        ),
        '.stone': file(
          'Ты переворачиваешь неприметный камень. На нём выбито:\n\n' +
          '    ЧАСТЬ 2 из 3:  АТ\n\n' +
          'Рядом следы копыт ведут к озеру (cd ../lake)\n'
        ),
        'horses.txt': file('Табун пасётся спокойно. Тулпара среди них нет — он бы выделялся крыльями.\n')
      }),
      lake: dir({
        'fisherman.txt': file(
          'Старый рыбак сматывает удочку:\n\n' +
          '«Видел я твоего Тулпара, пролетал над водой. Держи последнюю часть:»\n\n' +
          '    ЧАСТЬ 3 из 3:  ОО\n\n' +
          'Сложи части по порядку. Иди к перевалу: cd /quest, затем unlock <слово>\n'
        )
      }),
      pass: dir({
        summit: dir({
          'tulpar.txt': file('Тулпар стоит на краю скалы и радостно ржёт, узнав тебя.\nТы гладишь его по гриве. Пора домой.\n')
        })
      }, { locked: true, lockMessage: 'перевал закрыт. Встань у перевала (cd /quest) и скажи: unlock <слово>' })
    });
  }

  // Квест — часть исходного мира
  var baseCreate = World.create;
  World.create = function () { var t = baseCreate(); t.children.quest = questTree(); return t; };

  function load(shell) {
    try { var s = shell.storage && JSON.parse(shell.storage.getItem(KEY) || 'null'); if (s && s.parts) return s; } catch (e) { /* noop */ }
    return { parts: {}, unlocked: false, won: false, started: false };
  }
  function save(shell) { try { shell.storage && shell.storage.setItem(KEY, JSON.stringify(shell.quest)); } catch (e) { /* noop */ } }

  // Подключение к каждой оболочке
  Shell.plugins.push(function (shell) {
    shell.quest = load(shell);
    // Если сохранённая ФС старая (без /quest) — добавим мир квеста
    if (!shell.fs.root.children.quest) shell.fs.root.children.quest = questTree();

    shell.state.onRead = function (path, ctx) {
      var p = PARTS[path];
      if (p && !shell.quest.parts[p.n]) {
        shell.quest.parts[p.n] = p.piece; shell.quest.started = true; save(shell);
        var found = Object.keys(shell.quest.parts).length;
        ctx.out([seg('[квест] Найдена часть ' + p.n + ' из 3. Всего найдено: ' + found + '/3', 'ok')]);
        if (found === 3) ctx.out([seg('[квест] Все части у тебя! Иди к перевалу: cd /quest и unlock <слово>', 'accent')]);
      }
      if (path === '/quest/start.txt' && !shell.quest.started) { shell.quest.started = true; save(shell); }
      if (path === '/quest/pass/summit/tulpar.txt' && !shell.quest.won) {
        shell.quest.won = true; save(shell);
        ctx.out('');
        TULPAR.forEach(function (l) { ctx.out([seg(l, 'art')]); });
        ctx.out('');
        ctx.out([seg('🏆 ПОБЕДА! Ты нашёл Тулпара. Квест «Поиск Тулпара» пройден.', 'title')]);
        ctx.out([seg('Начать заново: reset', 'muted')]);
      }
    };
    shell.state.onEnter = function (path, ctx) {
      if (SCENES[path]) ctx.out([seg('📍 ' + SCENES[path], 'muted')]);
    };
    shell.state.onLocked = function (path, ctx) {
      if (path === '/quest/pass') {
        var n = Object.keys(shell.quest.parts).length;
        ctx.out([seg('🏔  Дух гор: «Назови заветное слово». У тебя ' + n + ' из 3 частей.', 'accent')]);
      }
    };
    shell.state.onReset = function () { shell.quest = { parts: {}, unlocked: false, won: false, started: false }; save(shell); };
  });

  Shell.register('quest', {
    usage: 'quest', desc: 'начать квест «Поиск Тулпара» или показать прогресс', group: 'quest',
    run: function (ctx) {
      var q = ctx.shell.quest;
      if (!q.started) {
        ctx.out([seg('🐎 Квест «Поиск Тулпара»', 'title')]);
        ctx.out('Крылатый конь улетел за перевал. Найди три части заветного слова.');
        ctx.out([seg('Начни так: ', 'muted'), seg('cd /quest', 'accent'), seg(' и ', 'muted'), seg('cat start.txt', 'accent')]);
        q.started = true; save(ctx.shell);
        return;
      }
      ctx.out([seg('🐎 Прогресс квеста', 'title')]);
      [1, 2, 3].forEach(function (n) {
        ctx.out([seg('  Часть ' + n + ': ', 'muted'), q.parts[n] ? seg('✔ ' + q.parts[n], 'ok') : seg('✗ не найдена', 'err')]);
      });
      ctx.out([seg('  Перевал:  ', 'muted'), q.unlocked ? seg('открыт', 'ok') : seg('закрыт', 'locked')]);
      ctx.out([seg('  Тулпар:   ', 'muted'), q.won ? seg('найден 🏆', 'ok') : seg('ещё не найден', 'muted')]);
      if (!q.won) ctx.out([seg('  Подсказка: ' + hint(q), 'accent')]);
    }
  });

  function hint(q) {
    if (!q.parts[1]) return 'загляни в аил: cd /quest/ayil, cat letter.txt';
    if (!q.parts[2]) return 'пастух на джайлоо что-то знает: cd /quest/jailoo';
    if (!q.parts[3]) return 'рыбак у озера: cd /quest/lake';
    if (!q.unlocked) return 'сложи части по порядку и введи в /quest: unlock <слово>';
    return 'поднимись на вершину: cd /quest/pass/summit и cat tulpar.txt';
  }

  Shell.register('unlock', {
    usage: 'unlock <слово>', desc: 'назвать заветное слово у перевала', group: 'quest',
    run: function (ctx) {
      var q = ctx.shell.quest;
      if (ctx.fs.cwd !== '/quest') return ctx.err('здесь нечего открывать. Перевал — в /quest');
      if (q.unlocked) return ctx.out([seg('Перевал уже открыт: cd pass', 'ok')]);
      var word = ctx.args.join('').toLowerCase().replace(/[\s-]/g, '');
      if (!word) return ctx.err('скажи слово: unlock <слово>');
      if (word !== SECRET && word !== 'alatoo') {
        return ctx.out([seg('🏔  Дух гор молчит. Неверное слово. (найдено частей: ' + Object.keys(q.parts).length + '/3)', 'err')]);
      }
      var r = ctx.fs.lookup('/quest/pass');
      if (!r.error) r.node.locked = false;
      q.unlocked = true; save(ctx.shell);
      ctx.out([seg('🏔  Дух гор: «Ала-Тоо… Верно. Проходи, наследник».', 'ok')]);
      ctx.out([seg('Перевал открыт! cd pass', 'accent')]);
    }
  });

  return Shell;
});
