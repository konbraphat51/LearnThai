/**
 * Window-level keyboard shortcuts for desktop use (answer with digits, replay with Space, continue with Enter).
 */

/** Handler that returns true when it consumed the key. */
export type ShortcutHandler = (event: KeyboardEvent) => boolean;

/** Whether the key event comes from a control that handles keys natively (inputs, focused buttons). */
export function checkNativeKeyTarget(event: KeyboardEvent): boolean {
  const target = event.target as HTMLElement | null;
  if (!target) return false;
  if (target.isContentEditable || ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return true;
  return (event.key === 'Enter' || event.key === ' ') && (target.tagName === 'BUTTON' || target.tagName === 'A') && !(target as HTMLButtonElement).disabled;
}

/** Maps a digit key ("1".."9") to a zero-based index, or null. */
export function readDigitIndex(event: KeyboardEvent): number | null {
  if (event.ctrlKey || event.metaKey || event.altKey) return null;
  return /^[1-9]$/.test(event.key) ? Number(event.key) - 1 : null;
}

/** Registers a keydown handler on the window and returns a function that removes it. */
export function listenShortcut(handler: ShortcutHandler): () => void {
  const listener = (event: KeyboardEvent): void => {
    if (event.repeat || event.isComposing || checkNativeKeyTarget(event)) return;
    if (handler(event)) event.preventDefault();
  };
  window.addEventListener('keydown', listener);
  return () => window.removeEventListener('keydown', listener);
}
