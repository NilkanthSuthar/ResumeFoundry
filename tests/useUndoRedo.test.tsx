// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { useUndoRedo } from '@/hooks/useUndoRedo';

/**
 * Regression cover for a bug that only appeared in the running app: opening the
 * editor produced a burst of ~65 updates in one batch (react-hook-form fires
 * its watch subscription once per field as it registers). History and index
 * were separate state, so each update truncated history to the same point while
 * independently bumping the index. The index ended up far past the end of a
 * two-entry history, and the next undo read `entries[index - 1]` — undefined —
 * and set that as the current value, blanking the editor permanently.
 */
describe('useUndoRedo', () => {
  it('starts with a single entry at index 0', () => {
    const { result } = renderHook(() => useUndoRedo('a'));
    expect(result.current.state).toBe('a');
    expect(result.current.historyLength).toBe(1);
    expect(result.current.currentIndex).toBe(0);
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);
  });

  it('records each change and can step back through them', () => {
    const { result } = renderHook(() => useUndoRedo('a'));

    act(() => result.current.setState('b'));
    act(() => result.current.setState('c'));
    expect(result.current.state).toBe('c');

    act(() => result.current.undo());
    expect(result.current.state).toBe('b');

    act(() => result.current.undo());
    expect(result.current.state).toBe('a');
    expect(result.current.canUndo).toBe(false);
  });

  it('redoes forward again', () => {
    const { result } = renderHook(() => useUndoRedo('a'));
    act(() => result.current.setState('b'));
    act(() => result.current.undo());
    act(() => result.current.redo());

    expect(result.current.state).toBe('b');
    expect(result.current.canRedo).toBe(false);
  });

  it('keeps the index inside the history after a batched burst of updates', () => {
    const { result } = renderHook(() => useUndoRedo(0));

    // All 65 updates land in one batch, as they do on editor mount.
    act(() => {
      for (let i = 1; i <= 65; i++) result.current.setState(i);
    });

    expect(result.current.currentIndex).toBeLessThan(result.current.historyLength);
    expect(result.current.currentIndex).toBe(result.current.historyLength - 1);
  });

  it('never yields undefined when undoing after such a burst', () => {
    const { result } = renderHook(() => useUndoRedo(0));

    act(() => {
      for (let i = 1; i <= 65; i++) result.current.setState(i);
    });
    act(() => result.current.undo());

    // The reported failure: state became undefined and the editor fell back to
    // its loading placeholder with no way out.
    expect(result.current.state).toBeDefined();
    expect(typeof result.current.state).toBe('number');
  });

  it('survives repeated undo past the beginning', () => {
    const { result } = renderHook(() => useUndoRedo('a'));
    act(() => result.current.setState('b'));

    act(() => {
      result.current.undo();
      result.current.undo();
      result.current.undo();
    });

    expect(result.current.state).toBe('a');
    expect(result.current.currentIndex).toBe(0);
  });

  it('survives repeated redo past the end', () => {
    const { result } = renderHook(() => useUndoRedo('a'));
    act(() => result.current.setState('b'));

    act(() => {
      result.current.redo();
      result.current.redo();
    });

    expect(result.current.state).toBe('b');
  });

  it('drops the redo branch once a new change is made', () => {
    const { result } = renderHook(() => useUndoRedo('a'));
    act(() => result.current.setState('b'));
    act(() => result.current.setState('c'));
    act(() => result.current.undo());
    act(() => result.current.setState('d'));

    expect(result.current.state).toBe('d');
    expect(result.current.canRedo).toBe(false);
  });

  it('caps history at maxHistory while staying in range', () => {
    const { result } = renderHook(() => useUndoRedo(0, { maxHistory: 5 }));

    act(() => {
      for (let i = 1; i <= 20; i++) result.current.setState(i);
    });

    expect(result.current.historyLength).toBe(5);
    expect(result.current.currentIndex).toBe(4);
    expect(result.current.state).toBe(20);
  });

  it('reset collapses history to the new value', () => {
    const { result } = renderHook(() => useUndoRedo('a'));
    act(() => result.current.setState('b'));
    act(() => result.current.reset('fresh'));

    expect(result.current.state).toBe('fresh');
    expect(result.current.historyLength).toBe(1);
    expect(result.current.canUndo).toBe(false);
  });

  it('exposes the current value as plain state for consumers to watch', () => {
    // There is no change callback: notifying from inside a state updater fires
    // again whenever React re-invokes it.
    const { result } = renderHook(() => useUndoRedo<string>('a'));

    act(() => result.current.setState('b'));
    expect(result.current.state).toBe('b');

    act(() => result.current.undo());
    expect(result.current.state).toBe('a');
  });

  it('leaves state untouched when undo has nowhere to go', () => {
    const { result } = renderHook(() => useUndoRedo('a'));

    act(() => result.current.undo());
    expect(result.current.state).toBe('a');
    expect(result.current.historyLength).toBe(1);
  });

  it('accepts an updater function', () => {
    const { result } = renderHook(() => useUndoRedo(1));
    act(() => result.current.setState((n) => n + 1));
    expect(result.current.state).toBe(2);
  });
});
