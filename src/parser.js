/*
 * parser.js — разбор строки ввода.
 * parse('echo "hello world" > a.txt')
 *   → { cmd: 'echo', args: ['hello world'], redirect: { op: '>', target: 'a.txt' } }
 * Ничего не выполняет: только превращает текст в структуру.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Parser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var SPACE = /[ \t\n\r]/;

  /**
   * Делит строку на токены. Операторы > и >> вне кавычек становятся
   * отдельными токенами { op: '>' }; обычные токены — { word: '...' }.
   */
  function tokenize(input) {
    var tokens = [];
    var cur = '';
    var hasToken = false;     // true, если начали токен (даже пустой: "")
    var state = 'normal';     // normal | single | double
    var i = 0;

    function push() {
      if (hasToken) tokens.push({ word: cur });
      cur = ''; hasToken = false;
    }

    while (i < input.length) {
      var ch = input[i];

      if (state === 'single') {
        if (ch === "'") state = 'normal';
        else cur += ch;
        i++; continue;
      }

      if (state === 'double') {
        if (ch === '"') { state = 'normal'; i++; continue; }
        if (ch === '\\' && (input[i + 1] === '"' || input[i + 1] === '\\')) { cur += input[i + 1]; i += 2; continue; }
        cur += ch; i++; continue;
      }

      // state === 'normal'
      if (SPACE.test(ch)) { push(); i++; continue; }
      if (ch === "'") { state = 'single'; hasToken = true; i++; continue; }
      if (ch === '"') { state = 'double'; hasToken = true; i++; continue; }
      if (ch === '\\') {
        if (i + 1 < input.length) { cur += input[i + 1]; hasToken = true; i += 2; }
        else { i++; } // одинокий \ в конце игнорируем
        continue;
      }
      // > и >> — оператор только в начале слова (перед ним пробел или начало строки).
      // Поэтому в "<script>alert(1)</script>" символы > остаются обычным текстом.
      if (ch === '>' && !hasToken) {
        if (input[i + 1] === '>') { tokens.push({ op: '>>' }); i += 2; }
        else { tokens.push({ op: '>' }); i++; }
        continue;
      }
      cur += ch; hasToken = true; i++;
    }

    if (state === 'single') return { error: "незакрытая кавычка '" };
    if (state === 'double') return { error: 'незакрытая кавычка "' };
    push();
    return { tokens: tokens };
  }

  /**
   * Полный разбор: команда, аргументы, перенаправление.
   * Пустая строка → { cmd: '', args: [] }.
   */
  function parse(input) {
    if (typeof input !== 'string') input = String(input == null ? '' : input);
    var t = tokenize(input);
    if (t.error) return { error: t.error };

    var words = [];
    var redirect = null;
    for (var i = 0; i < t.tokens.length; i++) {
      var tok = t.tokens[i];
      if (tok.op) {
        if (redirect) return { error: 'можно только одно перенаправление' };
        var next = t.tokens[i + 1];
        if (!next || next.op) return { error: 'не указан файл после ' + tok.op };
        if (next.word === '') return { error: 'пустое имя файла после ' + tok.op };
        redirect = { op: tok.op, target: next.word };
        i++;
      } else {
        words.push(tok.word);
      }
    }

    if (!words.length) {
      if (redirect) return { error: 'нет команды перед ' + redirect.op };
      return { cmd: '', args: [], redirect: null };
    }
    return { cmd: words[0], args: words.slice(1), redirect: redirect };
  }

  return { parse: parse, tokenize: tokenize };
});
