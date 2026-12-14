// Тесты разбора команд. Запуск: npm test  (или node --test tests/)
const test = require('node:test');
const assert = require('node:assert/strict');
const { parse } = require('../src/parser');

test('пустой ввод → пустая команда', () => {
  assert.deepEqual(parse(''), { cmd: '', args: [], redirect: null });
});

test('ввод только из пробелов и табов → пустая команда', () => {
  assert.deepEqual(parse('    \t   '), { cmd: '', args: [], redirect: null });
});

test('лишние пробелы между словами схлопываются', () => {
  assert.deepEqual(parse('   ls    -a     /home   '), { cmd: 'ls', args: ['-a', '/home'], redirect: null });
});

test('echo "hello world" — один аргумент, пробел внутри сохраняется', () => {
  const r = parse('echo "hello world"');
  assert.equal(r.cmd, 'echo');
  assert.deepEqual(r.args, ['hello world']);
});

test('несколько пробелов внутри кавычек не схлопываются', () => {
  assert.deepEqual(parse('echo "a    b"').args, ['a    b']);
});

test('одинарные кавычки: всё буквально, даже \\ и "', () => {
  assert.deepEqual(parse(`echo 'say "hi" \\n'`).args, ['say "hi" \\n']);
});

test('экранирование \\" внутри двойных кавычек', () => {
  assert.deepEqual(parse('echo "say \\"hi\\""').args, ['say "hi"']);
});

test('обратный слэш экранирует пробел вне кавычек', () => {
  assert.deepEqual(parse('cat my\\ file.txt').args, ['my file.txt']);
});

test('соседние куски склеиваются в один аргумент', () => {
  assert.deepEqual(parse('echo he"llo wo"rld').args, ['hello world']);
});

test('пустые кавычки дают пустой аргумент', () => {
  assert.deepEqual(parse('echo "" x').args, ['', 'x']);
});

test('незакрытая двойная кавычка → ошибка', () => {
  assert.equal(parse('echo "oops').error, 'незакрытая кавычка "');
});

test("незакрытая одинарная кавычка → ошибка", () => {
  assert.equal(parse("echo 'oops").error, "незакрытая кавычка '");
});

test('перенаправление > и >>', () => {
  assert.deepEqual(parse('echo hi > a.txt'), { cmd: 'echo', args: ['hi'], redirect: { op: '>', target: 'a.txt' } });
  assert.deepEqual(parse('echo hi >>a.txt').redirect, { op: '>>', target: 'a.txt' });
});

test('> внутри кавычек — обычный символ', () => {
  assert.deepEqual(parse('echo "a > b"'), { cmd: 'echo', args: ['a > b'], redirect: null });
});

test('> внутри слова — обычный символ (a>b)', () => {
  assert.deepEqual(parse('echo a>b'), { cmd: 'echo', args: ['a>b'], redirect: null });
});

test('> без имени файла → ошибка', () => {
  assert.equal(parse('echo hi >').error, 'не указан файл после >');
});

test('HTML в аргументах остаётся просто текстом', () => {
  assert.deepEqual(parse('echo <script>alert(1)</script>').args, ['<script>alert(1)</script>']);
});

test('кириллица и юникод', () => {
  assert.deepEqual(parse('mkdir "Юрта 1" ала-тоо').args, ['Юрта 1', 'ала-тоо']);
});
