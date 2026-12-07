import { useCallback, useEffect, useRef, useState } from 'react';

/** How long a toast stays up. Long enough to read, short enough not to nag. */
const TOAST_MS = 1800;

export type Toast = {
  /** Null when nothing is showing. */
  message: string | null;
  show: (message: string) => void;
  hide: () => void;
};

/**
 * Brief confirmation for an action whose result is otherwise invisible — a
 * coordinate copied to the clipboard, for instance.
 *
 * Deliberately not a dialog: a dialog would need dismissing, and this is only
 * confirming something the surveyor already knows they asked for.
 */
export function useToast(): Toast {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clear = () => {
    if (timer.current !== null) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => clear, []);

  const show = useCallback((next: string) => {
    clear();
    setMessage(next);
    timer.current = setTimeout(() => setMessage(null), TOAST_MS);
  }, []);

  const hide = useCallback(() => {
    clear();
    setMessage(null);
  }, []);

  return { message, show, hide };
}
