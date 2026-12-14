// Квест «Поиск Тулпара»: проходится только через cd, cat, ls -a и unlock.
const test = require('node:test');
const assert = require('node:assert/strict');
const Shell = require('../src/commands');
require('../src/fun');
require('../src/game');

function make() {
  const lines = [];
  const io = { print: s => lines.push(s.map(x => x.t).join('')), clear: () => {}, sleep: () => Promise.resolve(), cancelled: () => false, setTheme() {}, getTheme: () => 'nomad' };
  const shell = new Shell({ io, storage: null });
  const run = async l => { lines.length = 0; await shell.execute(l); return lines.join('\n'); };
  return { shell, run };
}

test('перевал закрыт, пока не сказано слово', async () => {
  const { run, shell } = make();
  assert.match(await run('cd /quest/pass'), /перевал закрыт/);
  assert.equal(shell.fs.cwd, '/home/arsen');
  assert.match(await run('cat /quest/pass/summit/tulpar.txt'), /нет такого|доступ/);
});

test('неверное слово и unlock не у перевала', async () => {
  const { run } = make();
  assert.match(await run('unlock алатоо'), /Перевал — в \/quest/);
  await run('cd /quest');
  assert.match(await run('unlock кымыз'), /Неверное слово/);
});

test('полное прохождение квеста', async () => {
  const { run, shell } = make();
  await run('cd /quest');
  await run('cat start.txt');
  await run('cd ayil'); await run('cat letter.txt');
  await run('cd yurt'); assert.match(await run('cat sandyk.txt'), /Найдена часть 1 из 3/);
  await run('cd /quest/jailoo');
  assert.doesNotMatch(await run('ls'), /\.stone/);
  assert.match(await run('ls -a'), /\.stone/);
  assert.match(await run('cat .stone'), /Найдена часть 2 из 3/);
  await run('cd ../lake'); assert.match(await run('cat fisherman.txt'), /Все части у тебя/);
  await run('cd /quest');
  assert.match(await run('unlock АЛ-АТ-ОО'), /Перевал открыт/);
  await run('cd pass/summit');
  assert.match(await run('cat tulpar.txt'), /ПОБЕДА/);
  assert.equal(shell.quest.won, true);
  assert.match(await run('quest'), /найден 🏆/);
});

test('reset сбрасывает прогресс и снова закрывает перевал', async () => {
  const { run, shell } = make();
  await run('cd /quest'); await run('unlock алатоо');
  await run('reset');
  assert.equal(shell.quest.unlocked, false);
  assert.match(await run('cd /quest/pass'), /перевал закрыт/);
});
