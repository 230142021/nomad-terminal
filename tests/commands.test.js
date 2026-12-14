// Тесты команд через фейковый вывод (без браузера).
const test = require('node:test');
const assert = require('node:assert/strict');
const Shell = require('../src/commands');
require('../src/fun');
require('../src/game');

const History = require('../src/history');

function make() {
  const lines = [];
  const io = {
    print: segs => lines.push(segs.map(s => s.t).join('')),
    printed: () => lines.map(l => l),
    clear: () => { lines.length = 0; },
    sleep: () => Promise.resolve(),
    cancelled: () => false,
    setTheme: () => {},
    getTheme: () => 'nomad'
  };
  const history = new History(null);
  const shell = new Shell({ io, history, storage: null });
  const run = async line => { lines.length = 0; history.add(line); await shell.execute(line); return lines.slice(); };
  return { shell, run, history };
}

test('echo "hello world" выводит одну строку целиком', async () => {
  const { run } = make();
  assert.deepEqual(await run('echo "hello world"'), ['hello world']);
  assert.deepEqual(await run('echo   hello    world  '), ['hello world']);
});

test('echo <script> выводится как текст, а не код', async () => {
  const { run } = make();
  assert.deepEqual(await run('echo <script>alert(1)</script>'), ['<script>alert(1)</script>']);
  assert.deepEqual(await run('echo <img src=x onerror=alert(1)>'), ['<img src=x onerror=alert(1)>']);
});

test('cat несуществующего файла → понятная ошибка', async () => {
  const { run } = make();
  assert.deepEqual(await run('cat ghost.txt'), ['cat: ghost.txt: нет такого файла или каталога']);
});

test('cd в файл → ошибка, cd ../../.. → корень', async () => {
  const { run, shell } = make();
  assert.deepEqual(await run('cd readme.txt'), ['cd: readme.txt: это не каталог']);
  await run('cd ../../../../..');
  assert.deepEqual(await run('pwd'), ['/']);
  assert.equal(shell.prompt(), 'arsen@nomad:/$');
});

test('echo > файл, >> дописывает, cat читает', async () => {
  const { run } = make();
  await run('echo "первая строка" > note.txt');
  await run('echo вторая >> note.txt');
  assert.deepEqual(await run('cat note.txt'), ['первая строка', 'вторая']);
});

test('mkdir + cd + touch + ls', async () => {
  const { run } = make();
  await run('mkdir "Моя юрта"');
  await run('cd "Моя юрта"');
  await run('touch a.txt b.txt');
  assert.deepEqual(await run('ls'), ['a.txt  b.txt']);
});

test('ls -a показывает скрытые файлы', async () => {
  const { run } = make();
  await run('touch .secret');
  assert.ok(!(await run('ls')).join().includes('.secret'));
  assert.ok((await run('ls -a')).join().includes('.secret'));
});

test('неизвестная команда и синтаксическая ошибка', async () => {
  const { run } = make();
  assert.deepEqual(await run('dance'), ['dance: команда не найдена. Введи help']);
  assert.deepEqual(await run('echo "oops'), ['синтаксис: незакрытая кавычка "']);
});

test('history: без дублей и пустых, -c очищает', async () => {
  const { run } = make();
  await run('pwd'); await run('pwd'); await run('   ');
  const out = await run('history');
  assert.deepEqual(out.map(l => l.trim()), ['1  pwd', '2  history']);
  await run('history -c');
  assert.deepEqual(await run('history'), ['   1  history']);
});

test('reset возвращает исходную ФС', async () => {
  const { run } = make();
  await run('rm readme.txt');
  await run('reset');
  assert.deepEqual(await run('cat readme.txt').then(l => l[0]), 'Салам! Это Nomad Terminal — терминал кочевника.');
});

test('cowsay рисует облачко с текстом', async () => {
  const { run } = make();
  const out = await run('cowsay "Салам, кочевник"');
  assert.equal(out[1], '< Салам, кочевник >');
  assert.ok(out.some(l => l.includes('(oo)')));
});

test('rm -rf / не трогает корень', async () => {
  const { run } = make();
  await run('rm -rf /');
  assert.deepEqual(await run('ls /'), ['bin/  etc/  home/  quest/  tmp/']);
});

test('скрытый файл и пасхалка', async () => {
  const { run } = make();
  assert.ok((await run('ls -a ~')).join().includes('.yurt_secret'));
  assert.ok((await run('cat ~/.yurt_secret')).join().includes('manas'));
});
