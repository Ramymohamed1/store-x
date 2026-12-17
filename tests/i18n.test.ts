import { describe, expect, it } from 'vitest';
import { TRANSLATION_KEYS, createTranslator } from '../src/lib/i18n.js';

/**
 * Every string that carries a placeholder must be written the way the translator
 * reads it: {{name}}, with two braces. A single-braced {name} looks correct in the
 * source and then reaches the shopper verbatim, which is exactly what happened to
 * the coupon confirmation.
 */
describe('the dictionary placeholders', () => {
  const langs = ['ar', 'en'] as const;

  for (const lang of langs) {
    it(`substitutes every placeholder in ${lang}`, () => {
      const t = createTranslator(lang);
      const unresolved: string[] = [];

      for (const key of TRANSLATION_KEYS) {
        const raw = t(key);
        // One pass with a value for each name the string mentions, in the form
        // the translator expects.
        const names = [...raw.matchAll(/\{\{(\w+)\}\}/g)].map((match) => match[1]);
        if (names.length === 0) continue;
        const filled = t(key, Object.fromEntries(names.map((name) => [name, 'X'])));
        if (filled.includes('{{')) unresolved.push(key);
      }

      expect(unresolved).toEqual([]);
    });

    it(`leaves no single-braced placeholder in ${lang}`, () => {
      const t = createTranslator(lang);
      const wrong: string[] = [];
      for (const key of TRANSLATION_KEYS) {
        const raw = t(key);
        // A {word} that is not part of a {{word}} is a placeholder the translator
        // will never replace.
        const singles = raw.replace(/\{\{\w+\}\}/g, '').match(/\{\w+\}/g);
        if (singles) wrong.push(`${key}: ${singles.join(', ')}`);
      }
      expect(wrong).toEqual([]);
    });
  }
});
