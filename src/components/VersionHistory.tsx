'use client';

import { useState, useEffect } from 'react';
import VisualDiffViewer from './VisualDiffViewer';

interface Commit {
  hash: string;
  message: string;
  date: string;
  author: string;
  email: string;
}

interface VersionHistoryProps {
  resumeId: string;
  onClose: () => void;
}

export default function VersionHistory({ resumeId, onClose }: VersionHistoryProps) {
  const [commits, setCommits] = useState<Commit[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCommit, setSelectedCommit] = useState<string | null>(null);
  const [compareCommit, setCompareCommit] = useState<string | null>(null);
  const [diff, setDiff] = useState<string>('');
  const [showDiff, setShowDiff] = useState(false);
  const [showVisualDiff, setShowVisualDiff] = useState(false);

  useEffect(() => {
    loadHistory();
  }, [resumeId]);

  const loadHistory = async () => {
    try {
      const res = await fetch(`/api/history/${resumeId}`);
      const data = await res.json();
      setCommits(data.commits || []);
    } catch (error) {
      console.error('Failed to load history:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleViewDiff = async (commit1: string, commit2: string) => {
    try {
      const res = await fetch(`/api/history/${resumeId}/diff?commit1=${commit1}&commit2=${commit2}`);
      const data = await res.json();
      setDiff(data.diff);
      setShowDiff(true);
    } catch (error) {
      alert('Failed to load diff');
    }
  };

  const handleRestore = async (commit: string) => {
    if (!confirm('Are you sure you want to restore to this version? Current changes will be overwritten.')) {
      return;
    }

    try {
      const res = await fetch(`/api/history/${resumeId}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ commit }),
      });

      if (res.ok) {
        alert('Resume restored successfully! Please refresh the page.');
        onClose();
      } else {
        alert('Failed to restore resume');
      }
    } catch (error) {
      alert('Error restoring resume');
    }
  };

  const handleDownloadPDF = async (commit: string) => {
    try {
      const res = await fetch(`/api/history/${resumeId}/pdf?commit=${commit}`);
      
      if (res.ok) {
        const blob = await res.blob();
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `resume-${commit.slice(0, 7)}.pdf`;
        document.body.appendChild(a);
        a.click();
        window.URL.revokeObjectURL(url);
        document.body.removeChild(a);
      } else {
        alert('PDF not found for this version');
      }
    } catch (error) {
      alert('Error downloading PDF');
    }
  };

  if (loading) {
    return (
      <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
        <div className="bg-white rounded-2xl p-8">
          <div className="w-16 h-16 border-4 border-blue-500 border-t-transparent rounded-full animate-spin mx-auto"></div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="p-6 border-b border-gray-200 flex justify-between items-center">
          <div className="flex items-center gap-4">
            <h3 className="text-2xl font-bold text-gray-900">Version History</h3>
            <button
              onClick={() => setShowVisualDiff(true)}
              className="px-4 py-2 bg-gradient-to-r from-purple-600 to-blue-600 text-white rounded-lg font-medium shadow-md hover:shadow-lg transition-all flex items-center gap-2"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17V7m0 10a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h2a2 2 0 012 2m0 10a2 2 0 002 2h2a2 2 0 002-2M9 7a2 2 0 012-2h2a2 2 0 012 2m0 10V7m0 10a2 2 0 002 2h2a2 2 0 002-2V7a2 2 0 00-2-2h-2a2 2 0 00-2 2" />
              </svg>
              Visual Diff
            </button>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {commits.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500">No commit history yet</p>
            </div>
          ) : (
            <div className="space-y-4">
              {commits.map((commit, index) => (
                <div
                  key={commit.hash}
                  className="border-2 border-gray-200 rounded-lg p-4 hover:border-blue-400 transition-all"
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <h4 className="font-semibold text-gray-900">{commit.message}</h4>
                      <p className="text-sm text-gray-600 mt-1">
                        {commit.author} • {new Date(commit.date).toLocaleString()}
                      </p>
                      <p className="text-xs text-gray-500 mt-1 font-mono">{commit.hash.slice(0, 7)}</p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => handleDownloadPDF(commit.hash)}
                        className="px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-all"
                        title="Download PDF"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M9 19l3 3m0 0l3-3m-3 3V10" />
                        </svg>
                      </button>
                      {index < commits.length - 1 && (
                        <button
                          onClick={() => handleViewDiff(commits[index + 1].hash, commit.hash)}
                          className="px-3 py-1.5 text-sm bg-blue-100 text-blue-700 rounded-lg hover:bg-blue-200 transition-all"
                        >
                          View Changes
                        </button>
                      )}
                      <button
                        onClick={() => handleRestore(commit.hash)}
                        className="px-3 py-1.5 text-sm bg-green-100 text-green-700 rounded-lg hover:bg-green-200 transition-all"
                      >
                        Restore
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Diff Modal */}
        {showDiff && (
          <div className="absolute inset-0 bg-white z-10 flex flex-col">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h4 className="text-xl font-bold text-gray-900">Changes</h4>
              <button
                onClick={() => setShowDiff(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-gray-100 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-6">
              <pre className="bg-gray-50 p-4 rounded-lg text-sm font-mono overflow-x-auto whitespace-pre-wrap">
                {diff || 'No changes'}
              </pre>
            </div>
          </div>
        )}

        {/* Visual Diff Viewer */}
        {showVisualDiff && (
          <VisualDiffViewer
            resumeId={resumeId}
            onClose={() => setShowVisualDiff(false)}
          />
        )}
      </div>
    </div>
  );
}

