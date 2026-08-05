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
import ToastContainer from '@/components/ToastContainer';
import LoadingSpinner from '@/components/LoadingSpinner';
import { useToast } from '@/hooks/useToast';
import { useUndoRedo } from '@/hooks/useUndoRedo';
import { ResumeData } from '@/types/resume';

export default function EditorPage() {
  const params = useParams();
  const router = useRouter();
  const resumeId = params.resumeId as string;
  const resumePreviewRef = useRef<HTMLDivElement>(null);
  const autoSaveTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const { toasts, removeToast, success, error, warning, info } = useToast();

  const [loading, setLoading] = useState(true);
  const [showCommitModal, setShowCommitModal] = useState(false);
  const [commitMessage, setCommitMessage] = useState('');
  const [committing, setCommitting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [resumeName, setResumeName] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saving' | 'saved' | 'error' | 'idle'>('idle');
  const [lastSaved, setLastSaved] = useState<Date | undefined>(undefined);
  const [showPreview, setShowPreview] = useState(true);
  const [showBulkOperations, setShowBulkOperations] = useState(false);

  /**
   * Bumped whenever the data changes from outside the form — undo, redo, a
   * bulk operation, the initial load. ResumeForm watches it and resets its
   * fields. Without this the form kept its own copy of the values, so undo
   * updated only the preview and the form then wrote the stale values back.
   */
  const [formResetToken, setFormResetToken] = useState(0);

  const scheduleAutoSave = useCallback(
    (updatedData: ResumeData) => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);

      setSaveStatus('idle');
      autoSaveTimeoutRef.current = setTimeout(async () => {
        setSaveStatus('saving');
        try {
          const res = await fetch(`/api/resumes/${resumeId}`, {
            method: 'PUT',
            body: JSON.stringify(updatedData),
            headers: { 'Content-Type': 'application/json' },
          });
          // fetch only rejects on network failure, so a 400 or 500 used to be
          // reported to the user as a successful save.
          if (!res.ok) throw new Error(`Save failed with ${res.status}`);
          setSaveStatus('saved');
          setLastSaved(new Date());
        } catch (err) {
          console.error('Autosave failed:', err);
          setSaveStatus('error');
        }
      }, 3000);
    },
    [resumeId]
  );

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
  } = useUndoRedo<ResumeData | null>(null, { maxHistory: 50 });

  /**
   * Autosave follows the data, but only after a deliberate change — loading a
   * resume must not immediately write it back, and neither must a re-render.
   */
  const pendingSaveRef = useRef(false);

  useEffect(() => {
    if (!pendingSaveRef.current || !data) return;
    pendingSaveRef.current = false;
    scheduleAutoSave(data);
  }, [data, scheduleAutoSave]);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/resumes/${resumeId}`);
        const payload = await res.json();
        if (!res.ok) throw new Error(payload.error || 'Request failed');
        if (cancelled) return;

        resetHistory(payload.resume);
        setResumeName(payload.name);
        setFormResetToken((token) => token + 1);
        setLoading(false);
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load resume:', err);
        error('That resume could not be loaded.');
        router.push('/');
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resumeId, router, resetHistory, error]);

  const handleUndo = useCallback(() => {
    pendingSaveRef.current = true;
    undo();
    setFormResetToken((token) => token + 1);
  }, [undo]);

  const handleRedo = useCallback(() => {
    pendingSaveRef.current = true;
    redo();
    setFormResetToken((token) => token + 1);
  }, [redo]);

  /**
   * Read without making the callback depend on the current value, so the form
   * subscription is not torn down and rebuilt on every keystroke.
   */
  const dataRef = useRef<ResumeData | null>(null);
  useEffect(() => {
    dataRef.current = data;
  }, [data]);

  const handleChange = useCallback(
    (updatedData: ResumeData) => {
      // Drop changes that change nothing. Resetting the form after an undo
      // makes react-hook-form echo the restored values straight back, and each
      // echo would otherwise land in the timeline as a fresh entry — one undo
      // click added eleven of them.
      if (JSON.stringify(updatedData) === JSON.stringify(dataRef.current)) return;
      pendingSaveRef.current = true;
      setData(updatedData);
    },
    [setData]
  );

  /** Applied by the bulk panel, which edits data wholesale rather than field by field. */
  const handleExternalChange = useCallback(
    (updatedData: ResumeData) => {
      pendingSaveRef.current = true;
      setData(updatedData);
      setFormResetToken((token) => token + 1);
    },
    [setData]
  );

  const handleConfirmCommit = async () => {
    setCommitting(true);
    try {
      const res = await fetch(`/api/resumes/${resumeId}/commit`, {
        method: 'POST',
        body: JSON.stringify({ message: commitMessage || `Update ${resumeName}` }),
        headers: { 'Content-Type': 'application/json' },
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Commit failed');

      if (!result.committed) {
        info(result.message || 'No changes to commit.');
      } else if (result.pushed) {
        success(result.message || 'Committed and pushed.');
      } else {
        warning(result.message || 'Committed locally, but the push failed.');
      }

      setShowCommitModal(false);
      setCommitMessage('');
    } catch (err) {
      console.error('Commit failed:', err);
      error('Could not commit your changes.');
    } finally {
      setCommitting(false);
    }
  };

  const handleExportPDF = useCallback(async () => {
    if (exporting) return;
    setExporting(true);
    info('Generating PDF…');
    try {
      const res = await fetch('/api/export/pdf', {
        method: 'POST',
        body: JSON.stringify({ resumeId, data }),
        headers: { 'Content-Type': 'application/json' },
      });
      const result = await res.json();
      if (!res.ok) throw new Error(result.error || 'Export failed');

      if (result.pushed === false && result.committed) {
        warning(result.message || 'PDF committed locally, but the push failed.');
      } else {
        success(result.message || 'PDF generated.');
      }
    } catch (err) {
      console.error('PDF export failed:', err);
      error('Could not generate the PDF.');
    } finally {
      setExporting(false);
    }
  }, [data, error, exporting, info, resumeId, success, warning]);

  /**
   * Keyboard handlers live in a ref so the listener always calls the current
   * closure. The listener used to be installed once with `[resumeId, router]`
   * as its dependencies, capturing handlers from the first render — Ctrl+S
   * therefore committed whatever the resume looked like when the page loaded.
   */
  const shortcutsRef = useRef({ handleExportPDF, handleUndo, handleRedo });
  shortcutsRef.current = { handleExportPDF, handleUndo, handleRedo };

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;

      if (mod && e.key === 'z' && !e.shiftKey) {
        e.preventDefault();
        shortcutsRef.current.handleUndo();
      } else if ((mod && e.key === 'y') || (mod && e.shiftKey && e.key.toLowerCase() === 'z')) {
        e.preventDefault();
        shortcutsRef.current.handleRedo();
      } else if (mod && e.key === 's') {
        e.preventDefault();
        setShowCommitModal(true);
      } else if (mod && e.shiftKey && e.key.toLowerCase() === 'p') {
        // Ctrl+P belongs to the browser's print dialog; taking it surprised
        // anyone trying to print the preview.
        e.preventDefault();
        shortcutsRef.current.handleExportPDF();
      } else if (mod && e.key === 'h') {
        e.preventDefault();
        setShowHistory(true);
      } else if (mod && e.key === 'b') {
        e.preventDefault();
        setShowPreview((visible) => !visible);
      } else if (e.key === 'Escape') {
        setShowCommitModal(false);
        setShowHistory(false);
        setShowBulkOperations(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(
    () => () => {
      if (autoSaveTimeoutRef.current) clearTimeout(autoSaveTimeoutRef.current);
    },
    []
  );

  if (loading || !data) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
        <LoadingSpinner size="xl" text="Loading resume…" />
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
            aria-label="Back to all resumes"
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
            onUndo={handleUndo}
            onRedo={handleRedo}
            historyLength={historyLength}
            currentIndex={currentIndex}
          />
          <div className="w-px h-8 bg-gray-300"></div>
          <QuickActionsMenu
            onSaveCommit={() => setShowCommitModal(true)}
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
        <div
          className={`overflow-y-auto border-r border-gray-200/50 no-print transition-all duration-300 ${
            showPreview ? 'w-1/2' : 'w-full'
          }`}
        >
          <div className="flex justify-center py-4">
            <div className="scale-[0.85] origin-top w-[117.6%]">
              <ResumeForm
                defaultValues={data}
                resetToken={formResetToken}
                onChange={handleChange}
              />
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

      <PageOverflowIndicator resumeRef={resumePreviewRef} />
      <AutoSaveIndicator status={saveStatus} lastSaved={lastSaved} />
      <KeyboardShortcutsHelp />

      {showHistory && (
        <VersionHistory resumeId={resumeId} onClose={() => setShowHistory(false)} />
      )}

      {showBulkOperations && (
        <BulkOperationsPanel
          data={data}
          onChange={handleExternalChange}
          onClose={() => setShowBulkOperations(false)}
        />
      )}

      {showCommitModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-2xl shadow-2xl max-w-md w-full p-6">
            <h3 className="text-xl font-bold text-gray-900 mb-4">Commit Changes</h3>
            <p className="text-gray-600 mb-4">Describe what changed in this version:</p>
            <input
              type="text"
              value={commitMessage}
              onChange={(e) => setCommitMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !committing) handleConfirmCommit();
              }}
              placeholder={`Update ${resumeName}`}
              className="w-full p-3 border-2 border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 mb-4 text-gray-900 bg-white"
              autoFocus
            />
            <div className="flex gap-3">
              <button
                onClick={() => setShowCommitModal(false)}
                disabled={committing}
                className="flex-1 px-4 py-2 border-2 border-gray-300 text-gray-700 rounded-lg font-medium hover:bg-gray-50 transition-all disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmCommit}
                disabled={committing}
                className="flex-1 px-4 py-2 bg-gradient-to-r from-blue-600 to-purple-600 text-white rounded-lg font-medium shadow-md hover:shadow-lg transition-all disabled:opacity-50"
              >
                {committing ? 'Committing…' : 'Commit'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </main>
  );
}
