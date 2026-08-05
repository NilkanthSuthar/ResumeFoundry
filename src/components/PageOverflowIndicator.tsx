'use client';

import { useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

interface PageOverflowIndicatorProps {
  resumeRef: React.RefObject<HTMLDivElement | null>;
}

export default function PageOverflowIndicator({ resumeRef }: PageOverflowIndicatorProps) {
  const [overflow, setOverflow] = useState(0); // pixels overflowing
  const [pageCount, setPageCount] = useState(1);
  const [isDismissed, setIsDismissed] = useState(false);
  const [showSuccess, setShowSuccess] = useState(false);

  /**
   * The previous measurement is kept in a ref, not read from state. The effect
   * closed over `overflow` while listing only `[resumeRef]` as a dependency, so
   * every comparison after the first ran against the value from mount and the
   * "fits on one page" confirmation never appeared.
   */
  const previousOverflow = useRef(0);

  useEffect(() => {
    const checkOverflow = () => {
      if (!resumeRef.current) return;

      const resumeHeight = resumeRef.current.scrollHeight;
      // Letter page height: 11 inches = 279.4mm = 1056px at 96 DPI
      const pageHeightMM = 279.4; // Letter size: 8.5" x 11"
      const pageHeightPx = (pageHeightMM * 96) / 25.4; // Convert mm to pixels

      const pages = Math.ceil(resumeHeight / pageHeightPx);
      const overflowPx = resumeHeight - pageHeightPx;
      const newOverflow = overflowPx > 0 ? overflowPx : 0;
      const previous = previousOverflow.current;

      setPageCount(pages);

      if (previous > 0 && newOverflow === 0) {
        setShowSuccess(true);
        setTimeout(() => setShowSuccess(false), 3000);
      }

      if (Math.abs(newOverflow - previous) > 50) {
        setIsDismissed(false);
      }

      previousOverflow.current = newOverflow;
      setOverflow(newOverflow);
    };

    // Check on mount and when content changes
    checkOverflow();
    
    // Use ResizeObserver to detect content changes
    const resizeObserver = new ResizeObserver(checkOverflow);
    if (resumeRef.current) {
      resizeObserver.observe(resumeRef.current);
    }

    // Also check periodically (fallback)
    const interval = setInterval(checkOverflow, 1000);

    return () => {
      resizeObserver.disconnect();
      clearInterval(interval);
    };
  }, [resumeRef]);

  if (overflow === 0 && showSuccess) {
    return (
      <div className="fixed top-20 right-6 bg-green-500 text-white px-4 py-2 rounded-lg shadow-lg flex items-center gap-2 animate-fade-in z-50">
        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
        <span className="font-medium">Resume fits on 1 page</span>
        <button
          onClick={() => setShowSuccess(false)}
          className="ml-2 hover:bg-green-600 rounded p-1 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    );
  }

  if (overflow === 0 || isDismissed) {
    return null;
  }

  const overflowPercentage = Math.round((overflow / 1056) * 100);

  return (
    <div className="fixed top-20 right-6 bg-red-500 text-white px-4 py-3 rounded-lg shadow-xl flex flex-col gap-2 animate-scale-in z-50 max-w-xs relative">
      <button
        onClick={() => setIsDismissed(true)}
        className="absolute top-2 right-2 hover:bg-red-600 rounded p-1 transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
      <div className="flex items-center gap-2">
        <AlertTriangle className="w-5 h-5 animate-pulse" />
        <span className="font-bold">Page Overflow Warning!</span>
      </div>
      <div className="text-sm space-y-1">
        <p>Your resume is <span className="font-bold">{pageCount} pages</span> long.</p>
        <p>Content overflows by <span className="font-bold">{Math.round(overflow)}px</span> ({overflowPercentage}% of a page)</p>
      </div>
      <div className="mt-2 pt-2 border-t border-red-400 text-xs">
        <p className="font-medium mb-1">💡 Suggestions:</p>
        <ul className="list-disc list-inside space-y-0.5 text-red-100">
          <li>Remove less relevant experience</li>
          <li>Shorten bullet points</li>
          <li>Reduce project descriptions</li>
          <li>Condense education details</li>
        </ul>
      </div>
    </div>
  );
}

