/*
 * world.js — начальное содержимое виртуальной файловой системы.
 * Вызывается при первом запуске и по команде reset.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('./vfs'));
  else root.World = factory(root.VFS);
})(typeof self !== 'undefined' ? self : this, function (VFS) {
  'use strict';
  var dir = VFS.dir, file = VFS.file;

  function create() {
    return dir({
      home: dir({
        arsen: dir({
          'readme.txt': file(
            'Салам! Это Nomad Terminal — терминал кочевника.\n\n' +
            'Всё здесь — виртуальная файловая система в памяти браузера.\n' +
            'Можно создавать папки и файлы, ломать нечего.\n\n' +
            'С чего начать:\n' +
            '  help        — список команд\n' +
            '  ls -a       — показать всё, даже скрытое\n' +
            '  cat notes.txt\n'
          ),
          'notes.txt': file('Список дел:\n- выучить cd и cat\n- проверить, что echo <script> не выполняется\n- найти Тулпара\n'),
          projects: dir({
            'nomad-way.txt': file('Nomad Way — двуязычный сайт-путеводитель по Кыргызстану.\nМеста, карта, планировщик маршрутов, избранное.\n')
          })
        })
      }),
      etc: dir({
        motd: file('Добро пожаловать в аил. Здесь рады гостям.\n'),
        hostname: file('nomad\n')
      }),
      bin: dir({
        'README': file('Здесь лежали бы программы. Но у нас все команды — функции JavaScript,\nони не трогают настоящий компьютер.\n')
      }),
      tmp: dir()
    });
  }

  return { create: create };
});
