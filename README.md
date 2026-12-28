# wasl <span lang="ar">وصل</span>

Rewrite one Arabic word into another on screen, without breaking the joins between its letters. *Wasl* is Arabic for joining.

**[Live demo](https://ahmedmagdy1987.github.io/wasl/)** · one file · no dependencies · 2.6 kB gzipped, comments included

[![The same Arabic word animated three ways. Split into boxes, its letters come apart; typed plainly, they join late; with wasl, they join from the start.](preview.png)](https://ahmedmagdy1987.github.io/wasl/)

## The problem

An Arabic letter takes its form from its neighbours, so the usual ways to animate text go wrong:

- **Splitting into letters.** Give each letter its own box and each is shaped alone. The word falls apart.
- **Typing it out.** The joins survive, but most letters are drawn twice: first as an ending, then joined onward when the next one lands. At display sizes the word twitches all the way through.

## What it does

```js
import { wasl } from './wasl.js';

const word = wasl(document.querySelector('h1 span')); // <span lang="ar" dir="rtl">كتاب</span>
await word.to('كتابة');
```

It backs up to the part the two words share, then writes the rest. While a letter is waiting for one it will join, a zero-width joiner (U+200D) follows it, so it is already in its joined form. The last step is exactly the string you passed, with nothing left behind.

- **Lam-alef is one step**, since لا is one shape.
- **Marks stay with their letter**, and are looked past when deciding what joins.
- **The joining rules are Unicode's**, for the main Arabic blocks: Persian and Urdu letters included, zero-width non-joiners respected.
- **Screen readers get the finished word at once**, never the steps. With reduced motion, so does everyone.
- **Interrupt it freely.** A new word starts from what is on screen.

## API

| Call | What it does |
| --- | --- |
| `wasl(el, { interval })` | takes over an element's text; `interval` is ms per step, 90 by default |
| `.to(word)` | resolves `true` when written, `false` if interrupted |
| `.stop()` | stops where it is |
| `.word` | the word last asked for, even if `.stop()` cut it short |
| `steps(from, to)` | just the strings, if you have your own timeline |
| `units(text)`, `joins(a, b)` | how text is cut, and whether two pieces connect |

## Does it hold up?

[`test/browser`](test/browser/shaping.test.js) writes nine words, and changes four into others, in Chromium, Firefox and WebKit. It compares the pixels of every step with the same part of the finished word. A control repeats this without the joiners, where the pixels have to differ.

That test found the limit, too. Some fonts also have contextual alternates (`calt`), which nudge a letter for one particular neighbour. A joiner cannot know which neighbour is coming, so there the letter can still settle by a few pixels. In Readex Pro, the demo's font, that is 37 of 736 letter pairs ([script](scripts/calt.mjs)). If it shows, set `font-feature-settings: "calt" 0`, as the pixel test does.

Other fonts draw a whole word as one ligature, most often الله. No joiner can hold a shape that only exists once the word is complete, so set such words in one go.

The font also has to cover every letter in the word. If one comes from a fallback font, no library can join it.

## Use

Copy [`src/wasl.js`](src/wasl.js) into your project. It is typed with JSDoc and needs `Intl.Segmenter`, so any current browser.

MIT © Ahmed Magdy. The demo's font is Readex Pro (the subsets Google Fonts serves), under the [SIL Open Font License](fonts/OFL.txt). I built this with Claude Code, and the commits are marked as co-authored.
