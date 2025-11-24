'use client';

import { useState, useRef, useEffect } from 'react';
import { 
  Zap, 
  Save, 
  FileDown, 
  History, 
  Copy, 
  Trash2, 
  Eye, 
  EyeOff,
  Download,
  Upload,
  GitBranch,
  FileText,
  Settings,
  CheckSquare
} from 'lucide-react';

interface QuickActionsMenuProps {
  onSaveCommit: () => void;
  onExportPDF: () => void;
  onViewHistory: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onTogglePreview?: () => void;
  onExportJSON?: () => void;
  onImportTemplate?: () => void;
  onBulkOperations?: () => void;
  showPreview?: boolean;
  resumeId?: string;
}

export default function QuickActionsMenu({
  onSaveCommit,
  onExportPDF,
  onViewHistory,
  onDuplicate,
  onDelete,
  onTogglePreview,
  onExportJSON,
  onImportTemplate,
  onBulkOperations,
  showPreview = true,
  resumeId,
}: QuickActionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const actions = [
    {
      icon: Save,
      label: 'Save & Commit',
      shortcut: 'Ctrl+S',
      onClick: onSaveCommit,
      color: 'text-blue-600',
      bgHover: 'hover:bg-blue-50',
    },
    {
      icon: FileDown,
      label: 'Export PDF',
      shortcut: 'Ctrl+P',
      onClick: onExportPDF,
      color: 'text-green-600',
      bgHover: 'hover:bg-green-50',
    },
    {
      icon: History,
      label: 'View History',
      shortcut: 'Ctrl+H',
      onClick: onViewHistory,
      color: 'text-purple-600',
      bgHover: 'hover:bg-purple-50',
    },
    ...(onTogglePreview ? [{
      icon: showPreview ? EyeOff : Eye,
      label: showPreview ? 'Hide Preview' : 'Show Preview',
      shortcut: 'Ctrl+B',
      onClick: onTogglePreview,
      color: 'text-gray-600',
      bgHover: 'hover:bg-gray-50',
    }] : []),
    ...(onDuplicate ? [{
      icon: Copy,
      label: 'Duplicate Resume',
      shortcut: '',
      onClick: onDuplicate,
      color: 'text-orange-600',
      bgHover: 'hover:bg-orange-50',
    }] : []),
    {
      icon: Download,
      label: 'Export JSON',
      shortcut: '',
      onClick: async () => {
        if (resumeId) {
          try {
            const res = await fetch('/api/export/json', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ resumeId }),
            });
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `resume-${resumeId}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
          } catch (error) {
            console.error('Failed to export JSON:', error);
          }
        }
        setIsOpen(false);
      },
      color: 'text-indigo-600',
      bgHover: 'hover:bg-indigo-50',
    },
    ...(onImportTemplate ? [{
      icon: Upload,
      label: 'Import Template',
      shortcut: '',
      onClick: onImportTemplate,
      color: 'text-teal-600',
      bgHover: 'hover:bg-teal-50',
    }] : []),
    ...(onBulkOperations ? [{
      icon: CheckSquare,
      label: 'Bulk Operations',
      shortcut: '',
      onClick: onBulkOperations,
      color: 'text-purple-600',
      bgHover: 'hover:bg-purple-50',
    }] : []),
    ...(onDelete ? [{
      icon: Trash2,
      label: 'Delete Resume',
      shortcut: '',
      onClick: onDelete,
      color: 'text-red-600',
      bgHover: 'hover:bg-red-50',
      divider: true,
    }] : []),
  ];

  const handleAction = (action: typeof actions[0]) => {
    action.onClick();
    setIsOpen(false);
  };

  return (
    <div className="relative" ref={menuRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg font-medium shadow-md hover:shadow-lg transition-all duration-200"
        title="Quick Actions (Ctrl+K)"
      >
        <Zap className="w-4 h-4" />
        <span>Quick Actions</span>
      </button>

      {isOpen && (
        <div className="absolute top-full right-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border-2 border-gray-200 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="p-2">
            <div className="px-3 py-2 text-xs font-semibold text-gray-500 uppercase tracking-wide">
              Quick Actions
            </div>
            {actions.map((action, index) => (
              <div key={index}>
                {action.divider && <div className="my-2 border-t border-gray-200"></div>}
                <button
                  onClick={() => handleAction(action)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg transition-all ${action.bgHover} group`}
                >
                  <div className="flex items-center gap-3">
                    <action.icon className={`w-5 h-5 ${action.color}`} />
                    <span className="text-sm font-medium text-gray-900">{action.label}</span>
                  </div>
                  {action.shortcut && (
                    <span className="text-xs text-gray-500 font-mono bg-gray-100 px-2 py-1 rounded">
                      {action.shortcut}
                    </span>
                  )}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

