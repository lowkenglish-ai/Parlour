import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isEditableKeyboardTarget,
  isInteractiveControlTarget,
  shouldHandleKeyShortcut,
  shouldHandleSpaceShortcut,
} from './keyboardShortcuts';

test('isEditableKeyboardTarget detects inputs, textareas, selects, and contenteditable', () => {
  assert.equal(isEditableKeyboardTarget({ tagName: 'INPUT' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'textarea' } as unknown as EventTarget), true);
  assert.equal(isEditableKeyboardTarget({ tagName: 'SELECT' } as unknown as EventTarget), true);
  assert.equal(
    isEditableKeyboardTarget({ tagName: 'DIV', isContentEditable: true } as unknown as EventTarget),
    true,
  );
  assert.equal(isEditableKeyboardTarget({ tagName: 'DIV' } as unknown as EventTarget), false);
});

test('isInteractiveControlTarget detects buttons, links, and role=button elements', () => {
  assert.equal(isInteractiveControlTarget({ tagName: 'BUTTON' } as unknown as EventTarget), true);
  assert.equal(isInteractiveControlTarget({ tagName: 'A' } as unknown as EventTarget), true);
  assert.equal(
    isInteractiveControlTarget({
      tagName: 'DIV',
      getAttribute: (name: string) => (name === 'role' ? 'button' : null),
    } as unknown as EventTarget),
    true,
  );
  assert.equal(isInteractiveControlTarget({ tagName: 'BODY' } as unknown as EventTarget), false);
});

test('shouldHandleKeyShortcut respects modifier keys and editable targets', () => {
  assert.equal(
    shouldHandleKeyShortcut({ target: { tagName: 'BODY' } as unknown as EventTarget }),
    true,
  );
  assert.equal(
    shouldHandleKeyShortcut({
      target: { tagName: 'BODY' } as unknown as EventTarget,
      metaKey: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleKeyShortcut({ target: { tagName: 'INPUT' } as unknown as EventTarget }),
    false,
  );
});

test('shouldHandleSpaceShortcut blocks repeats and focused interactive controls', () => {
  assert.equal(
    shouldHandleSpaceShortcut({ target: { tagName: 'BODY' } as unknown as EventTarget }),
    true,
  );
  assert.equal(
    shouldHandleSpaceShortcut({
      target: { tagName: 'BODY' } as unknown as EventTarget,
      repeat: true,
    }),
    false,
  );
  assert.equal(
    shouldHandleSpaceShortcut({ target: { tagName: 'BUTTON' } as unknown as EventTarget }),
    false,
  );
});
