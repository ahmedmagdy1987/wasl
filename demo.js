// @ts-check
import { units, wasl } from './src/wasl.js';

const $ = (/** @type {string} */ s) => /** @type {HTMLElement} */ (document.querySelector(s));
const wait = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const still = matchMedia('(prefers-reduced-motion: reduce)');

const FAMILY = [
  ['كتاب', 'book'], ['كتابة', 'writing'], ['كاتب', 'writer'], ['كتب', 'books'],
  ['مكتب', 'office'], ['مكتبة', 'library'], ['مكتوب', 'written'],
];

const hero = wasl($('#hero'), { interval: 130 });
const pause = $('#pause');
let playing = !still.matches;
let turn = 0;

function label() {
  pause.textContent = playing ? 'Pause' : 'Play';
}
async function run(/** @type {number} */ mine) {
  for (let i = FAMILY.findIndex(([w]) => w === hero.word) + 1; mine === turn; i++) {
    await wait(1900);
    if (mine !== turn) return;
    const [word, gloss] = FAMILY[i % FAMILY.length];
    $('#gloss').textContent = gloss;
    await hero.to(word);
  }
}
pause.addEventListener('click', () => { playing = !playing; label(); turn++; if (playing) run(turn); });
label();
if (playing) run(turn);

const SAMPLE = 'مستشفى';
const [split, plain, joined] = ['split', 'plain', 'wasl'].map((h) => $(`[data-how=${h}]`));
const third = wasl(joined, { interval: 260 });
let round = 0;

async function compare() {
  const mine = ++round;
  const letters = units(SAMPLE);
  const from = still.matches ? letters.length : 1;
  joined.firstElementChild?.replaceChildren();
  third.to(SAMPLE);
  for (let n = from; n <= letters.length && mine === round; n++) {
    split.replaceChildren(...letters.slice(0, n).map((l) => Object.assign(document.createElement('span'), { className: 'letter', textContent: l })));
    plain.textContent = letters.slice(0, n).join('');
    await wait(260);
  }
}
$('#replay').addEventListener('click', compare);
new IntersectionObserver(([e], self) => { if (e.isIntersecting) { self.disconnect(); compare(); } }, { threshold: 0.4 }).observe($('#rows'));

const own = wasl($('#ownWord'));
let sent = 0;
$('#own').addEventListener('submit', async (e) => {
  e.preventDefault();
  const data = new FormData(/** @type {HTMLFormElement} */ (e.target));
  const word = (/** @type {string} */ k) => String(data.get(k) ?? '').trim();
  const mine = ++sent;
  const to = word('to');
  if (!await own.to(word('from'))) return;
  await wait(500);
  if (mine === sent) own.to(to);
});
