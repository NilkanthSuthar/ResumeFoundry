'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, Cloud, CloudOff, X } from 'lucide-react';

interface AutoSaveIndicatorProps {
  status: 'saving' | 'saved' | 'error' | 'idle';
  lastSaved?: Date;
}

export default function AutoSaveIndicator({ status, lastSaved }: AutoSaveIndicatorProps) {
  const [timeAgo, setTimeAgo] = useState('');

  /**
   * Visibility is derived rather than stored.
   *
   * The previous version reset a `isVisible` state to true inside an effect
   * keyed on `status`, which is a render triggering another render. Recording
   * only which status has been auto-hidden lets the visible state fall out of a
   * comparison: any new status is, by definition, not yet hidden.
   */
  const [hiddenStatus, setHiddenStatus] = useState<string | null>(null);
  const autoHideTimeout = useRef<NodeJS.Timeout | null>(null);

  const isVisible = status !== 'idle' && hiddenStatus !== status;

  useEffect(() => {
    if (autoHideTimeout.current) clearTimeout(autoHideTimeout.current);

    // Only a successful save fades away on its own; 'saving' and 'error' stay
    // put until the status itself changes.
    if (status === 'saved') {
      autoHideTimeout.current = setTimeout(() => setHiddenStatus('saved'), 5000);
    }

    return () => {
      if (autoHideTimeout.current) clearTimeout(autoHideTimeout.current);
    };
  }, [status]);

  useEffect(() => {
    if (!lastSaved) return;

    const updateTimeAgo = () => {
      const seconds = Math.floor((Date.now() - lastSaved.getTime()) / 1000);
      if (seconds < 60) {
        setTimeAgo('just now');
      } else if (seconds < 3600) {
        const minutes = Math.floor(seconds / 60);
        setTimeAgo(`${minutes}m ago`);
      } else {
        const hours = Math.floor(seconds / 3600);
        setTimeAgo(`${hours}h ago`);
      }
    };

    updateTimeAgo();
    const interval = setInterval(updateTimeAgo, 10000); // Update every 10 seconds

    return () => clearInterval(interval);
  }, [lastSaved]);

  if (!isVisible) {
    return null;
  }

  const getStatusDisplay = () => {
    switch (status) {
      case 'saving':
        return (
          <>
            <Cloud className="w-4 h-4 animate-pulse" />
            <span className="text-sm font-medium">Saving...</span>
          </>
        );
      case 'saved':
        return (
          <>
            <Check className="w-4 h-4" />
            <span className="text-sm font-medium">Saved {timeAgo}</span>
          </>
        );
      case 'error':
        return (
          <>
            <CloudOff className="w-4 h-4" />
            <span className="text-sm font-medium">Save failed</span>
          </>
        );
      default:
        return null;
    }
  };

  const getStatusColor = () => {
    switch (status) {
      case 'saving':
        return 'text-blue-600 border-blue-200';
      case 'saved':
        return 'text-green-600 border-green-200';
      case 'error':
        return 'text-red-600 border-red-200';
      default:
        return 'text-gray-400 border-gray-200';
    }
  };

  return (
    <div className={`fixed bottom-6 right-6 bg-white border-2 rounded-lg shadow-lg px-4 py-2 z-40 animate-fade-in flex items-center gap-2 ${getStatusColor()}`}>
      {getStatusDisplay()}
      <button
        onClick={() => setHiddenStatus(status)}
        aria-label="Dismiss save status"
        className="ml-2 hover:bg-gray-100 rounded p-1 transition-colors"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

