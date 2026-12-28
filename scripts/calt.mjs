// How often does the demo's font respace a letter for one particular neighbour?
// Compare the width of each joined pair with its two halves held apart.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright';

const FIRST = 'بتثجحخسشصضطظعغفقكلمنهيئ'; // letters that join onward
const NEXT = [...FIRST, ...'اأدذرزوةى'];
const J = '\u200D';

const font = await readFile(new URL('../fonts/readex-pro-arabic-160-700.woff2', import.meta.url), 'base64');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>
  @font-face { font-family: Readex; src: url(data:font/woff2;base64,${font}); font-weight: 160 700 }
  span { font: 400 120px Readex; white-space: nowrap }
</style><span dir="rtl">ا</span>`);
await page.evaluate(() => document.fonts.ready);

const moved = await page.evaluate(([first, next, j]) => {
  const span = document.querySelector('span');
  const width = (text) => { span.textContent = text; return span.getBoundingClientRect().width; };
  const out = [];
  for (const a of first) for (const b of next) {
    if (a === 'ل' && 'اأ'.includes(b)) continue; // lam-alef is one shape, and one step
    const d = width(a + b + j) - width(a + j) - width(j + b + j);
    if (Math.abs(d) > 0.05) out.push([a + b, d]);
  }
  return out;
}, [[...FIRST], NEXT, J]);
await browser.close();

const total = FIRST.length * NEXT.length;
const most = Math.max(...moved.map(([, d]) => Math.abs(d)));
console.log(`${moved.length} of ${total} pairs move, by up to ${most.toFixed(1)}px at 120px`);
console.log(moved.map(([pair]) => pair).join(' '));
