import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectPwaPlatform,
  resolveInstallAction,
  validatePwaManifestSpec,
} from './pwaInstallLogic.ts';

test('detectPwaPlatform identifies standalone, iOS, iPadOS, Android, and desktop accurately', () => {
  const iphone = detectPwaPlatform({
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1',
  });
  assert.equal(iphone.platform, 'ios');
  assert.equal(iphone.isIOS, true);
  assert.equal(iphone.isInstalled, false);

  const ipadDesktopUA = detectPwaPlatform({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15',
    maxTouchPoints: 5,
  });
  assert.equal(ipadDesktopUA.platform, 'ios');
  assert.equal(ipadDesktopUA.isIOS, true);

  const android = detectPwaPlatform({
    userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/124.0.0.0 Mobile',
  });
  assert.equal(android.platform, 'android');
  assert.equal(android.isAndroid, true);

  const standalone = detectPwaPlatform({
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/124.0.0.0',
    isStandaloneMedia: true,
  });
  assert.equal(standalone.isInstalled, true);
  assert.equal(standalone.platform, 'desktop');
});

test('resolveInstallAction hides button in standalone mode and picks right install flow', () => {
  assert.equal(
    resolveInstallAction({ isInstalled: true, hasDeferredPrompt: true, isIOS: false }),
    'hidden',
  );
  assert.equal(
    resolveInstallAction({ isInstalled: false, hasDeferredPrompt: true, isIOS: false }),
    'native_prompt',
  );
  assert.equal(
    resolveInstallAction({ isInstalled: false, hasDeferredPrompt: false, isIOS: true }),
    'ios_guide',
  );
  assert.equal(
    resolveInstallAction({ isInstalled: false, hasDeferredPrompt: false, isIOS: false }),
    'manual_guide',
  );
});

test('validatePwaManifestSpec enforces Parlour PWA compliance rules', () => {
  const validResult = validatePwaManifestSpec({
    id: '/',
    name: 'Parlour — Pronunciación en Inglés',
    short_name: 'Parlour',
    display: 'standalone',
    start_url: '/',
    scope: '/',
    icons: [
      { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  });
  assert.equal(validResult.valid, true);
  assert.deepEqual(validResult.issues, []);

  const invalidResult = validatePwaManifestSpec({
    name: 'Parlour',
    short_name: 'Parlour Super Long Name',
    display: 'browser',
    icons: [{ src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }],
  });
  assert.equal(invalidResult.valid, false);
  assert.ok(invalidResult.issues.length >= 4);
});
