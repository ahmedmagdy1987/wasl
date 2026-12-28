// @ts-check
/**
 * wasl (وصل, "joining"): change one Arabic word into another while every
 * letter keeps the joined form it has in the finished word.
 *
 * Arabic letters take their shape from their neighbours. Cut a word into
 * letters to animate it and the joins break; type it one letter at a time and
 * most letters are drawn twice, first as an ending and then joined onward. Both
 * follow from what the browser is given to shape, so that is what this fixes.
 */

// Joining_Type for the main Arabic blocks, from the Unicode Character Database.
// D joins on both sides, R only to the letter before it, C (tatweel) causes joining.
const D = /[\u0620\u0626\u0628\u062A-\u062E\u0633-\u063F\u0641-\u0647\u0649\u064A\u066E\u066F\u0678-\u0687\u069A-\u06BF\u06C1\u06C2\u06CC\u06CE\u06D0\u06D1\u06FA-\u06FC\u06FF\u0750-\u0758\u075C-\u076A\u076D-\u0770\u0772\u0775-\u0777\u077A-\u077F\u0883-\u0886\u0889-\u088D\u088F\u08A0-\u08A9\u08AF\u08B0\u08B3-\u08B8\u08BA-\u08C8\u0640]/u;
const R = /[\u0622-\u0625\u0627\u0629\u062F-\u0632\u0648\u0671-\u0673\u0675-\u0677\u0688-\u0699\u06C0\u06C3-\u06CB\u06CD\u06CF\u06D2\u06D3\u06D5\u06EE\u06EF\u0759-\u075B\u076B\u076C\u0771\u0773\u0774\u0778\u0779\u0870-\u0882\u088E\u08AA-\u08AC\u08AE\u08B1\u08B2\u08B9]/u;

const LAM = /^[\u0644\u06B5-\u06B8\u076A\u08A6\u08C7]/u;
const ALEF = /^[\u0622\u0623\u0625\u0627\u0671-\u0673\u0675]/u;
const ZWJ = '\u200D';
const ZWNJ = '\u200C';

const segmenter = new Intl.Segmenter('ar', { granularity: 'grapheme' });

/**
 * Split text into the smallest pieces that can be shown on their own: letters
 * with their marks, and lam-alef, which is written as one ligature.
 * @param {string} text @returns {string[]}
 */
export function units(text) {
  /** @type {string[]} */
  const out = [];
  for (const { segment } of segmenter.segment(text)) {
    const prev = out.at(-1);
    if (prev && LAM.test(prev) && !prev.includes(ZWNJ) && ALEF.test(segment) && [...segmenter.segment(prev)].length === 1) {
      out[out.length - 1] += segment;
    } else out.push(segment);
  }
  return out;
}

/**
 * Do two neighbouring units join in writing?
 * @param {string | undefined} before @param {string | undefined} after
 */
export function joins(before, after) {
  if (!before || !after || before.endsWith(ZWNJ)) return false;
  const letters = [...before].filter((c) => D.test(c) || R.test(c));
  const last = letters.at(-1);
  return last !== undefined && D.test(last) && (D.test(after[0]) || R.test(after[0]));
}

/**
 * The first `n` units, with the last one held in the shape it has in the whole.
 * @param {string[]} all @param {number} n
 */
const held = (all, n) => all.slice(0, n).join('') + (joins(all[n - 1], all[n]) ? ZWJ : '');

/**
 * Every string to show on the way from one word to the other: back up to what
 * they share, then write the rest. The last string is exactly `to`.
 * @param {string} from @param {string} to @returns {string[]}
 */
export function steps(from, to) {
  if (from === to) return [];
  const a = units(from);
  const b = units(to);
  let shared = 0;
  while (shared < a.length && shared < b.length && a[shared] === b[shared]) shared++;
  /** @type {string[]} */
  const out = [];
  for (let n = a.length - 1; n > shared; n--) out.push(held(a, n));
  // At the turn the shared part already belongs to the new word, so it takes
  // the shape it will have there.
  if (shared < a.length) out.push(held(b, shared));
  for (let n = shared + 1; n <= b.length; n++) out.push(held(b, n));
  return out.filter((s, i) => s !== (i ? out[i - 1] : from));
}

/** @type {WeakMap<HTMLElement, { word: string, stop(): void }>} */
const live = new WeakMap();

/**
 * Drive an element. Calling this again on the same element replaces the first.
 *
 * Assistive technology gets the finished word at once; only sighted readers get
 * the steps. With reduced motion everyone gets the finished word at once.
 *
 * @param {HTMLElement} el its text is the starting word
 * @param {{ interval?: number }} [options] milliseconds per step
 */
export function wasl(el, { interval = 90 } = {}) {
  const old = live.get(el);
  if (old) {
    old.stop();
    el.textContent = old.word;
  }
  const doc = el.ownerDocument;
  const shown = doc.createElement('span');
  const spoken = doc.createElement('span');
  let word = (el.textContent ?? '').trim();
  /** @type {ReturnType<typeof setTimeout> | undefined} */
  let timer;
  /** @type {((finished: boolean) => void) | undefined} */
  let settle;

  shown.ariaHidden = 'true';
  shown.textContent = spoken.textContent = word;
  spoken.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  el.replaceChildren(shown, spoken);

  const finish = (/** @type {boolean} */ done) => {
    clearTimeout(timer);
    const s = settle;
    settle = undefined;
    s?.(done);
  };

  const control = {
    /** The word last asked for; after `stop()` the screen may show part of it. */
    get word() { return word; },

    /**
     * Change to `next`. Resolves true when it is written, or false if another
     * change or `stop()` came first. A change made midway starts from what is
     * on screen, so nothing jumps.
     * @param {string} next @returns {Promise<boolean>}
     */
    to(next) {
      finish(false);
      const now = (shown.textContent ?? '').replace(/\u200D$/, '');
      word = spoken.textContent = next;
      const still = doc.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const queue = still ? [next] : steps(now, next);
      if (!queue.length) shown.textContent = next;
      return new Promise((resolve) => {
        settle = resolve;
        const tick = () => {
          const s = queue.shift();
          if (s === undefined) return finish(true);
          shown.textContent = s;
          if (queue.length) timer = setTimeout(tick, interval);
          else finish(true);
        };
        tick();
      });
    },

    /** Stop where it is. */
    stop() { finish(false); },
  };
  live.set(el, control);
  return control;
}
