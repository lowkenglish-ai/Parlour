import { useCallback, useEffect, useState } from 'react';
import {
  detectPwaPlatform,
  resolveInstallAction,
  type PwaInstallAction,
  type PwaPlatform,
} from '../utils/pwaInstallLogic';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface UsePWAInstallResult {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  platform: PwaPlatform;
  installAction: PwaInstallAction;
  install: () => Promise<boolean>;
}

export function usePWAInstall(): UsePWAInstallResult {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [platform, setPlatform] = useState<PwaPlatform>('desktop');

  useEffect(() => {
    const mediaQuery = window.matchMedia('(display-mode: standalone)');

    const syncPlatformState = () => {
      const info = detectPwaPlatform({
        userAgent: window.navigator.userAgent,
        maxTouchPoints: window.navigator.maxTouchPoints,
        isStandaloneMedia: mediaQuery.matches,
        navigatorStandalone: (window.navigator as unknown as { standalone?: boolean }).standalone,
      });
      setIsInstalled(info.isInstalled);
      setIsIOS(info.isIOS);
      setPlatform(info.platform);
    };

    syncPlatformState();

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    mediaQuery.addEventListener?.('change', syncPlatformState);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      mediaQuery.removeEventListener?.('change', syncPlatformState);
    };
  }, []);

  const install = useCallback(async () => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      setIsInstalled(true);
      setDeferredPrompt(null);
      return true;
    }
    return false;
  }, [deferredPrompt]);

  const installAction = resolveInstallAction({
    isInstalled,
    hasDeferredPrompt: Boolean(deferredPrompt),
    isIOS,
  });

  return {
    isInstallable: Boolean(deferredPrompt),
    isInstalled,
    isIOS,
    platform,
    installAction,
    install,
  };
}
