// Тесты истории: дубли, пустые, сохранение между перезагрузками.
const test = require('node:test');
const assert = require('node:assert/strict');
const History = require('../src/history');

function memoryStorage() {
  const data = {};
  return { getItem: k => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}

test('пустые и пробельные команды не записываются', () => {
  const h = new History(memoryStorage());
  h.add(''); h.add('   '); h.add('\t');
  assert.deepEqual(h.items, []);
});

test('подряд идущие дубли не записываются, но через одну — да', () => {
  const h = new History(memoryStorage());
  ['ls', 'ls', 'pwd', 'ls'].forEach(c => h.add(c));
  assert.deepEqual(h.items, ['ls', 'pwd', 'ls']);
});

test('история переживает "перезагрузку" (новый объект с тем же хранилищем)', () => {
  const st = memoryStorage();
  const a = new History(st);
  a.add('cd /etc'); a.add('cat motd');
  const b = new History(st);
  assert.deepEqual(b.items, ['cd /etc', 'cat motd']);
});

test('↑/↓ листают историю и возвращают недописанную строку', () => {
  const h = new History(memoryStorage());
  ['one', 'two', 'three'].forEach(c => h.add(c));
  assert.equal(h.up('черновик'), 'three');
  assert.equal(h.up(), 'two');
  assert.equal(h.up(), 'one');
  assert.equal(h.up(), 'one', 'выше первой не уходит');
  assert.equal(h.down(), 'two');
  assert.equal(h.down(), 'three');
  assert.equal(h.down(), 'черновик');
});

test('лимит 200 записей', () => {
  const h = new History(memoryStorage());
  for (let i = 0; i < 250; i++) h.add('cmd ' + i);
  assert.equal(h.items.length, 200);
  assert.equal(h.items[0], 'cmd 50');
});

test('работает без localStorage и с испорченными данными', () => {
  assert.doesNotThrow(() => new History(null).add('ls'));
  const st = memoryStorage();
  st.setItem('nomad-terminal:history', '{не json');
  assert.deepEqual(new History(st).items, []);
});
