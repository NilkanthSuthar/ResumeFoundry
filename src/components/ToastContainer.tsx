'use client';

import Toast, { ToastType } from './Toast';

export interface ToastRecord {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContainerProps {
  toasts: ToastRecord[];
  onDismiss: (id: string) => void;
}

/**
 * Stacks toasts bottom-right.
 *
 * Each Toast positions itself `fixed bottom-4 right-4`, so rendering several
 * at once piled them on the same spot and only the last was legible. Here the
 * container owns the position and the toasts flow inside it.
 */
export default function ToastContainer({ toasts, onDismiss }: ToastContainerProps) {
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[100] flex flex-col-reverse gap-2 pointer-events-none">
      {toasts.map((toast) => (
        <div key={toast.id} className="relative pointer-events-auto">
          <Toast
            message={toast.message}
            type={toast.type}
            onClose={() => onDismiss(toast.id)}
            positioned={false}
          />
        </div>
      ))}
    </div>
  );
}
