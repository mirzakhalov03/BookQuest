import { z } from 'zod';

/**
 * Inline styles a message can carry. Names match Telegram's MessageEntity types,
 * so entities go to the Bot API as-is. Adding one (spoiler, blockquote…) starts here.
 */
export const FORMAT_TYPES = ['bold', 'italic'] as const;
export type FormatType = (typeof FORMAT_TYPES)[number];

/** Telegram's limit on entities per message. */
export const FORMAT_MAX_ENTITIES = 100;

/** A styled range. Offsets and lengths are UTF-16 code units — JS string indices, which is also what Telegram counts. */
export const formatEntitySchema = z.strictObject({
  type: z.enum(FORMAT_TYPES),
  offset: z.number().int().nonnegative(),
  length: z.number().int().positive()
});

export type FormatEntity = z.infer<typeof formatEntitySchema>;

export interface FormattedText {
  text: string;
  entities: FormatEntity[];
}

/**
 * Trims the text and keeps every range pointing at the same characters: shifted,
 * clipped to the text, empty ones dropped, overlapping or touching ones of a type merged.
 * The one place both the composer and the API make entities safe to send.
 */
export function normalizeFormatted(text: string, entities: readonly FormatEntity[]): FormattedText {
  const lead = text.length - text.trimStart().length;
  const trimmed = text.trim();

  const clipped = entities
    .map((entity) => {
      const start = Math.max(0, entity.offset - lead);
      const end = Math.min(trimmed.length, entity.offset + entity.length - lead);
      return { type: entity.type, offset: start, length: end - start };
    })
    .filter((entity) => entity.length > 0)
    .sort((a, b) => a.type.localeCompare(b.type) || a.offset - b.offset);

  const merged: FormatEntity[] = [];
  for (const entity of clipped) {
    const last = merged.at(-1);
    if (last && last.type === entity.type && entity.offset <= last.offset + last.length) {
      last.length = Math.max(last.length, entity.offset + entity.length - last.offset);
    } else {
      merged.push({ ...entity });
    }
  }

  return { text: trimmed, entities: merged.sort((a, b) => a.offset - b.offset) };
}

/** A run of text with one set of styles — what the editor and every renderer walk. */
export interface FormattedSegment {
  text: string;
  types: FormatType[];
}

/** Cuts `text` at every entity boundary; consecutive segments differ in style. */
export function segmentsOf(text: string, entities: readonly FormatEntity[]): FormattedSegment[] {
  // Clamped: a caller may pass ranges re-based onto a slice, partly outside it.
  const clamp = (n: number) => Math.min(Math.max(n, 0), text.length);
  const cuts = new Set([0, text.length]);
  for (const { offset, length } of entities) {
    cuts.add(clamp(offset));
    cuts.add(clamp(offset + length));
  }
  const points = [...cuts].sort((a, b) => a - b);

  return points.slice(0, -1).flatMap((start, index) => {
    const end = points[index + 1]!;
    if (end <= start) return [];
    // In FORMAT_TYPES order, so nesting is the same wherever a segment is rendered.
    const types = FORMAT_TYPES.filter((type) =>
      entities.some((entity) => entity.type === type && entity.offset <= start && entity.offset + entity.length >= end)
    );
    return [{ text: text.slice(start, end), types }];
  });
}
