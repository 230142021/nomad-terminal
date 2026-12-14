// Тесты виртуальной ФС: пути, ловушки cd/cat.
const test = require('node:test');
const assert = require('node:assert/strict');
const VFS = require('../src/vfs');
const { dir, file } = VFS;

function make() {
  return new VFS(dir({
    home: dir({ arsen: dir({ 'readme.txt': file('привет'), docs: dir() }) }),
    etc: dir({ motd: file('motd') }),
    vault: dir({ gold: file('$$$') }, { locked: true, lockMessage: 'закрыто' })
  }), '/home/arsen');
}

test('cd ../../.. не уходит выше корня', () => {
  const fs = make();
  assert.equal(fs.cd('../../../../../..').path, '/');
  assert.equal(fs.cwd, '/');
  fs.cd('..');
  assert.equal(fs.cwd, '/');
});

test('normalize: ., .., //, ~', () => {
  const fs = make();
  assert.equal(fs.resolve('/home//arsen/./docs/..'), '/home/arsen');
  assert.equal(fs.resolve('~/docs'), '/home/arsen/docs');
  assert.equal(fs.resolve('/../../etc'), '/etc');
});

test('cd в файл → ошибка "это не каталог", папка не меняется', () => {
  const fs = make();
  assert.equal(fs.cd('readme.txt').error, 'это не каталог');
  assert.equal(fs.cwd, '/home/arsen');
});

test('cd в несуществующую папку → ошибка', () => {
  const fs = make();
  assert.equal(fs.cd('nope').error, 'нет такого файла или каталога');
  assert.equal(fs.cwd, '/home/arsen');
});

test('путь через файл (readme.txt/x) → ошибка "это не каталог"', () => {
  assert.equal(make().read('readme.txt/x').error, 'это не каталог');
});

test('cat несуществующего файла и cat каталога → ошибки', () => {
  const fs = make();
  assert.equal(fs.read('ghost.txt').error, 'нет такого файла или каталога');
  assert.equal(fs.read('docs').error, 'это каталог');
});

test('cd без аргумента → домой', () => {
  const fs = make();
  fs.cd('/etc');
  assert.equal(fs.cd().path, '/home/arsen');
});

test('mkdir, touch, повторное создание и недопустимые имена', () => {
  const fs = make();
  assert.ok(fs.mkdir('new').ok);
  assert.equal(fs.mkdir('new').error, 'файл уже существует');
  assert.equal(fs.mkdir('missing/child').error, 'нет такого файла или каталога');
  assert.ok(fs.mkdir('a/b/c', true).ok);
  assert.ok(fs.isDir('a/b/c'));
  assert.ok(fs.touch('t.txt').ok);
  fs.write('t.txt', 'data');
  fs.touch('t.txt');
  assert.equal(fs.read('t.txt').content, 'data', 'touch не стирает существующий файл');
  assert.equal(fs.mkdir('..').error, 'файл уже существует');
});

test('запись с > и >>', () => {
  const fs = make();
  fs.write('log.txt', 'a\n');
  fs.write('log.txt', 'b\n', true);
  assert.equal(fs.read('log.txt').content, 'a\nb\n');
  assert.equal(fs.write('docs', 'x').error, 'это каталог');
});

test('закрытая папка не открывается', () => {
  const fs = make();
  const r = fs.cd('/vault');
  assert.ok(r.locked);
  assert.equal(fs.cwd, '/home/arsen');
});

test('rm: файл, папка без -r, корень, текущая папка', () => {
  const fs = make();
  assert.ok(fs.rm('readme.txt').ok);
  assert.match(fs.rm('docs').error, /это каталог/);
  assert.equal(fs.rm('/').error, 'нельзя удалить корень');
  assert.match(fs.rm('/home', true).error, /в которой ты находишься/);
});

test('ls скрывает файлы на точку без -a', () => {
  const fs = make();
  fs.touch('.hidden');
  assert.ok(!fs.ls('.').entries.some(e => e.name === '.hidden'));
  assert.ok(fs.ls('.', true).entries.some(e => e.name === '.hidden'));
});

test('имена __proto__ и constructor не ломают объект', () => {
  const fs = make();
  assert.equal(fs.mkdir('__proto__').error, 'недопустимое имя');
  assert.ok(fs.mkdir('constructor').ok);
  assert.ok(fs.isDir('constructor'));
  assert.ok(fs.mkdir('x/constructor/y', true).ok);
  assert.equal(fs.read('toString').error, 'нет такого файла или каталога');
});

test('сквозь закрытую папку нельзя ни читать, ни писать, ни удалять её', () => {
  const fs = make();
  assert.match(fs.read('/vault/gold').error, /доступ закрыт/);
  assert.match(fs.touch('/vault/new.txt').error, /доступ закрыт/);
  assert.match(fs.rm('/vault', true).error, /доступ закрыт/);
  assert.match(fs.ls('/vault').error, /доступ закрыт/);
});
