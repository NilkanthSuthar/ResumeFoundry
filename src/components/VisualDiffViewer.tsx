'use client';

import { useState, useEffect, useCallback } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { ResumeData } from '@/types/resume';
import ResumePreview from './ResumePreview';
import ToastContainer from './ToastContainer';
import { useToast } from '@/hooks/useToast';

interface VisualDiffViewerProps {
  resumeId: string;
  onClose: () => void;
}

interface CommitInfo {
  hash: string;
  message: string;
  date: string;
  author: string;
}

export default function VisualDiffViewer({ resumeId, onClose }: VisualDiffViewerProps) {
  const { toasts, removeToast, error } = useToast();
  const [commits, setCommits] = useState<CommitInfo[]>([]);
  const [selectedCommit1, setSelectedCommit1] = useState<string>('');
  const [selectedCommit2, setSelectedCommit2] = useState<string>('');
  const [data1, setData1] = useState<ResumeData | null>(null);
  const [data2, setData2] = useState<ResumeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [comparing, setComparing] = useState(false);
  const [textDiff, setTextDiff] = useState<string>('');
  const [viewMode, setViewMode] = useState<'side-by-side' | 'text-diff'>('side-by-side');

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/history/${resumeId}`);
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok) throw new Error(data.error || 'Request failed');

        setCommits(data.commits || []);
        // Pre-select the two most recent commits
        if (data.commits?.length >= 2) {
          setSelectedCommit1(data.commits[0].hash);
          setSelectedCommit2(data.commits[1].hash);
        }
      } catch (err) {
        if (cancelled) return;
        console.error('Failed to load commits:', err);
        error('Could not load the commit list.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [resumeId, error]);

  const handleCompare = useCallback(async () => {
    if (!selectedCommit1 || !selectedCommit2) return;

    setComparing(true);
    try {
      const [res1, res2] = await Promise.all([
        fetch(`/api/history/${resumeId}/version?commit=${selectedCommit1}`),
        fetch(`/api/history/${resumeId}/version?commit=${selectedCommit2}`),
      ]);

      if (!res1.ok || !res2.ok) throw new Error('One of the versions could not be read');

      const [version1, version2] = await Promise.all([res1.json(), res2.json()]);
      setData1(version1);
      setData2(version2);

      const diffRes = await fetch(
        `/api/history/${resumeId}/diff?from=${selectedCommit2}&to=${selectedCommit1}`
      );
      const diffData = await diffRes.json();
      if (!diffRes.ok) throw new Error(diffData.error || 'Diff failed');
      setTextDiff(diffData.diff || '');
    } catch (err) {
      console.error('Failed to compare versions:', err);
      error('Could not compare those two versions.');
    } finally {
      setComparing(false);
    }
  }, [error, resumeId, selectedCommit1, selectedCommit2]);

  useEffect(() => {
    if (selectedCommit1 && selectedCommit2) handleCompare();
  }, [selectedCommit1, selectedCommit2, handleCompare]);

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl p-6 shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
            <span className="text-gray-700">Loading commits...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 z-50 overflow-hidden">
      <div className="h-full bg-white flex flex-col">
        {/* Header */}
        <div className="glass border-b border-gray-200 p-4 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <h2 className="text-2xl font-bold text-gray-900">Visual Diff Viewer</h2>
            <div className="flex gap-2">
              <button
                onClick={() => setViewMode('side-by-side')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  viewMode === 'side-by-side'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Side-by-Side
              </button>
              <button
                onClick={() => setViewMode('text-diff')}
                className={`px-4 py-2 rounded-lg font-medium transition-all ${
                  viewMode === 'text-diff'
                    ? 'bg-blue-600 text-white'
                    : 'bg-gray-200 text-gray-700 hover:bg-gray-300'
                }`}
              >
                Text Diff
              </button>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Version Selectors */}
        <div className="border-b border-gray-200 p-4 bg-gray-50">
          <div className="flex items-center gap-4 max-w-6xl mx-auto">
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Version 1 (Newer)
              </label>
              <select
                value={selectedCommit1}
                onChange={(e) => setSelectedCommit1(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {commits.map((commit) => (
                  <option key={commit.hash} value={commit.hash}>
                    {commit.message} - {new Date(commit.date).toLocaleDateString()} ({commit.hash.substring(0, 7)})
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-6">
              <ArrowRight className="w-6 h-6 text-gray-400" />
            </div>

            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Version 2 (Older)
              </label>
              <select
                value={selectedCommit2}
                onChange={(e) => setSelectedCommit2(e.target.value)}
                className="w-full p-2 border border-gray-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
              >
                {commits.map((commit) => (
                  <option key={commit.hash} value={commit.hash}>
                    {commit.message} - {new Date(commit.date).toLocaleDateString()} ({commit.hash.substring(0, 7)})
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Content */}
        {comparing ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-gray-700 font-medium">Comparing versions...</span>
            </div>
          </div>
        ) : viewMode === 'side-by-side' ? (
          <div className="flex-1 overflow-auto bg-gradient-to-br from-gray-100 to-gray-200 p-6">
            <div className="grid grid-cols-2 gap-6 max-w-7xl mx-auto">
              {/* Version 1 */}
              <div className="space-y-2">
                <div className="bg-green-100 border-2 border-green-500 rounded-lg p-3 text-center">
                  <h3 className="font-bold text-green-800">Version 1 (Newer)</h3>
                  <p className="text-sm text-green-700">
                    {commits.find(c => c.hash === selectedCommit1)?.message}
                  </p>
                </div>
                {data1 && (
                  <div className="scale-75 origin-top">
                    <ResumePreview data={data1} />
                  </div>
                )}
              </div>

              {/* Version 2 */}
              <div className="space-y-2">
                <div className="bg-red-100 border-2 border-red-500 rounded-lg p-3 text-center">
                  <h3 className="font-bold text-red-800">Version 2 (Older)</h3>
                  <p className="text-sm text-red-700">
                    {commits.find(c => c.hash === selectedCommit2)?.message}
                  </p>
                </div>
                {data2 && (
                  <div className="scale-75 origin-top">
                    <ResumePreview data={data2} />
                  </div>
                )}
              </div>
            </div>
          </div>
        ) : (
          <div className="flex-1 overflow-auto bg-gray-900 p-6">
            <div className="max-w-6xl mx-auto">
              <div className="bg-gray-800 rounded-lg p-4 font-mono text-sm">
                {textDiff ? (
                  <pre className="whitespace-pre-wrap text-gray-100">{textDiff}</pre>
                ) : (
                  <p className="text-gray-400">No differences found</p>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      <ToastContainer toasts={toasts} onDismiss={removeToast} />
    </div>
  );
}

