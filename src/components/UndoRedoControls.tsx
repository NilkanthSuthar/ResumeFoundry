'use client';

import { Undo, Redo } from 'lucide-react';

interface UndoRedoControlsProps {
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  historyLength: number;
  currentIndex: number;
}

export default function UndoRedoControls({
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  historyLength,
  currentIndex,
}: UndoRedoControlsProps) {
  return (
    <div className="flex items-center gap-2">
      <button
        onClick={onUndo}
        disabled={!canUndo}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all ${
          canUndo
            ? 'bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-500 hover:text-blue-600'
            : 'bg-gray-100 border-2 border-gray-200 text-gray-400 cursor-not-allowed'
        }`}
        title="Undo (Ctrl+Z)"
      >
        <Undo className="w-4 h-4" />
        <span className="text-sm">Undo</span>
      </button>

      <div className="text-xs text-gray-500 font-mono px-2">
        {currentIndex + 1} / {historyLength}
      </div>

      <button
        onClick={onRedo}
        disabled={!canRedo}
        className={`flex items-center gap-2 px-3 py-2 rounded-lg font-medium transition-all ${
          canRedo
            ? 'bg-white border-2 border-gray-300 text-gray-700 hover:border-blue-500 hover:text-blue-600'
            : 'bg-gray-100 border-2 border-gray-200 text-gray-400 cursor-not-allowed'
        }`}
        title="Redo (Ctrl+Y)"
      >
        <Redo className="w-4 h-4" />
        <span className="text-sm">Redo</span>
      </button>
    </div>
  );
}

