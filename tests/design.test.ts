/**
 * The rules that keep the port from rotting.
 *
 * A translation that exists in one language only, a view calling a key that is
 * not in the dictionary, or a colour typed into a template instead of a token —
 * each of those is invisible until someone sees a blank line or a stray shade,
 * so they fail here instead.
 */
import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createTranslator, TRANSLATION_KEYS } from '../src/lib/i18n.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const viewsDir = path.join(root, 'views');

function viewFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const full = path.join(dir, entry);
    return statSync(full).isDirectory() ? viewFiles(full) : full.endsWith('.ejs') ? [full] : [];
  });
}

const views = viewFiles(viewsDir).map((file) => ({
  file: path.relative(root, file),
  text: readFileSync(file, 'utf8'),
}));

describe('the dictionary', () => {
  const ar = createTranslator('ar');
  const en = createTranslator('en');

  it('has both languages for every key, and neither is empty', () => {
    const missing = TRANSLATION_KEYS.filter((key) => {
      const a = ar(key);
      const e = en(key);
      return a === key || e === key || a.trim() === '' || e.trim() === '';
    });
    expect(missing).toEqual([]);
  });

  it('keeps every numeral Latin', () => {
    // Prices, dates and counts all read with Latin digits; an Arabic-Indic digit
    // in the copy would be the only one on the page.
    const source = readFileSync(path.join(root, 'src/lib/i18n.ts'), 'utf8');
    expect(source.match(/[\u0660-\u0669]/g)).toBeNull();
  });

  it('has no duplicate keys', () => {
    const source = readFileSync(path.join(root, 'src/lib/i18n.ts'), 'utf8');
    const keys = [...source.matchAll(/^\s*'([\w.]+)':\s*\{/gm)].map((match) => match[1]!);
    const seen = new Set<string>();
    const duplicates = keys.filter((key) => (seen.has(key) ? true : (seen.add(key), false)));
    expect(duplicates).toEqual([]);
  });
});

describe('the views', () => {
  it('only ask for keys the dictionary has', () => {
    const known = new Set(TRANSLATION_KEYS);
    const unknown: string[] = [];

    for (const { file, text } of views) {
      for (const match of text.matchAll(/\bt\(\s*'([^']+)'/g)) {
        const key = match[1]!;
        if (key.endsWith('.')) {
          // A key built at render time, like t('status.' + order.status): the
          // prefix has to exist in the dictionary.
          if (![...known].some((candidate) => candidate.startsWith(key))) unknown.push(`${file}: ${key}*`);
          continue;
        }
        if (!known.has(key)) unknown.push(`${file}: ${key}`);
      }
    }

    expect(unknown).toEqual([]);
  });

  it('never carry a colour of their own', () => {
    // Tokens live in the stylesheet. A hex value or an inline colour in a template
    // is how a second palette starts, so it fails here.
    const offenders: string[] = [];
    for (const { file, text } of views) {
      for (const match of text.matchAll(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{8}\b|\brgba?\(|\bhsla?\(/g)) {
        offenders.push(`${file}: ${match[0]}`);
      }
    }
    expect(offenders).toEqual([]);
  });

  it('never write a style attribute', () => {
    const offenders = views
      .filter(({ text }) => /<[^>]+\sstyle\s*=/.test(text))
      .map(({ file }) => file);
    expect(offenders).toEqual([]);
  });
});
