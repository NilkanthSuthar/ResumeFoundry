import { useState, useCallback, useRef, useEffect } from 'react';

interface UseUndoRedoOptions<T> {
  maxHistory?: number;
  onStateChange?: (state: T) => void;
}

export function useUndoRedo<T>(
  initialState: T,
  options: UseUndoRedoOptions<T> = {}
) {
  const { maxHistory = 50, onStateChange } = options;

  const [state, setState] = useState<T>(initialState);
  const [history, setHistory] = useState<T[]>([initialState]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const isUndoRedoAction = useRef(false);

  const canUndo = currentIndex > 0;
  const canRedo = currentIndex < history.length - 1;

  // Update state and add to history
  const updateState = useCallback((newState: T | ((prev: T) => T)) => {
    if (isUndoRedoAction.current) {
      isUndoRedoAction.current = false;
      return;
    }

    setState((prev) => {
      const nextState = typeof newState === 'function' 
        ? (newState as (prev: T) => T)(prev)
        : newState;

      setHistory((prevHistory) => {
        // Remove any future history if we're not at the end
        const newHistory = prevHistory.slice(0, currentIndex + 1);
        
        // Add new state
        newHistory.push(nextState);
        
        // Limit history size
        if (newHistory.length > maxHistory) {
          newHistory.shift();
          setCurrentIndex((prev) => prev); // Don't increment if we're at max
        } else {
          setCurrentIndex((prev) => prev + 1);
        }
        
        return newHistory;
      });

      if (onStateChange) {
        onStateChange(nextState);
      }

      return nextState;
    });
  }, [currentIndex, maxHistory, onStateChange]);

  // Undo
  const undo = useCallback(() => {
    if (!canUndo) return;

    isUndoRedoAction.current = true;
    const newIndex = currentIndex - 1;
    const previousState = history[newIndex];
    
    setCurrentIndex(newIndex);
    setState(previousState);
    
    if (onStateChange) {
      onStateChange(previousState);
    }
  }, [canUndo, currentIndex, history, onStateChange]);

  // Redo
  const redo = useCallback(() => {
    if (!canRedo) return;

    isUndoRedoAction.current = true;
    const newIndex = currentIndex + 1;
    const nextState = history[newIndex];
    
    setCurrentIndex(newIndex);
    setState(nextState);
    
    if (onStateChange) {
      onStateChange(nextState);
    }
  }, [canRedo, currentIndex, history, onStateChange]);

  // Reset history
  const reset = useCallback((newState: T) => {
    setState(newState);
    setHistory([newState]);
    setCurrentIndex(0);
  }, []);

  // Clear future history (useful when making changes after undo)
  const clearFuture = useCallback(() => {
    setHistory((prev) => prev.slice(0, currentIndex + 1));
  }, [currentIndex]);

  return {
    state,
    setState: updateState,
    undo,
    redo,
    canUndo,
    canRedo,
    reset,
    clearFuture,
    historyLength: history.length,
    currentIndex,
  };
}

