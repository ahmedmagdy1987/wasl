import { test } from 'node:test';
import assert from 'node:assert/strict';
import { joins, steps, units, wasl } from '../../src/wasl.js';

const J = '\u200D';

test('backs up to the shared beginning, then writes the rest', () => {
  assert.deepEqual(steps('كتاب', 'كتب'), [`كتا`, `كت${J}`, 'كتب']);
});

test('a letter that joins onward is held in its joined shape', () => {
  assert.deepEqual(steps('', 'بيت'), [`ب${J}`, `بي${J}`, 'بيت']);
});

test('letters that never join forward are left alone', () => {
  assert.deepEqual(steps('', 'دار'), ['د', 'دا', 'دار']);
});

test('nothing joins to a bare hamza', () => {
  assert.equal(joins('ي', 'ء'), false);
  assert.deepEqual(steps('', 'شيء'), [`ش${J}`, 'شي', 'شيء']);
});

test('lam-alef is one step, because it is one shape', () => {
  assert.deepEqual(units('سلام'), ['س', 'لا', 'م']);
  assert.deepEqual(units('الآن'), ['ا', 'لآ', 'ن']);
  assert.deepEqual(units('لَا'), ['لَا']);
  assert.deepEqual(units('للا'), ['ل', 'لا']);
  assert.equal(joins('لا', 'م'), false);
});

test('marks travel with their letter and do not hide the join', () => {
  assert.deepEqual(units('كُتّاب'), ['كُ', 'تّ', 'ا', 'ب']);
  assert.equal(steps('', 'كُتب')[0], `كُ${J}`);
});

test('a zero-width non-joiner is respected', () => {
  assert.deepEqual(steps('', 'می‌روم').slice(0, 3), [`م${J}`, 'می‌', 'می‌ر']);
});

test('Persian and Urdu letters join too', () => {
  assert.ok(joins('پ', 'ی') && joins('گ', 'ل') && joins('ہ', 'ے'));
  assert.ok(!joins('ڑ', 'ک') && !joins('ے', 'ک'));
});

test('no step repeats, and the last is exactly the target', () => {
  const words = ['كتاب', 'كاتب', 'مكتبة', 'مكتوب', 'سلام', 'لا', '', 'design', 'تصميم web', '٢٠٢٦', 'شيء', '👩🏽‍💻'];
  for (const from of words) for (const to of words) {
    const s = steps(from, to);
    if (from === to) { assert.deepEqual(s, []); continue; }
    assert.equal(s.at(-1), to);
    [from, ...s].forEach((v, i, all) => assert.ok(i === 0 || v !== all[i - 1], `${from} > ${to}: ${JSON.stringify(s)}`));
  }
});

test('the drawn shape of every letter already matches the finished word', () => {
  // While writing, a unit joins to its left exactly when it does in the target.
  for (const to of ['مستشفى', 'استقلال', 'لؤلؤة', 'مسؤولية', 'الإسلام']) {
    const all = units(to);
    steps('', to).forEach((s, i) => assert.equal(s.endsWith(J), joins(all[i], all[i + 1])));
  }
});

/** Just enough of a DOM for one element with text in it. */
function element(text) {
  const doc = { defaultView: null, createElement: () => ({ style: {}, textContent: '' }) };
  let kids = [{ textContent: text }];
  return {
    ownerDocument: doc,
    get textContent() { return kids.map((k) => k.textContent).join(''); },
    set textContent(t) { kids = [{ textContent: t }]; },
    get shown() { return kids[0].textContent; },
    get spoken() { return kids[1].textContent; },
    replaceChildren(...next) { kids = next; },
  };
}

test('writes the word, and gives assistive technology the end of it at once', async () => {
  const el = element('كتاب');
  const done = wasl(el, { interval: 1 }).to('مكتوب');
  assert.equal(el.spoken, 'مكتوب');
  assert.notEqual(el.shown, 'مكتوب');
  assert.equal(await done, true);
  assert.equal(el.shown, 'مكتوب');
});

test('a second change interrupts the first', async () => {
  const el = element('كتاب');
  const word = wasl(el, { interval: 1 });
  const first = word.to('مكتبة');
  const second = word.to('كاتب');
  assert.deepEqual(await Promise.all([first, second]), [false, true]);
  assert.equal(el.shown, 'كاتب');
});

test('taking over the same element twice does not double the word', () => {
  const el = element('كتاب');
  wasl(el);
  assert.equal(wasl(el).word, 'كتاب');
});
