'use client';

import { Control, Controller, useFieldArray, FieldValues, ArrayPath, Path } from 'react-hook-form';
import { Plus, Trash2 } from 'lucide-react';
import RichTextEditor from './RichTextEditor';
import SectionStats from './SectionStats';

interface StringListEditorProps<T extends FieldValues> {
  control: Control<T>;
  /** Dotted path to a string[] — e.g. `work.0.highlights`. */
  name: Path<T>;
  label: string;
  addLabel: string;
  placeholder?: string;
  /** Rich text with a character counter, versus a plain single-line input. */
  variant?: 'rich' | 'plain';
  maxLength?: number;
  emptyHint?: string;
}

/**
 * Add/remove editor for an array of strings.
 *
 * The form previously registered fixed indices — exactly three highlights, four
 * skill keywords, two courses — so a fourth bullet point could be stored but
 * never seen or edited. Anything beyond the last hardcoded slot was invisible.
 */
export default function StringListEditor<T extends FieldValues>({
  control,
  name,
  label,
  addLabel,
  placeholder,
  variant = 'plain',
  maxLength,
  emptyHint,
}: StringListEditorProps<T>) {
  // react-hook-form's ArrayPath only admits arrays of objects, so a string[]
  // path is not expressible in its types even though useFieldArray handles one
  // correctly at runtime. The cast is confined to this line.
  const { fields, append, remove } = useFieldArray({
    control,
    name: name as unknown as ArrayPath<T>,
  });

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-xs font-medium text-gray-600">{label}</label>
        <button
          type="button"
          onClick={() => append('' as never)}
          className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 font-medium px-2 py-1 rounded hover:bg-blue-50 transition-colors"
        >
          <Plus size={14} /> {addLabel}
        </button>
      </div>

      {fields.length === 0 && emptyHint && (
        <p className="text-xs text-gray-400 italic py-1">{emptyHint}</p>
      )}

      {fields.map((field, index) => (
        <div key={field.id} className="flex gap-2 items-start">
          <div className="flex-1 min-w-0">
            <Controller
              name={`${name}.${index}` as Path<T>}
              control={control}
              render={({ field: item }) =>
                variant === 'rich' ? (
                  <>
                    <RichTextEditor
                      value={(item.value as string) || ''}
                      onChange={item.onChange}
                      placeholder={placeholder}
                      maxLength={maxLength}
                    />
                    <SectionStats text={(item.value as string) || ''} />
                  </>
                ) : (
                  <input
                    {...item}
                    value={(item.value as string) || ''}
                    placeholder={placeholder}
                    className="w-full p-2 border rounded bg-white text-gray-900"
                  />
                )
              }
            />
          </div>
          <button
            type="button"
            onClick={() => remove(index)}
            aria-label={`Remove ${label} ${index + 1}`}
            className="text-gray-400 hover:text-red-500 p-1.5 rounded-lg hover:bg-red-50 transition-colors mt-1"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ))}
    </div>
  );
}
