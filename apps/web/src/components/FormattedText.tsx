import type { ReactNode } from 'react';
import { segmentsOf, type FormatEntity, type FormatType } from '@bookquest/shared';

// `satisfies Record` makes a new format type a compile error until it has a look here.
const WRAP = {
  bold: (children: ReactNode) => <strong className="font-semibold">{children}</strong>,
  italic: (children: ReactNode) => <em>{children}</em>
} satisfies Record<FormatType, (children: ReactNode) => ReactNode>;

interface FormattedTextProps {
  text: string;
  entities: readonly FormatEntity[];
  className?: string;
}

/** A message with its Telegram-style formatting. Built from React nodes, never HTML, so text can't inject markup. */
export function FormattedText({ text, entities, className = '' }: FormattedTextProps) {
  return (
    <p className={`m-0 whitespace-pre-wrap break-words ${className}`}>
      {segmentsOf(text, entities).map((segment, index) => (
        <span key={index}>{segment.types.reduce<ReactNode>((node, type) => WRAP[type](node), segment.text)}</span>
      ))}
    </p>
  );
}
