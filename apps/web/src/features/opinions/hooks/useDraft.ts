import { useLayoutEffect, useRef, useState, type SyntheticEvent } from 'react';
import { OPINION_MAX_LENGTH } from '@bookquest/shared';

/** The last visible symbol: an emoji can be several code points. */
function lastSymbol(text: string): string {
  const symbols =
    typeof Intl.Segmenter === 'function'
      ? Array.from(new Intl.Segmenter().segment(text), ({ segment }) => segment)
      : Array.from(text);
  return symbols.at(-1) ?? '';
}

/** The message being written, editable from the field and from the emoji panel. */
export function useDraft() {
  const [body, setBody] = useState('');
  const input = useRef<HTMLTextAreaElement>(null);
  // Remembered here: moving the real one while the panel is open makes iOS bring the keyboard back.
  const caret = useRef(0);

  // Grows with the text; CSS caps it. (`field-sizing` isn't in older webviews.)
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    field.style.height = 'auto';
    field.style.height = `${field.scrollHeight}px`;
    if (document.activeElement === field && field.selectionStart !== caret.current) {
      field.setSelectionRange(caret.current, caret.current);
    }
  }, [body]);

  const replace = (next: string, nextCaret = next.length) => {
    caret.current = nextCaret;
    setBody(next);
  };

  const insert = (text: string) => {
    const at = caret.current;
    if (body.length + text.length > OPINION_MAX_LENGTH) return;
    replace(body.slice(0, at) + text + body.slice(at), at + text.length);
  };

  const backspace = () => {
    const at = caret.current;
    const start = at - lastSymbol(body.slice(0, at)).length;
    replace(body.slice(0, start) + body.slice(at), start);
  };

  const trackCaret = (event: SyntheticEvent<HTMLTextAreaElement>) => {
    caret.current = event.currentTarget.selectionEnd;
  };

  return { body, setBody, input, replace, insert, backspace, trackCaret };
}
