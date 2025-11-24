'use client';

import { useEffect, useState } from 'react';
import { Check, Cloud, CloudOff, X } from 'lucide-react';

interface AutoSaveIndicatorProps {
  status: 'saving' | 'saved' | 'error' | 'idle';
  lastSaved?: Date;
}

export default function AutoSaveIndicator({ status, lastSaved }: AutoSaveIndicatorProps) {
  const [timeAgo, setTimeAgo] = useState('');
  const [isVisible, setIsVisible] = useState(true);
  const [autoHideTimeout, setAutoHideTimeout] = useState<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Show indicator when status changes
    setIsVisible(true);
    
    // Clear existing timeout
    if (autoHideTimeout) {
      clearTimeout(autoHideTimeout);
    }
    
    // Auto-hide after 5 seconds if saved successfully
    if (status === 'saved') {
      const timeout = setTimeout(() => {
        setIsVisible(false);
      }, 5000);
      setAutoHideTimeout(timeout);
    }
    
    return () => {
      if (autoHideTimeout) {
        clearTimeout(autoHideTimeout);
      }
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

  if (!isVisible || status === 'idle') {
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
        onClick={() => setIsVisible(false)}
        className="ml-2 hover:bg-gray-100 rounded p-1 transition-colors"
      >
        <X className="w-3 h-3" />
      </button>
    </div>
  );
}

