/*
 * history.js — история команд.
 * Не пишет пустые строки и подряд идущие дубли, хранит до 200 записей,
 * сохраняется в localStorage (если доступен), поддерживает навигацию ↑/↓.
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.History = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var MAX = 200;

  function History(storage, key) {
    this.storage = storage || null;
    this.key = key || 'nomad-terminal:history';
    this.items = [];
    this.cursor = 0;      // позиция при листании (items.length = «новая строка»)
    this.draft = '';      // недописанная строка, которую вернём стрелкой ↓
    try {
      var saved = this.storage && JSON.parse(this.storage.getItem(this.key) || '[]');
      if (Array.isArray(saved)) this.items = saved.filter(function (x) { return typeof x === 'string' && x.trim(); }).slice(-MAX);
    } catch (e) { this.items = []; }
    this.reset();
  }

  History.prototype.save = function () {
    try { if (this.storage) this.storage.setItem(this.key, JSON.stringify(this.items)); } catch (e) { /* хранилище недоступно — работаем в памяти */ }
  };

  /** Добавить команду. Возвращает true, если добавлена. */
  History.prototype.add = function (line) {
    var cmd = String(line == null ? '' : line);
    if (!cmd.trim()) { this.reset(); return false; }                       // пустые не пишем
    if (this.items[this.items.length - 1] === cmd) { this.reset(); return false; } // дубль подряд
    this.items.push(cmd);
    if (this.items.length > MAX) this.items = this.items.slice(-MAX);
    this.save();
    this.reset();
    return true;
  };

  History.prototype.clear = function () { this.items = []; this.save(); this.reset(); };
  History.prototype.reset = function () { this.cursor = this.items.length; this.draft = ''; };

  /** Стрелка ↑: current — что сейчас в строке ввода. */
  History.prototype.up = function (current) {
    if (!this.items.length) return current;
    if (this.cursor === this.items.length) this.draft = current;
    if (this.cursor > 0) this.cursor--;
    return this.items[this.cursor];
  };

  /** Стрелка ↓ */
  History.prototype.down = function () {
    if (this.cursor >= this.items.length) return this.draft;
    this.cursor++;
    return this.cursor === this.items.length ? this.draft : this.items[this.cursor];
  };

  History.MAX = MAX;
  return History;
});
