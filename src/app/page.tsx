'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import GitConnectionForm from '@/components/GitConnectionForm';
import ResumeList from '@/components/ResumeList';
import ImportModal from '@/components/ImportModal';
import LoadingSpinner from '@/components/LoadingSpinner';
import Toast from '@/components/Toast';
import { useToast } from '@/hooks/useToast';
import { ResumeMetadata } from '@/components/ResumeCard';
import { gitConfigStorage } from '@/lib/gitConfig';

export default function Home() {
  const router = useRouter();
  const { toasts, removeToast, success, error, info } = useToast();
  const [isConnected, setIsConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [resumes, setResumes] = useState<ResumeMetadata[]>([]);
  const [showImportModal, setShowImportModal] = useState(false);

  useEffect(() => {
    checkConnection();
  }, []);

  const checkConnection = async () => {
    try {
      const res = await fetch('/api/git/status');
      const data = await res.json();
      setIsConnected(data.isConnected);
      
      if (data.isConnected) {
        loadResumes();
      }
    } catch (error) {
      setIsConnected(false);
    } finally {
      setLoading(false);
    }
  };

  const loadResumes = async () => {
    try {
      const res = await fetch('/api/resumes/list');
      const data = await res.json();
      setResumes(data.resumes || []);
    } catch (err) {
      console.error('Failed to load resumes:', err);
      error('Failed to load resumes. Please try again.');
    }
  };

  const handleConnect = () => {
    setIsConnected(true);
    success('Successfully connected to Git repository!');
    loadResumes();
  };

  const handleOpenResume = (id: string) => {
    router.push(`/editor/${id}`);
  };

  const handleCreateNew = async () => {
    try {
      info('Creating new resume...');
      const res = await fetch('/api/resumes/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: 'New Resume', category: 'General' }),
      });
      const data = await res.json();
      success('Resume created successfully!');
      router.push(`/editor/${data.id}`);
    } catch (err) {
      error('Failed to create resume. Please try again.');
    }
  };

  const handleImport = () => {
    setShowImportModal(true);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
        <LoadingSpinner size="xl" text="Loading..." />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-gray-50 via-blue-50 to-gray-100">
      <header className="glass border-b border-gray-200/50 p-4 flex justify-between items-center shadow-sm">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-lg">
            <span className="text-white font-bold text-lg">R</span>
          </div>
          <h1 className="font-bold text-xl bg-gradient-to-r from-gray-800 to-gray-600 bg-clip-text text-transparent">
            Resume Version Control
          </h1>
        </div>
        <div className="flex gap-2">
          <a
            href="/health"
            className="px-4 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg transition-all border border-gray-300"
            title="System Health"
          >
            <svg className="w-5 h-5 inline" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </a>
          {isConnected && (
            <button
              onClick={() => {
                gitConfigStorage.clear();
                setIsConnected(false);
              }}
              className="px-4 py-2 text-sm text-red-600 hover:bg-red-50 rounded-lg transition-all"
            >
              Disconnect
            </button>
          )}
        </div>
      </header>

      {!isConnected ? (
        <GitConnectionForm onConnect={handleConnect} />
      ) : (
        <ResumeList
          resumes={resumes}
          onOpenResume={handleOpenResume}
          onCreateNew={handleCreateNew}
          onImport={handleImport}
        />
      )}

      {/* Import Modal */}
      {showImportModal && (
        <ImportModal
          onClose={() => setShowImportModal(false)}
          onSuccess={(resumeId) => {
            setShowImportModal(false);
            success('Resume imported successfully!');
            router.push(`/editor/${resumeId}`);
          }}
        />
      )}

      {/* Toast Notifications */}
      {toasts.map((toast) => (
        <Toast
          key={toast.id}
          message={toast.message}
          type={toast.type}
          onClose={() => removeToast(toast.id)}
        />
      ))}
    </main>
  );
}
