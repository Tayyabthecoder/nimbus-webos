import { useEffect } from 'react';
import TextAlign from '@tiptap/extension-text-align';
import Underline from '@tiptap/extension-underline';
import { EditorContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Code,
  Heading1,
  Heading2,
  Italic,
  List,
  ListOrdered,
  Printer,
  Quote,
  Redo2,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from 'lucide-react';

export function DocsEditor({ initialContent, onChangeJson }) {
  const editor = useEditor({
    extensions: [
      StarterKit,
      Underline,
      TextAlign.configure({ types: ['heading', 'paragraph'] }),
    ],
    content: initialContent || '<p></p>',
    onUpdate: ({ editor: ed }) => {
      onChangeJson(ed.getJSON());
    },
  });

  useEffect(() => {
    if (editor && initialContent) {
      const currentStr = JSON.stringify(editor.getJSON());
      const nextStr = JSON.stringify(initialContent);
      if (currentStr !== nextStr) {
        editor.commands.setContent(initialContent, false);
      }
    }
  }, [editor, initialContent]);

  if (!editor) return null;

  const handlePrintExport = () => {
    const html = editor.getHTML();
    const win = window.open('', '_blank', 'width=850,height=700');
    if (!win) return;
    win.document.write(`
      <!doctype html>
      <html>
        <head>
          <title>WebOS Document Export</title>
          <style>
            body { font-family: Inter, system-ui, sans-serif; max-width: 720px; margin: 40px auto; padding: 0 24px; color: #0f172a; line-height: 1.6; }
            h1 { font-size: 1.8rem; }
            h2 { font-size: 1.35rem; }
            blockquote { border-left: 3px solid #38bdf8; padding-left: 12px; color: #475569; }
            pre { background: #f1f5f9; padding: 12px; border-radius: 8px; font-family: monospace; }
          </style>
        </head>
        <body>${html}</body>
      </html>
    `);
    win.document.close();
    win.focus();
    win.print();
  };

  const ToolbarBtn = ({ active, onClick, title, children }) => (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`p-1.5 rounded-lg transition ${
        active
          ? 'bg-[var(--accent)]/20 text-[var(--accent)]'
          : 'text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)]'
      }`}
    >
      {children}
    </button>
  );

  return (
    <div className="flex-1 min-h-0 flex flex-col">
      {/* Formatting Ribbon */}
      <div className="px-3 py-1.5 border-b border-[var(--border-subtle)] bg-black/10 flex flex-wrap items-center gap-0.5">
        <ToolbarBtn
          onClick={() => editor.chain().focus().undo().run()}
          title="Undo"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          onClick={() => editor.chain().focus().redo().run()}
          title="Redo"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="w-px h-4 bg-[var(--border-subtle)] mx-1" />

        <ToolbarBtn
          active={editor.isActive('heading', { level: 1 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
          title="Heading 1"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('heading', { level: 2 })}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
          title="Heading 2"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="w-px h-4 bg-[var(--border-subtle)] mx-1" />

        <ToolbarBtn
          active={editor.isActive('bold')}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Bold"
        >
          <Bold className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('italic')}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Italic"
        >
          <Italic className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('underline')}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Underline"
        >
          <UnderlineIcon className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('strike')}
          onClick={() => editor.chain().focus().toggleStrike().run()}
          title="Strikethrough"
        >
          <Strikethrough className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="w-px h-4 bg-[var(--border-subtle)] mx-1" />

        <ToolbarBtn
          active={editor.isActive('bulletList')}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Bullet List"
        >
          <List className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('orderedList')}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Numbered List"
        >
          <ListOrdered className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('blockquote')}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
          title="Blockquote"
        >
          <Quote className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive('codeBlock')}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
          title="Code Block"
        >
          <Code className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <span className="w-px h-4 bg-[var(--border-subtle)] mx-1" />

        <ToolbarBtn
          active={editor.isActive({ textAlign: 'left' })}
          onClick={() => editor.chain().focus().setTextAlign('left').run()}
          title="Align Left"
        >
          <AlignLeft className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive({ textAlign: 'center' })}
          onClick={() => editor.chain().focus().setTextAlign('center').run()}
          title="Align Center"
        >
          <AlignCenter className="w-3.5 h-3.5" />
        </ToolbarBtn>
        <ToolbarBtn
          active={editor.isActive({ textAlign: 'right' })}
          onClick={() => editor.chain().focus().setTextAlign('right').run()}
          title="Align Right"
        >
          <AlignRight className="w-3.5 h-3.5" />
        </ToolbarBtn>

        <div className="ml-auto">
          <button
            type="button"
            onClick={handlePrintExport}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg hover:bg-[var(--surface-hover)] text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition"
            title="Print or Save as PDF"
          >
            <Printer className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Document Page Canvas */}
      <div className="flex-1 overflow-y-auto p-5 bg-black/15">
        <div className="max-w-3xl mx-auto min-h-full rounded-2xl border border-[var(--border-subtle)] bg-black/20 p-8 shadow-inner">
          <EditorContent editor={editor} className="webos-tiptap select-text" />
        </div>
      </div>
    </div>
  );
}
