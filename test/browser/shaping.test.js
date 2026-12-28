// Is the claim true on screen? Draw every step and check that its pixels equal
// the same part of the finished word. The control repeats this without the
// joiners, where the pixels must differ, so a blind test cannot pass.
//
// The claim is about joined forms. Fonts may also swap in contextual alternates
// for particular neighbours (`calt`), which no joiner can predict, so that
// feature is off here. The README says what it costs when it is on.
import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import * as playwright from 'playwright';
import { steps } from '../../src/wasl.js';

const WORDS = ['مستشفى', 'كتابة', 'مكتوب', 'سلام', 'استقلال', 'شيء', 'القاهرة', 'تصميم', 'الإسلام'];
const CHANGES = [['كتاب', 'كتابة'], ['كاتب', 'كتب'], ['مكتبة', 'مكتوب'], ['تصميم', 'تصاميم']];
const WIDTH = 900;

for (const name of (process.env.BROWSERS ?? 'chromium,firefox,webkit').split(',')) describe(name, () => {
  let browser;
  let page;
  before(async () => {
    browser = await playwright[name].launch();
    page = await browser.newPage({ viewport: { width: WIDTH, height: 260 } });
    const font = await readFile(new URL('../../fonts/readex-pro-arabic-160-700.woff2', import.meta.url), 'base64');
    await page.setContent(`<style>
      @font-face { font-family: Readex; src: url(data:font/woff2;base64,${font}); font-weight: 160 700 }
      body { margin: 0 } p { margin: 0; font: 400 120px/2 Readex; font-feature-settings: "calt" 0; white-space: nowrap }
    </style><p dir="rtl"><span>ا</span></p>`);
    await page.evaluate(() => document.fonts.ready);
  });
  after(() => browser?.close());

  const drawn = new Map();
  const draw = async (text) => {
    if (!drawn.has(text)) {
      const width = await page.evaluate((t) => {
        const span = document.querySelector('span');
        span.textContent = t;
        return span.getBoundingClientRect().width;
      }, text);
      drawn.set(text, { width, png: (await page.screenshot()).toString('base64') });
    }
    return drawn.get(text);
  };

  /** Share of the ink in the step's area that differs from the whole word. */
  const difference = async (step, whole) => {
    const one = await draw(step);
    const two = await draw(whole);
    // Stop just short of the step's edge, where the next letter's stroke begins.
    return page.evaluate(async ([a, b, w]) => {
      const read = async (png) => {
        const img = Object.assign(new Image(), { src: `data:image/png;base64,${png}` });
        await img.decode();
        const x = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height }).getContext('2d');
        x.drawImage(img, 0, 0);
        return x.getImageData(img.width - w, 0, w, img.height).data;
      };
      const [p, q] = [await read(a), await read(b)];
      let ink = 0;
      let off = 0;
      for (let i = 1; i < p.length; i += 4) {
        if (p[i] < 128 || q[i] < 128) ink++;
        if (Math.abs(p[i] - q[i]) > 96) off++;
      }
      return off / ink;
    }, [one.png, two.png, Math.floor(one.width) - 6]);
  };

  test('every step is drawn exactly like the finished word', async () => {
    for (const word of WORDS) for (const step of steps('', word)) {
      const d = await difference(step, word);
      assert.ok(d < 0.01, `${word}, at "${step}": ${(d * 100).toFixed(1)}% of ink differs`);
    }
  });

  test('so is every step from one word to another', async () => {
    for (const [from, to] of CHANGES) for (const step of steps(from, to)) {
      const word = to.startsWith(step.replace(/\u200D$/, '')) ? to : from;
      const d = await difference(step, word);
      assert.ok(d < 0.01, `${from} to ${to}, at "${step}": ${(d * 100).toFixed(1)}% of ink differs`);
    }
  });

  test('without the joiners it is not (control)', async () => {
    for (const word of WORDS) {
      let worst = 0;
      for (const step of steps('', word)) {
        if (step.endsWith('\u200D')) worst = Math.max(worst, await difference(step.slice(0, -1), word));
      }
      assert.ok(worst > 0.1, `${word}: expected a visible difference, got ${(worst * 100).toFixed(1)}%`);
    }
  });
});
