'use client';

import { useState, useRef, useEffect } from 'react';
import { Bold, Italic, List, Link as LinkIcon } from 'lucide-react';

interface RichTextEditorProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  maxLength?: number;
}

export default function RichTextEditor({ value, onChange, placeholder, maxLength }: RichTextEditorProps) {
  const [isFocused, setIsFocused] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const insertFormatting = (prefix: string, suffix: string = prefix) => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end);
    const beforeText = value.substring(0, start);
    const afterText = value.substring(end);

    const newText = `${beforeText}${prefix}${selectedText}${suffix}${afterText}`;
    onChange(newText);

    // Restore cursor position
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + prefix.length, end + prefix.length);
    }, 0);
  };

  const handleBold = () => insertFormatting('**');
  const handleItalic = () => insertFormatting('*');
  const handleBullet = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const beforeText = value.substring(0, start);
    const afterText = value.substring(start);

    // Check if we're at the start of a line
    const lastNewline = beforeText.lastIndexOf('\n');
    const isStartOfLine = lastNewline === beforeText.length - 1 || beforeText.length === 0;

    if (isStartOfLine) {
      onChange(`${beforeText}• ${afterText}`);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + 2, start + 2);
      }, 0);
    } else {
      onChange(`${beforeText}\n• ${afterText}`);
      setTimeout(() => {
        textarea.focus();
        textarea.setSelectionRange(start + 3, start + 3);
      }, 0);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Auto-continue bullets on Enter
    if (e.key === 'Enter') {
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const beforeCursor = value.substring(0, start);
      const currentLineStart = beforeCursor.lastIndexOf('\n') + 1;
      const currentLine = beforeCursor.substring(currentLineStart);

      // Check if current line starts with a bullet
      if (currentLine.trim().startsWith('•')) {
        // If line is just a bullet, remove it
        if (currentLine.trim() === '•') {
          e.preventDefault();
          const newValue = value.substring(0, currentLineStart) + value.substring(start);
          onChange(newValue);
          setTimeout(() => {
            textarea.setSelectionRange(currentLineStart, currentLineStart);
          }, 0);
        } else {
          // Continue with a new bullet
          e.preventDefault();
          const afterCursor = value.substring(start);
          const newValue = `${beforeCursor}\n• ${afterCursor}`;
          onChange(newValue);
          setTimeout(() => {
            textarea.setSelectionRange(start + 3, start + 3);
          }, 0);
        }
      }
    }

    // Bold shortcut
    if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
      e.preventDefault();
      handleBold();
    }

    // Italic shortcut
    if ((e.ctrlKey || e.metaKey) && e.key === 'i') {
      e.preventDefault();
      handleItalic();
    }
  };

  return (
    <div className={`border-2 rounded-lg transition-all ${isFocused ? 'border-blue-500 ring-2 ring-blue-500/20' : 'border-gray-300'}`}>
      {/* Toolbar */}
      <div className="flex gap-1 p-2 border-b border-gray-200 bg-gray-50 rounded-t-lg">
        <button
          type="button"
          onClick={handleBold}
          className="p-2 rounded hover:bg-gray-200 transition-colors"
          title="Bold (Ctrl+B)"
        >
          <Bold className="w-4 h-4 text-gray-700" />
        </button>
        <button
          type="button"
          onClick={handleItalic}
          className="p-2 rounded hover:bg-gray-200 transition-colors"
          title="Italic (Ctrl+I)"
        >
          <Italic className="w-4 h-4 text-gray-700" />
        </button>
        <button
          type="button"
          onClick={handleBullet}
          className="p-2 rounded hover:bg-gray-200 transition-colors"
          title="Bullet Point"
        >
          <List className="w-4 h-4 text-gray-700" />
        </button>
        <div className="flex-1"></div>
        {maxLength && (
          <div className="text-xs text-gray-500 self-center">
            {value.length} / {maxLength}
          </div>
        )}
      </div>

      {/* Textarea */}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        maxLength={maxLength}
        className="w-full p-3 rounded-b-lg resize-none focus:outline-none font-sans text-gray-900 bg-white"
        rows={4}
      />

      {/* Formatting Guide */}
      <div className="px-3 py-2 bg-gray-50 border-t border-gray-200 rounded-b-lg text-xs text-gray-500">
        <strong>Formatting:</strong> **bold**, *italic*, • bullets (auto-continue on Enter)
      </div>
    </div>
  );
}

