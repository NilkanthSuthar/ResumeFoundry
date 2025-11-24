'use client';

import { useState } from 'react';
import { CheckSquare, Square, Trash2, Copy, Download, Upload, X } from 'lucide-react';
import { ResumeData } from '@/types/resume';
import ConfirmDialog from './ConfirmDialog';

interface BulkOperationsPanelProps {
  data: ResumeData;
  onChange: (data: ResumeData) => void;
  onClose: () => void;
}

export default function BulkOperationsPanel({ data, onChange, onClose }: BulkOperationsPanelProps) {
  const [selectedItems, setSelectedItems] = useState<Set<string>>(new Set());
  const [operation, setOperation] = useState<'delete' | 'duplicate' | 'export' | 'reorder' | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Generate list of all items that can be bulk-operated
  const items = [
    ...data.work.map((w, i) => ({ id: `work-${i}`, type: 'work', index: i, label: `${w.position} at ${w.company}` })),
    ...data.education.map((e, i) => ({ id: `education-${i}`, type: 'education', index: i, label: `${e.studyType} at ${e.institution}` })),
    ...data.projects.map((p, i) => ({ id: `project-${i}`, type: 'project', index: i, label: p.name })),
    ...data.skills.map((s, i) => ({ id: `skill-${i}`, type: 'skill', index: i, label: s.name })),
  ];

  const toggleItem = (id: string) => {
    const newSelected = new Set(selectedItems);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedItems(newSelected);
  };

  const selectAll = () => {
    setSelectedItems(new Set(items.map(i => i.id)));
  };

  const deselectAll = () => {
    setSelectedItems(new Set());
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    const newData = { ...data };
    const itemsToDelete = Array.from(selectedItems);

    itemsToDelete.forEach(id => {
      const [type, indexStr] = id.split('-');
      const index = parseInt(indexStr);

      switch (type) {
        case 'work':
          newData.work = newData.work.filter((_, i) => i !== index);
          break;
        case 'education':
          newData.education = newData.education.filter((_, i) => i !== index);
          break;
        case 'project':
          newData.projects = newData.projects.filter((_, i) => i !== index);
          break;
        case 'skill':
          newData.skills = newData.skills.filter((_, i) => i !== index);
          break;
      }
    });

    onChange(newData);
    setSelectedItems(new Set());
    setShowDeleteConfirm(false);
  };

  const handleDuplicate = () => {
    const newData = { ...data };
    const itemsToDuplicate = Array.from(selectedItems);

    itemsToDuplicate.forEach(id => {
      const [type, indexStr] = id.split('-');
      const index = parseInt(indexStr);

      switch (type) {
        case 'work':
          const workCopy = { ...newData.work[index] };
          newData.work.splice(index + 1, 0, workCopy);
          break;
        case 'education':
          const eduCopy = { ...newData.education[index] };
          newData.education.splice(index + 1, 0, eduCopy);
          break;
        case 'project':
          const projCopy = { ...newData.projects[index] };
          newData.projects.splice(index + 1, 0, projCopy);
          break;
        case 'skill':
          const skillCopy = { ...newData.skills[index] };
          newData.skills.splice(index + 1, 0, skillCopy);
          break;
      }
    });

    onChange(newData);
    setSelectedItems(new Set());
  };

  const handleExport = () => {
    const itemsToExport = Array.from(selectedItems).map(id => {
      const [type, indexStr] = id.split('-');
      const index = parseInt(indexStr);

      switch (type) {
        case 'work':
          return { type, data: data.work[index] };
        case 'education':
          return { type, data: data.education[index] };
        case 'project':
          return { type, data: data.projects[index] };
        case 'skill':
          return { type, data: data.skills[index] };
      }
    });

    const blob = new Blob([JSON.stringify(itemsToExport, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `resume-items-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div>
            <h3 className="text-2xl font-bold text-gray-900">Bulk Operations</h3>
            <p className="text-sm text-gray-600 mt-1">
              {selectedItems.size} item(s) selected
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Actions Bar */}
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex gap-2 flex-wrap">
          <button
            onClick={selectAll}
            className="px-3 py-2 bg-white border-2 border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:border-blue-500 transition-all"
          >
            Select All
          </button>
          <button
            onClick={deselectAll}
            className="px-3 py-2 bg-white border-2 border-gray-300 text-gray-700 rounded-lg text-sm font-medium hover:border-blue-500 transition-all"
          >
            Deselect All
          </button>
          <div className="flex-1"></div>
          <button
            onClick={handleDuplicate}
            disabled={selectedItems.size === 0}
            className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-all ${
              selectedItems.size > 0
                ? 'bg-orange-100 text-orange-700 hover:bg-orange-200'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            <Copy className="w-4 h-4" />
            Duplicate
          </button>
          <button
            onClick={handleExport}
            disabled={selectedItems.size === 0}
            className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-all ${
              selectedItems.size > 0
                ? 'bg-blue-100 text-blue-700 hover:bg-blue-200'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            <Download className="w-4 h-4" />
            Export
          </button>
          <button
            onClick={handleDelete}
            disabled={selectedItems.size === 0}
            className={`px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-2 transition-all ${
              selectedItems.size > 0
                ? 'bg-red-100 text-red-700 hover:bg-red-200'
                : 'bg-gray-100 text-gray-400 cursor-not-allowed'
            }`}
          >
            <Trash2 className="w-4 h-4" />
            Delete
          </button>
        </div>

        {/* Items List */}
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-2">
            {items.map((item) => (
              <button
                key={item.id}
                onClick={() => toggleItem(item.id)}
                className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 transition-all ${
                  selectedItems.has(item.id)
                    ? 'border-blue-500 bg-blue-50'
                    : 'border-gray-200 hover:border-gray-300 bg-white'
                }`}
              >
                {selectedItems.has(item.id) ? (
                  <CheckSquare className="w-5 h-5 text-blue-600 flex-shrink-0" />
                ) : (
                  <Square className="w-5 h-5 text-gray-400 flex-shrink-0" />
                )}
                <div className="flex-1 text-left">
                  <div className="font-medium text-gray-900">{item.label}</div>
                  <div className="text-xs text-gray-500 capitalize">{item.type}</div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Delete Confirmation Dialog */}
        <ConfirmDialog
          isOpen={showDeleteConfirm}
          title="Delete Selected Items?"
          message={`Are you sure you want to delete ${selectedItems.size} item(s)? This action cannot be undone.`}
          confirmText="Delete"
          cancelText="Cancel"
          type="danger"
          onConfirm={confirmDelete}
          onCancel={() => setShowDeleteConfirm(false)}
        />
      </div>
    </div>
  );
}

