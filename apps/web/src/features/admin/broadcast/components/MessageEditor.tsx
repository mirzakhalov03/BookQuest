import { useEffect, useId, type ReactNode } from 'react';
import { EditorContent, useEditor, useEditorState, type Editor } from '@tiptap/react';
import Document from '@tiptap/extension-document';
import Paragraph from '@tiptap/extension-paragraph';
import Text from '@tiptap/extension-text';
import Bold from '@tiptap/extension-bold';
import Italic from '@tiptap/extension-italic';
import HardBreak from '@tiptap/extension-hard-break';
import { Placeholder, UndoRedo } from '@tiptap/extensions';
import { Bold as BoldIcon, Italic as ItalicIcon, type LucideIcon } from 'lucide-react';
import type { FormatType, FormattedText } from '@bookquest/shared';
import { fieldLineClass, fieldSurfaceClass, type FieldStatus } from '@/components/ui/Field';
import { useT } from '@/i18n';
import { fromDoc, sameFormatted, toDoc } from './editorDoc';

// One button per format; a new format gets its button here. Shortcuts (⌘B, ⌘I) come with the extensions.
const TOOLS: Array<{ type: FormatType; icon: LucideIcon; toggle: (editor: Editor) => void }> = [
  { type: 'bold', icon: BoldIcon, toggle: (editor) => editor.chain().focus().toggleBold().run() },
  { type: 'italic', icon: ItalicIcon, toggle: (editor) => editor.chain().focus().toggleItalic().run() }
];

function attributesFor(labelId: string, msgId: string, status?: FieldStatus): Record<string, string> {
  return {
    role: 'textbox',
    'aria-multiline': 'true',
    'aria-labelledby': labelId,
    'aria-describedby': msgId,
    ...(status === 'bad' ? { 'aria-invalid': 'true' } : {}),
    class: `message-editor min-h-[8.5rem] w-full px-3 py-2.5 text-base text-paper transition-[border-color,box-shadow] duration-[180ms] focus:outline-none ${fieldSurfaceClass} ${fieldLineClass(status)}`
  };
}

interface MessageEditorProps {
  label: string;
  placeholder: string;
  value: FormattedText;
  onChange: (value: FormattedText) => void;
  /** Right side of the label row — the character counter. */
  head?: ReactNode;
  status?: FieldStatus;
  message?: string;
}

/** The broadcast's text field: TextArea's look, with Telegram's bold and italic. */
export function MessageEditor({ label, placeholder, value, onChange, head, status, message }: MessageEditorProps) {
  const labelId = useId();
  const msgId = useId();
  const t = useT().admin.broadcast;

  const editor = useEditor({
    // Only what Telegram can show: pasted headings, links or colours fall away instead of sneaking in.
    extensions: [Document, Paragraph, Text, Bold, Italic, HardBreak, UndoRedo, Placeholder.configure({ placeholder })],
    content: toDoc(value),
    onUpdate: ({ editor }) => onChange(fromDoc(editor.state.doc)),
    editorProps: { attributes: attributesFor(labelId, msgId, status) }
  });

  // editorProps are read once at creation; status changes after that land here.
  useEffect(() => {
    editor?.setOptions({ editorProps: { attributes: attributesFor(labelId, msgId, status) } });
  }, [editor, labelId, msgId, status]);

  // Outside changes (a suggestion chip, clearing after send) replace the content; the editor's own echoes don't.
  useEffect(() => {
    if (editor && !sameFormatted(fromDoc(editor.state.doc), value)) {
      editor.commands.setContent(toDoc(value), { emitUpdate: false });
    }
  }, [editor, value]);

  const active = useEditorState({
    editor,
    selector: ({ editor: current }) =>
      Object.fromEntries(TOOLS.map(({ type }) => [type, current?.isActive(type) ?? false])) as Record<FormatType, boolean>
  });

  return (
    <div className="grid gap-[0.4rem]">
      <div className="flex items-baseline justify-between gap-4">
        <span id={labelId} className="type-label">
          {label}
        </span>
        {head}
      </div>

      <div role="toolbar" aria-label={t.formatting} className="flex gap-1">
        {TOOLS.map(({ type, icon: Icon, toggle }) => (
          <button
            key={type}
            type="button"
            aria-label={t.format[type]}
            title={t.format[type]}
            aria-pressed={active?.[type] ?? false}
            disabled={!editor}
            // Keeps the selection: without this the tap moves focus off the text first.
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => editor && toggle(editor)}
            className={`grid h-9 w-9 place-items-center rounded-box border transition-colors ${
              active?.[type]
                ? 'border-[color:var(--color-ember)] bg-ember/10 text-paper'
                : 'border-[color:var(--rule)] text-paper-dim hover:text-paper'
            }`}
          >
            <Icon aria-hidden className="h-4 w-4" />
          </button>
        ))}
      </div>

      <EditorContent editor={editor} />

      <p
        id={msgId}
        role="status"
        className={`m-0 min-h-[1.15rem] text-sm leading-[1.35] ${status === 'bad' ? 'text-error' : 'text-taupe'}`}
      >
        {message}
      </p>
    </div>
  );
}
