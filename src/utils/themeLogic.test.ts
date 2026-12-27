import test from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_META_COLORS,
  THEME_OPTIONS,
  getThemeLabel,
  getThemeMetaColor,
  parseThemePreference,
  resolveTheme,
} from './themeLogic';

test('parseThemePreference accepts valid options and falls back to system for invalid inputs', () => {
  assert.equal(parseThemePreference('light'), 'light');
  assert.equal(parseThemePreference('dark'), 'dark');
  assert.equal(parseThemePreference('system'), 'system');
  assert.equal(parseThemePreference(null), 'system');
  assert.equal(parseThemePreference(undefined), 'system');
  assert.equal(parseThemePreference('sepia'), 'system');
  assert.equal(parseThemePreference(42), 'system');
});

test('resolveTheme respects explicit light/dark overrides and delegates system to OS preference', () => {
  assert.equal(resolveTheme('light', true), 'light');
  assert.equal(resolveTheme('light', false), 'light');
  assert.equal(resolveTheme('dark', false), 'dark');
  assert.equal(resolveTheme('dark', true), 'dark');
  assert.equal(resolveTheme('system', true), 'dark');
  assert.equal(resolveTheme('system', false), 'light');
});

test('getThemeMetaColor and getThemeLabel return consistent Spanish labels and PWA theme colors', () => {
  assert.equal(THEME_OPTIONS.length, 3);
  assert.equal(getThemeLabel('light'), 'Claro');
  assert.equal(getThemeLabel('dark'), 'Oscuro');
  assert.equal(getThemeLabel('system'), 'Sistema');
  assert.equal(getThemeMetaColor('light'), THEME_META_COLORS.light);
  assert.equal(getThemeMetaColor('dark'), THEME_META_COLORS.dark);
  assert.notEqual(getThemeMetaColor('light'), getThemeMetaColor('dark'));
});
