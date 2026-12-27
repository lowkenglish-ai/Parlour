export type PwaPlatform = 'ios' | 'android' | 'desktop';

export type PwaInstallAction = 'hidden' | 'native_prompt' | 'ios_guide' | 'manual_guide';

export interface PwaPlatformEnvironment {
  userAgent: string;
  maxTouchPoints?: number;
  isStandaloneMedia?: boolean;
  navigatorStandalone?: boolean;
}

export interface PwaPlatformInfo {
  isInstalled: boolean;
  isIOS: boolean;
  isAndroid: boolean;
  platform: PwaPlatform;
}

export function detectPwaPlatform(env: PwaPlatformEnvironment): PwaPlatformInfo {
  const ua = (env.userAgent || '').toLowerCase();
  const isInstalled = Boolean(env.isStandaloneMedia || env.navigatorStandalone === true);
  const isClassicIOS = /iphone|ipad|ipod/.test(ua);
  const isIPadOSDesktopUA = /macintosh/.test(ua) && (env.maxTouchPoints ?? 0) > 1;
  const isIOS = isClassicIOS || isIPadOSDesktopUA;
  const isAndroid = !isIOS && /android/.test(ua);

  const platform: PwaPlatform = isIOS ? 'ios' : isAndroid ? 'android' : 'desktop';

  return {
    isInstalled,
    isIOS,
    isAndroid,
    platform,
  };
}

export function resolveInstallAction(params: {
  isInstalled: boolean;
  hasDeferredPrompt: boolean;
  isIOS: boolean;
}): PwaInstallAction {
  if (params.isInstalled) {
    return 'hidden';
  }
  if (params.hasDeferredPrompt) {
    return 'native_prompt';
  }
  if (params.isIOS) {
    return 'ios_guide';
  }
  return 'manual_guide';
}

export interface PwaManifestIconSpec {
  src: string;
  sizes: string;
  type: string;
  purpose: string;
}

export interface PwaManifestValidationResult {
  valid: boolean;
  issues: string[];
}

export function validatePwaManifestSpec(manifest: {
  id?: string;
  name?: string;
  short_name?: string;
  display?: string;
  start_url?: string;
  scope?: string;
  icons?: PwaManifestIconSpec[];
}): PwaManifestValidationResult {
  const issues: string[] = [];

  if (!manifest.id) issues.push('Missing manifest id');
  if (!manifest.name) issues.push('Missing manifest name');
  if (!manifest.short_name) {
    issues.push('Missing manifest short_name');
  } else if (manifest.short_name.length > 12) {
    issues.push('manifest short_name exceeds 12 characters');
  }
  if (manifest.display !== 'standalone') issues.push('manifest display must be standalone');
  if (manifest.start_url !== '/') issues.push('manifest start_url must be /');
  if (manifest.scope !== '/') issues.push('manifest scope must be /');

  const icons = manifest.icons ?? [];
  const has192Any = icons.some((i) => i.sizes === '192x192' && i.purpose === 'any');
  const has512Any = icons.some((i) => i.sizes === '512x512' && i.purpose === 'any');
  const has512Maskable = icons.some((i) => i.sizes === '512x512' && i.purpose === 'maskable');
  const hasCombinedAnyMaskable = icons.some((i) => i.purpose.includes('any') && i.purpose.includes('maskable'));

  if (!has192Any) issues.push('Missing 192x192 any PNG icon');
  if (!has512Any) issues.push('Missing 512x512 any PNG icon');
  if (!has512Maskable) issues.push('Missing 512x512 maskable PNG icon');
  if (hasCombinedAnyMaskable) issues.push('any and maskable icon purposes must be kept separate');

  return {
    valid: issues.length === 0,
    issues,
  };
}
