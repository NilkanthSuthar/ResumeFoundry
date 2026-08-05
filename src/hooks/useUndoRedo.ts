import { useState, useCallback } from 'react';

interface UseUndoRedoOptions {
  maxHistory?: number;
}

interface Timeline<T> {
  entries: T[];
  index: number;
}

/**
 * Undo/redo over a single value.
 *
 * The timeline is one piece of state, not two. Holding `history` and
 * `currentIndex` separately meant a burst of updates within one render batch
 * read a stale `currentIndex` from the enclosing closure: each update truncated
 * history back to the same point while independently bumping the index. Sixty
 * updates in a batch — which is what react-hook-form produces as its fields
 * register — left the index far past the end of a two-entry history, so the
 * next undo read `entries[index - 1]`, got `undefined`, and set that as the
 * current value. The editor blanked and never recovered.
 *
 * Keeping both fields in one object makes every transition atomic, and clamping
 * on read means an out-of-range index can never surface as `undefined`.
 *
 * There is deliberately no change callback: notifying from inside a state
 * updater fires again whenever React re-invokes it. Consumers watch `state`.
 */
export function useUndoRedo<T>(initialState: T, options: UseUndoRedoOptions = {}) {
  const { maxHistory = 50 } = options;

  const [timeline, setTimeline] = useState<Timeline<T>>({
    entries: [initialState],
    index: 0,
  });

  const clampedIndex = Math.min(Math.max(timeline.index, 0), timeline.entries.length - 1);
  const state = timeline.entries[clampedIndex];

  const canUndo = clampedIndex > 0;
  const canRedo = clampedIndex < timeline.entries.length - 1;

  const setState = useCallback(
    (next: T | ((prev: T) => T)) => {
      setTimeline((current) => {
        const index = Math.min(Math.max(current.index, 0), current.entries.length - 1);
        const previous = current.entries[index];
        const value =
          typeof next === 'function' ? (next as (prev: T) => T)(previous) : next;

        // Anything after the current point is replaced by this new branch.
        const entries = [...current.entries.slice(0, index + 1), value];
        if (entries.length > maxHistory) entries.shift();

        return { entries, index: entries.length - 1 };
      });
    },
    [maxHistory]
  );

  const step = useCallback((delta: number) => {
    setTimeline((current) => {
      const index = Math.min(Math.max(current.index, 0), current.entries.length - 1);
      const target = index + delta;
      if (target < 0 || target >= current.entries.length) return current;
      return { entries: current.entries, index: target };
    });
  }, []);

  const undo = useCallback(() => step(-1), [step]);
  const redo = useCallback(() => step(1), [step]);

  const reset = useCallback((newState: T) => {
    setTimeline({ entries: [newState], index: 0 });
  }, []);

  return {
    state,
    setState,
    undo,
    redo,
    canUndo,
    canRedo,
    reset,
    historyLength: timeline.entries.length,
    currentIndex: clampedIndex,
  };
}
