import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPublicShareUrl,
  getSupportButtonLabel,
  getValidSupportLinks,
  isValidSupportUrl,
} from './supportLogic';

test('isValidSupportUrl allows http/https URLs with real hostnames and rejects unsafe or empty values', () => {
  assert.equal(isValidSupportUrl('https://ko-fi.com/lowkenglish'), true);
  assert.equal(isValidSupportUrl('https://cafecito.app/lowk-english1'), true);
  assert.equal(isValidSupportUrl('https://buymeacoffee.com/parlour'), true);
  assert.equal(isValidSupportUrl('http://cafecito.app/ejemplo'), true);

  assert.equal(isValidSupportUrl(''), false);
  assert.equal(isValidSupportUrl('   '), false);
  assert.equal(isValidSupportUrl('javascript:alert(1)'), false);
  assert.equal(isValidSupportUrl('mailto:test@example.com'), false);
  assert.equal(isValidSupportUrl('https://localhost'), false);
  assert.equal(isValidSupportUrl('not-a-url'), false);
});

test('getSupportButtonLabel formats platform label cleanly with fallback', () => {
  assert.equal(getSupportButtonLabel(''), 'Apoyar el proyecto');
  assert.equal(getSupportButtonLabel('   '), 'Apoyar el proyecto');
  assert.equal(getSupportButtonLabel(undefined), 'Apoyar el proyecto');
  assert.equal(getSupportButtonLabel('Ko-fi'), 'Apoyar en Ko-fi');
  assert.equal(getSupportButtonLabel('Cafecito'), 'Apoyar en Cafecito');
  assert.equal(getSupportButtonLabel('Mercado Pago'), 'Apoyar en Mercado Pago');
});

test('getValidSupportLinks filters unsafe/empty URLs and trims fields', () => {
  const result = getValidSupportLinks([
    { id: 'kofi', url: '  https://ko-fi.com/lowkenglish/goal?g=0  ', platformLabel: ' Ko-fi ' },
    { id: 'bad', url: 'javascript:alert(1)', platformLabel: 'Bad' },
    { id: 'empty', url: '   ', platformLabel: 'Empty' },
    { id: 'cafecito', url: 'https://cafecito.app/lowk-english1', platformLabel: 'Cafecito' },
  ]);

  assert.deepEqual(result, [
    { id: 'kofi', url: 'https://ko-fi.com/lowkenglish/goal?g=0', platformLabel: 'Ko-fi' },
    { id: 'cafecito', url: 'https://cafecito.app/lowk-english1', platformLabel: 'Cafecito' },
  ]);
});

test('buildPublicShareUrl normalizes origin trailing slashes and path leading slash', () => {
  assert.equal(
    buildPublicShareUrl('https://parlour.app/', '/'),
    'https://parlour.app/',
  );
  assert.equal(
    buildPublicShareUrl('https://parlour.app', 'index.html'),
    'https://parlour.app/index.html',
  );
});
