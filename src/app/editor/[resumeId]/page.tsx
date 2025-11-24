'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import ResumeForm from '@/components/ResumeForm';
import ResumePreview from '@/components/ResumePreview';
import VersionHistory from '@/components/VersionHistory';
import PageOverflowIndicator from '@/components/PageOverflowIndicator';
import AutoSaveIndicator from '@/components/AutoSaveIndicator';
import KeyboardShortcutsHelp from '@/components/KeyboardShortcutsHelp';
import UndoRedoControls from '@/components/UndoRedoControls';
import QuickActionsMenu from '@/components/QuickActionsMenu';
import BulkOperationsPanel from '@/components/BulkOperationsPanel';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { ResumeData } from '@/types/resume';

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const resumeId = params.resumeId as string;
  const resumePreviewRef = useRef<HTMLDivElement>(null);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  
  const [initialData, setInitialData] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [resumeName, setResumeName] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error' | 'idle'>('idle');
  const [lastSaved, setLastSaved] = useState<Date | undefined>(undefined);
  const [showPreview, setShowPreview] = useState(true);
  const [showBulkOperations, setShowBulkOperations] = useState(false);

  // Initialize undo/redo with empty data
  const {
    state: data,
    setState: setData,
    undo,
    redo,
    canUndo,
    canRedo,
    reset: resetHistory,
    historyLength,
    currentIndex,
  } = useUndoRedo<ResumeData | null>(null, {
    maxHistory: 50,
    onStateChange: (newData) => {
      if (newData) {
        handleAutoSave(newData);
      }
    },
  });

  useEffect(() => {
    // Load resume data
    fetch(`/api/resumes/${resumeId}`)
      .then((res) => res.json())
      .then((responseData) => {
        setInitialData(responseData.resume);
        resetHistory(responseData.resume);
        setResumeName(responseData.name);
        setLoading(false);
      })
      .catch(() => {
        alert('Failed to load resume');
        router.push('/');
      });
    
    // Keyboard shortcuts
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ctrl+Z or Cmd+Z: Undo
      if ((e.ctrlKey || e.metaKey) && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        undo();
      }
      // Ctrl+Y or Cmd+Shift+Z: Redo
      if (((e.ctrlKey || e.metaKey) && e.key === 'y') || 
          ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'z')) {
        e.preventDefault();
        redo();
      }
      // Ctrl+S or Cmd+S: Save & Commit
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        handleCommit();
      }
      // Ctrl+P or Cmd+P: Export PDF
      if ((e.ctrlKey || e.metaKey) && e.key === 'p') {
        e.preventDefault();
        handleExportPDF();
      }
      // Ctrl+H or Cmd+H: View History
      if ((e.ctrlKey || e.metaKey) && e.key === 'h') {
        e.preventDefault();
        setShowHistory(true);
      }
      // Ctrl+B or Cmd+B: Toggle Preview
      if ((e.ctrlKey || e.metaKey) && e.key === 'b') {
        e.preventDefault();
        setShowPreview(prev => !prev);
      }
      // Escape: Close modals
      if (e.key === 'Escape') {
        setShowCommitModal(false);
        setShowHistory(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    
    // Cleanup
    return () => {
      if (autoSaveTimeoutRef.current) {
        clearTimeout(autoSaveTimeoutRef.current);
      }
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [resumeId, router]);

  const handleSave = async (updatedData: ResumeData) => {
    await fetch(`/api/resumes/${resumeId}`, {
      method: 'PUT',
      body: JSON.stringify(updatedData),
      headers: { 'Content-Type': 'application/json' },
    });
  };

  const handleAutoSave = useCallback(async (updatedData: ResumeData) => {
    // Clear existing timeout
    if (autoSaveTimeoutRef.current) {
      clearTimeout(autoSaveTimeoutRef.current);
    }
    
    // Set new timeout for auto-save (3 seconds after last change)
    setSaveStatus('idle');
    autoSaveTimeoutRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      try {
        await fetch(`/api/resumes/${resumeId}`, {
          method: 'PUT',
          body: JSON.stringify(updatedData),
          headers: { 'Content-Type': 'application/json' },
        });
        setSaveStatus('saved');
        setLastSaved(new Date());
      } catch (error) {
        setSaveStatus('error');
      }
    }, 3000); // Auto-save after 3 seconds of inactivity
  }, [resumeId]);

  const handleChange = useCallback((updatedData: ResumeData) => {
    setData(updatedData);
  }, [setData]);

  const handleCommit = async () => {
    setShowCommitModal(true);
  };

  const handleConfirmCommit = async () => {
    try {
      const res = await fetch(`/api/resumes/${resumeId}/commit`, {
        method: 'POST',
        body: JSON.stringify({ message: commitMessage || `Update ${resumeName}` }),
        headers: { 'Content-Type': 'application/json' },
      });
      const result = await res.json();
      alert(result.message || 'Committed successfully!');
      setShowCommitModal(false);
      setCommitMessage('');
    } catch (error) {
      alert('Failed to commit changes');
    }
  };

  const handleExportPDF = async () => {
    try {
      const res = await fetch(`/api/export/pdf`, {
        method: 'POST',
        body: JSON.stringify({ resumeId, data }),
        headers: { 'Content-Type': 'application/json' },
      });
      
      if (res.ok) {
        alert('PDF generated and committed successfully!');
      } else {
        alert('Failed to generate PDF');
      }
    } catch (error) {
      alert('Error generating PDF');
    }
  };

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
        <div className="text-center">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
          <p className="text-gray-600 font-medium">Loading resume...</p>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100 flex flex-col">
      <header className="glass sticky top-0 z-50 border-b border-gray-200/50 p-4 flex justify-between items-center animate-fade-in shadow-sm">
        <div className="flex items-center gap-3">
          <button
            onClick={() => router.push('/')}
            className="w-10 h-10 bg-white border-2 border-gray-300 rounded-lg flex items-center justify-center hover:border-blue-500 transition-all"
          >
            <svg className="w-5 h-5 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
            </svg>
          </button>
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg">
            <span className="text-white font-bold text-lg">R</span>
          </div>
          <div>
            <h1 className="font-bold text-xl bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
              {resumeName}
            </h1>
            <p className="text-xs text-gray-500">Resume Editor</p>
          </div>
        </div>
        <div className="flex gap-3 items-center">
          <UndoRedoControls
            canUndo={canUndo}
            canRedo={canRedo}
            onUndo={undo}
            onRedo={redo}
            historyLength={historyLength}
            currentIndex={currentIndex}
          />
          <div className="w-px h-8 bg-gray-300"></div>
          <QuickActionsMenu
            onSaveCommit={handleCommit}
            onExportPDF={handleExportPDF}
            onViewHistory={() => setShowHistory(true)}
            onTogglePreview={() => setShowPreview(!showPreview)}
            onBulkOperations={() => setShowBulkOperations(true)}
            showPreview={showPreview}
            resumeId={resumeId}
          />
        </div>
      </header>
      
      <div className="flex flex-1 overflow-hidden">
        {/* Left Panel: Editor */}
        <div className={`overflow-y-auto border-r border-gray-200/50 no-print transition-all duration-300 ${
          showPreview 
            ? 'w-1/2' 
            : 'w-full'
        }`}>
          <div className="flex justify-center py-4">
            <div className="scale-[0.85] origin-top w-[117.6%]">
              <ResumeForm defaultValues={data} onSubmit={handleSave} onChange={handleChange} />
            </div>
          </div>
        </div>
        
        {/* Right Panel: Preview */}
        {showPreview && (
          <div className="w-1/2 overflow-y-auto bg-gradient-to-br from-gray-100 to-gray-200 py-4 print:p-0 print:bg-white print:w-full print:block transition-all duration-300">
            <div className="flex justify-center items-start min-h-full">
              <div id="resume-preview" className="scale-[0.85] origin-top transition-all duration-300 ease-out print:scale-100">
                <ResumePreview ref={resumePreviewRef} data={data} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Page Overflow Indicator */}
      <PageOverflowIndicator resumeRef={resumePreviewRef} />

      {/* Auto-Save Indicator */}
      <AutoSaveIndicator status={saveStatus} lastSaved={lastSaved} />

      {/* Keyboard Shortcuts Help */}
      <KeyboardShortcutsHelp />

      {/* Version History */}
      {showHistory && (
        <VersionHistory resumeId={resumeId} onClose={() => setShowHistory(false)} />
      )}

      {/* Bulk Operations */}
      {showBulkOperations && data && (
        <BulkOperationsPanel
          data={data}
          onChange={handleChange}
          onClose={() => setShowBulkOperations(false)}
        />
      )}

      {/* Commit Modal */}
      {showCommitModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Commit Changes</h3>
            <p className="text-gray-600 mb-4">Enter a commit message to save your changes to Git:</p>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              placeholder={`Update ${resumeName}`}
              className="w-full p-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-4 text-gray-900 bg-white"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowCommitModal(false)}
                className="flex-1 px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-all"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmCommit}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium shadow-md hover:shadow-lg transition-all"
              >
                Commit
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}

