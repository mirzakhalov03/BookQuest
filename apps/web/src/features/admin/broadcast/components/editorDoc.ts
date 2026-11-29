import type { JSONContent } from '@tiptap/react';
import type { Node as ProseMirrorNode } from '@tiptap/pm/model';
import { FORMAT_TYPES, segmentsOf, type FormatEntity, type FormatType, type FormattedText } from '@bookquest/shared';

// Tiptap's mark names are the Telegram entity types, so marks and entities map one to one.
const isFormatType = (name: string): name is FormatType => (FORMAT_TYPES as readonly string[]).includes(name);

/**
 * Editor document → plain text + entities, one paragraph per line. Not trimmed:
 * trimming mid-typing would eat the space you just typed. The page normalises on send.
 */
export function fromDoc(doc: ProseMirrorNode): FormattedText {
  let text = '';
  const entities: FormatEntity[] = [];

  doc.forEach((paragraph, _offset, index) => {
    if (index > 0) text += '\n';
    paragraph.forEach((node) => {
      if (node.type.name === 'hardBreak') {
        text += '\n';
        return;
      }
      if (!node.isText || !node.text) return;
      for (const mark of node.marks) {
        if (!isFormatType(mark.type.name)) continue;
        // Extends the previous range when a style runs across text nodes (one node per style change).
        const last = entities.findLast((entity) => entity.type === mark.type.name);
        if (last && last.offset + last.length === text.length) last.length += node.text.length;
        else entities.push({ type: mark.type.name, offset: text.length, length: node.text.length });
      }
      text += node.text;
    });
  });

  return { text, entities };
}

/** The reverse: a line per paragraph, each styled run a text node with its marks. */
export function toDoc({ text, entities }: FormattedText): JSONContent {
  let lineStart = 0;
  return {
    type: 'doc',
    content: text.split('\n').map((line) => {
      const start = lineStart;
      lineStart += line.length + 1;
      // Entities re-based onto this line; segmentsOf clips them to its bounds.
      const local = entities.map((entity) => ({ ...entity, offset: entity.offset - start }));
      const content = segmentsOf(line, local).map((segment) => ({
        type: 'text',
        text: segment.text,
        ...(segment.types.length > 0 ? { marks: segment.types.map((type) => ({ type })) } : {})
      }));
      return { type: 'paragraph', ...(content.length > 0 ? { content } : {}) };
    })
  };
}

export const sameFormatted = (a: FormattedText, b: FormattedText): boolean =>
  a.text === b.text && JSON.stringify(a.entities) === JSON.stringify(b.entities);
