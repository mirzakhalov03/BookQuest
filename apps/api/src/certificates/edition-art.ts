import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as fontkit from 'fontkit';
import type { CertificateData, CertificatePlacing } from '@bookquest/shared';

/*
 * Finished artwork that ships with the API: everything is printed on it except the name.
 * Keyed by year because the year, book and place are part of the picture.
 * Coordinates are the artwork's own pixels. Bump TEMPLATE_VERSION in render.ts on change.
 */
export const ART_WIDTH = 2246;
export const ART_HEIGHT = 1588;

export type DesignSlot = 'participant' | `place-${CertificatePlacing}`;

interface NameLine {
  /** Left edge for `start`, centre for `middle`. */
  x: number;
  baseline: number;
  align: 'start' | 'middle';
  /** About as wide as the word SERTIFIKAT; longer names shrink to fit. */
  maxWidth: number;
  /** Capitals about as tall as SERTIFIKAT's, so short names don't balloon. */
  maxSize: number;
  color: string;
}

const EDITIONS: Record<number, { winner: NameLine; participant: NameLine }> = {
  2026: {
    winner: { x: 262, baseline: 748, align: 'start', maxWidth: 1084, maxSize: 205, color: '#463000' },
    participant: { x: 1123, baseline: 808, align: 'middle', maxWidth: 1120, maxSize: 215, color: '#463000' }
  }
};

export const hasEditionArt = (year: number): boolean => year in EDITIONS;

export const designSlot = (placing: CertificatePlacing | null): DesignSlot =>
  placing ? `place-${placing}` : 'participant';

const files = new Map<string, Buffer>();

/** The blank JPEG. `../../assets` is the same folder from both `src/` and `dist/`. */
export function readEditionArt(year: number, slot: DesignSlot): Buffer {
  const key = `${year}/${slot}`;
  let file = files.get(key);
  if (!file) {
    file = readFileSync(new URL(`../../assets/certificates/${key}.jpg`, import.meta.url));
    files.set(key, file);
  }
  return file;
}

const require = createRequire(import.meta.url);

// One script face, split by alphabet the way fontsource ships it. First file with the letter wins.
const SCRIPT = ['latin', 'latin-ext', 'cyrillic', 'cyrillic-ext'].map((subset) => {
  const file = require.resolve(`@fontsource/great-vibes/files/great-vibes-${subset}-400-normal.woff`);
  return fontkit.create(readFileSync(file)) as fontkit.Font;
});

const fontFor = (char: string) => SCRIPT.find((font) => font.hasGlyphForCodePoint(char.codePointAt(0)!)) ?? SCRIPT[0]!;

/** People type any apostrophe; print the Uzbek ones: oʻ and gʻ turn one way, the tutuq belgisi the other. */
export const printedName = (name: string): string =>
  name.replace(/([og])['’‘ʻʼ`]/gi, '$1‘').replace(/['ʻʼ`]/g, '’');

/** Neighbouring letters from the same file stay together, so joins and kerning survive. */
function fontRuns(name: string): { font: fontkit.Font; text: string }[] {
  const runs: { font: fontkit.Font; text: string }[] = [];
  for (const char of name) {
    const last = runs.at(-1);
    const font = char === ' ' && last ? last.font : fontFor(char);
    if (last?.font === font) last.text += char;
    else runs.push({ font, text: char });
  }
  return runs;
}

/** The name as outlines at 1px per em, y pointing up, with the edges of its ink. */
function outline(name: string) {
  const glyphs: string[] = [];
  let pen = 0;
  let left = Infinity;
  let right = -Infinity;

  for (const { font, text } of fontRuns(name)) {
    const em = 1 / font.unitsPerEm;
    const { glyphs: shaped, positions } = font.layout(text);
    shaped.forEach((glyph, index) => {
      const at = positions[index]!;
      const x = pen + at.xOffset * em;
      const box = glyph.bbox;
      // A space has no ink (its box is infinite).
      if (Number.isFinite(box.minX)) {
        left = Math.min(left, x + box.minX * em);
        right = Math.max(right, x + box.maxX * em);
        glyphs.push(`<path transform="translate(${x} ${at.yOffset * em}) scale(${em})" d="${glyph.path.toSVG()}"/>`);
      }
      pen += at.xAdvance * em;
    });
  }
  return { glyphs: glyphs.join(''), left, width: right - left };
}

/** The artwork with the name written on its line, as outlines: no font is needed to rasterise it. */
export function editionArtSvg({ fullName, placing, questYear }: CertificateData): string {
  const line = EDITIONS[questYear]![placing ? 'winner' : 'participant'];
  // Fitted to the ink, not the advance: script capitals swing well outside their box.
  const ink = outline(printedName(fullName));
  const size = Math.min(line.maxSize, line.maxWidth / ink.width);
  const start = line.align === 'middle' ? line.x - (ink.width * size) / 2 : line.x;

  const art = readEditionArt(questYear, designSlot(placing)).toString('base64');
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${ART_WIDTH}" height="${ART_HEIGHT}">` +
    `<image width="${ART_WIDTH}" height="${ART_HEIGHT}" href="data:image/jpeg;base64,${art}"/>` +
    `<g fill="${line.color}" transform="translate(${start - ink.left * size} ${line.baseline}) scale(${size} ${-size})">` +
    `${ink.glyphs}</g></svg>`
  );
}
