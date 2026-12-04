// Tests for the desktop keyboard-shortcut helpers.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { checkNativeKeyTarget, listenShortcut, readDigitIndex } from '../Src/Services/KeyboardShortcuts.ts';

/** Dispatches a keydown on an element (or the window) and returns the event. */
function pressKey(key: string, target: EventTarget = window, init: KeyboardEventInit = {}): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  target.dispatchEvent(event);
  return event;
}

describe('KeyboardShortcuts', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('maps digit keys to option indexes and ignores modified keys', () => {
    expect(readDigitIndex(new KeyboardEvent('keydown', { key: '1' }))).toBe(0);
    expect(readDigitIndex(new KeyboardEvent('keydown', { key: '9' }))).toBe(8);
    expect(readDigitIndex(new KeyboardEvent('keydown', { key: '0' }))).toBeNull();
    expect(readDigitIndex(new KeyboardEvent('keydown', { key: '2', ctrlKey: true }))).toBeNull();
  });

  it('leaves keys to inputs and to focused enabled buttons', () => {
    const input = document.body.appendChild(document.createElement('input'));
    const button = document.body.appendChild(document.createElement('button'));
    const handler = vi.fn(() => true);
    const remove = listenShortcut(handler);
    pressKey('1', input);
    pressKey('Enter', button);
    expect(handler).not.toHaveBeenCalled();
    const event = pressKey('Enter', document.body);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
    remove();
    pressKey('Enter', document.body);
    expect(handler).toHaveBeenCalledTimes(1);
  });

  it('treats digits on a focused button as shortcuts', () => {
    const button = document.body.appendChild(document.createElement('button'));
    const handler = vi.fn(() => true);
    const remove = listenShortcut(handler);
    expect(pressKey('1', button).defaultPrevented).toBe(true);
    expect(handler).toHaveBeenCalledTimes(1);
    expect(checkNativeKeyTarget(new KeyboardEvent('keydown', { key: '1' }))).toBe(false);
    remove();
  });
});
