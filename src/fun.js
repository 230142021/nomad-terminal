/*
 * fun.js — команды с характером: fortune, cowsay, hack, chai/coffee, kymyz и пасхалки.
 * Все они только печатают текст. «hack» — это анимация, а не взлом.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./commands'));
  else factory(root.Shell);
})(typeof self !== 'undefined' ? self : this, function (Shell) {
  'use strict';
  var seg = Shell.seg, register = Shell.register;

  var PROVERBS = [
    ['Көп сүйлөгөн көп жаңылат.', 'Кто много говорит, тот много ошибается.'],
    ['Жети өлчөп, бир кес.', 'Семь раз отмерь, один раз отрежь.'],
    ['Ат — эрдин канаты.', 'Конь — крылья джигита.'],
    ['Бир көргөн — билиш, эки көргөн — тааныш.', 'Увиделись раз — знакомые, увиделись дважды — приятели.'],
    ['Эмгектин наны таттуу.', 'Хлеб, заработанный трудом, сладок.']
  ];
  var TIPS = [
    'Совет кочевника: ls -a показывает то, что прячется.',
    'Совет кочевника: Tab дописывает команду за тебя.',
    'Совет кочевника: cd без аргументов всегда приведёт домой.',
    'Совет кочевника: echo "текст" > файл — так пишут письма в степи.'
  ];
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

  register('fortune', {
    usage: 'fortune', desc: 'кыргызская пословица или совет', group: 'fun',
    run: function (ctx) {
      if (Math.random() < 0.2) return ctx.out([seg(pick(TIPS), 'accent')]);
      var p = pick(PROVERBS);
      ctx.out([seg('«' + p[0] + '»', 'accent')]);
      ctx.out([seg('  — ' + p[1], 'muted')]);
    }
  });

  // ---------- cowsay ----------
  function bubble(text, width) {
    var words = text.split(/\s+/).filter(Boolean), lines = [], cur = '';
    words.forEach(function (w) {
      while (w.length > width) { if (cur) { lines.push(cur); cur = ''; } lines.push(w.slice(0, width)); w = w.slice(width); }
      if ((cur + ' ' + w).trim().length > width) { lines.push(cur); cur = w; } else cur = (cur + ' ' + w).trim();
    });
    if (cur || !lines.length) lines.push(cur);
    var w = Math.max.apply(null, lines.map(function (l) { return l.length; }));
    var out = [' ' + '_'.repeat(w + 2)];
    lines.forEach(function (l, i) {
      var L = lines.length === 1 ? '<' : i === 0 ? '/' : i === lines.length - 1 ? '\\' : '|';
      var R = lines.length === 1 ? '>' : i === 0 ? '\\' : i === lines.length - 1 ? '/' : '|';
      out.push(L + ' ' + l + ' '.repeat(w - l.length) + ' ' + R);
    });
    out.push(' ' + '-'.repeat(w + 2));
    return out;
  }
  var COW = ['        \\   ^__^', '         \\  (oo)\\_______', '            (__)\\       )\\/\\', '                ||----w |', '                ||     ||'];
  var YAK = ['        \\    (\\_/)', '         \\  ( o.o )~~~~~~~~.', '             \\_U_/  ЯК    )\\', '              /||~~~~~~~||', '              ^^       ^^'];

  register('cowsay', {
    usage: 'cowsay [-y] <текст>', desc: 'корова (или як с -y) говорит текст', group: 'fun',
    more: ['-y  вместо коровы — тяньшанский як (пасхалка)'],
    run: function (ctx) {
      var yak = ctx.args[0] === '-y';
      var text = (yak ? ctx.args.slice(1) : ctx.args).join(' ') || (yak ? 'Мөө! Я як с Сон-Куля.' : 'Муу! Введи cowsay <текст>');
      bubble(text, 40).concat(yak ? YAK : COW).forEach(function (l) { ctx.out([seg(l, 'art')]); });
    }
  });

  // ---------- hack (только анимация) ----------
  register('hack', {
    usage: 'hack [цель]', desc: '«взломать» что-нибудь (это просто анимация)', group: 'fun',
    run: async function (ctx) {
      var target = ctx.args.join(' ') || 'пентагон';
      var steps = ['Подключаемся к ' + target, 'Обходим файрвол', 'Подбираем пароль', 'Скачиваем секреты'];
      ctx.out([seg('[hack] Цель: ' + target, 'accent')]);
      for (var i = 0; i < steps.length; i++) {
        for (var p = 0; p <= 20; p += 4) {
          if (ctx.io.cancelled()) return ctx.out([seg('^C — взлом прерван. Совесть победила.', 'warn')]);
          await ctx.io.sleep(45);
        }
        var hex = Array.from({ length: 6 }, function () { return Math.floor(Math.random() * 65536).toString(16).padStart(4, '0'); }).join(' ');
        ctx.out([seg('  ' + steps[i].padEnd(26, '.') + ' ', 'muted'), seg('[████████████████████] ', 'ok'), seg(hex, 'muted')]);
      }
      ctx.out([seg('ДОСТУП ПОЛУЧЕН… ', 'err'), seg('шутка 😄', 'accent')]);
      ctx.out([seg('Мы в виртуальной файловой системе внутри браузера. Ломать здесь нечего,', 'muted')]);
      ctx.out([seg('и это главная фишка проекта: терминал не выполняет настоящих команд.', 'muted')]);
    }
  });

  // ---------- чай / кофе / кымыз ----------
  register('chai', {
    usage: 'chai', desc: 'заварить чай в юрте', group: 'fun',
    run: async function (ctx) {
      var frames = ['   (  )', '    )  (', '   (  )'];
      ctx.out([seg('Ставим казан на огонь…', 'muted')]);
      for (var i = 0; i < 3; i++) { if (ctx.io.cancelled()) return; await ctx.io.sleep(250); ctx.out([seg(frames[i], 'muted')]); }
      ['  .------.', '  |      |]', '  \\      /', "   `----'"].forEach(function (l) { ctx.out([seg(l, 'art')]); });
      ctx.out([seg('Чай с молоком готов. Боорсоки на дасторконе. Алыңыз! ☕', 'ok')]);
    }
  });

  register('coffee', {
    usage: 'coffee', desc: 'кофе? в юрте пьют чай', group: 'fun',
    run: function (ctx) {
      ctx.out([seg('418 I\'m a teapot', 'warn')]);
      ctx.out([seg('В юрте кофе не варят. Попробуй ', 'muted'), seg('chai', 'accent'), seg(' или ', 'muted'), seg('kymyz', 'accent'), seg('.', 'muted')]);
    }
  });

  register('kymyz', {
    usage: 'kymyz', desc: 'угоститься кымызом', group: 'fun',
    run: function (ctx) {
      var n = Number(ctx.shell.state.kymyz || 0) + 1;
      ctx.shell.state.kymyz = n;
      if (n === 1) ctx.out([seg('Тебе налили пиалу кымыза. Кисловато, но бодрит! 🥛', 'ok')]);
      else if (n < 4) ctx.out([seg('Ещё пиалу? Хозяйка довольна: «Ич, ич!» (' + n + ')', 'ok')]);
      else ctx.out([seg('Ну всё, хватит. Тебе ещё за Тулпаром идти. (' + n + ')', 'warn')]);
    }
  });

  // ---------- Пасхалки (не видны в help) ----------
  register('sudo', {
    usage: 'sudo', desc: 'пасхалка', hidden: true,
    run: function (ctx) {
      ctx.out([seg('[sudo] пароль для arsen: ', 'muted'), seg('••••••••', 'muted')]);
      ctx.out([seg('Ты не хан этого терминала. Этот инцидент будет передан аксакалам.', 'err')]);
    }
  });

  register('exit', {
    usage: 'exit', desc: 'пасхалка', hidden: true,
    run: function (ctx) { ctx.out([seg('Кочевники не уходят — они перекочёвывают. Закрой вкладку, если очень нужно 🐎', 'accent')]); }
  });

  register('manas', {
    usage: 'manas', desc: 'пасхалка', hidden: true,
    run: function (ctx) {
      ctx.out([seg('Эпос «Манас» — одно из самых длинных эпических сказаний в мире.', 'title')]);
      ctx.out([seg('Ты нашёл скрытую команду. Достижение: «Манасчы» 🏆', 'ok')]);
    }
  });

  var originalRm = Shell.registry.rm;
  register('rm', Object.assign({}, originalRm, {
    run: function (ctx) {
      if (ctx.args.join(' ').replace(/\s+/g, ' ') === '-rf /' || ctx.args.join(' ') === '-r /') {
        ctx.out([seg('Ой-ой. В настоящем терминале это стёрло бы всё.', 'err')]);
        return ctx.out([seg('Здесь корень защищён, а ФС виртуальная. Но больше так не делай 😉', 'muted')]);
      }
      return originalRm.run(ctx);
    }
  }));

  return Shell;
});
