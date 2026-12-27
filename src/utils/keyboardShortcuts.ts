interface MinimalKeyboardEvent {
  target: EventTarget | null;
  metaKey?: boolean;
  ctrlKey?: boolean;
  altKey?: boolean;
  repeat?: boolean;
}

interface ElementLike {
  tagName?: string;
  isContentEditable?: boolean;
  getAttribute?: (name: string) => string | null;
  closest?: (selector: string) => unknown;
}

const EDITABLE_TAGS = new Set(['input', 'textarea', 'select']);
const INTERACTIVE_TAGS = new Set(['button', 'a', 'summary']);

export function isEditableKeyboardTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as ElementLike;
  const tag = el.tagName?.toLowerCase();
  if (tag && EDITABLE_TAGS.has(tag)) return true;
  if (el.isContentEditable) return true;
  if (typeof el.closest === 'function') {
    if (el.closest('[contenteditable="true"]')) return true;
  }
  return false;
}

export function isInteractiveControlTarget(target: EventTarget | null): boolean {
  if (!target || typeof target !== 'object') return false;
  const el = target as ElementLike;
  const tag = el.tagName?.toLowerCase();
  if (tag && INTERACTIVE_TAGS.has(tag)) return true;
  const role = typeof el.getAttribute === 'function' ? el.getAttribute('role') : null;
  if (role === 'button' || role === 'tab' || role === 'menuitem') return true;
  if (typeof el.closest === 'function') {
    if (el.closest('button, a, [role="button"], [role="tab"], [role="menuitem"]')) {
      return true;
    }
  }
  return false;
}

export function shouldHandleKeyShortcut(event: MinimalKeyboardEvent): boolean {
  if (event.metaKey || event.ctrlKey || event.altKey) return false;
  if (isEditableKeyboardTarget(event.target)) return false;
  return true;
}

export function shouldHandleSpaceShortcut(event: MinimalKeyboardEvent): boolean {
  if (event.repeat) return false;
  if (!shouldHandleKeyShortcut(event)) return false;
  if (isInteractiveControlTarget(event.target)) return false;
  return true;
}
