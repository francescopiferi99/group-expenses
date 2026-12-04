import { useCallback, useEffect, useState } from 'react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export type DevicePlatform = 'ios' | 'android' | 'desktop';

let deferredInstallPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyListeners() {
  listeners.forEach((fn) => fn());
}

// Capture `beforeinstallprompt` at module boot so we never miss Chrome/Android's early event
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e: Event) => {
    e.preventDefault();
    deferredInstallPrompt = e as BeforeInstallPromptEvent;
    notifyListeners();
  });

  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    notifyListeners();
  });
}

export function detectDevicePlatform(): DevicePlatform {
  if (typeof navigator === 'undefined') return 'desktop';
  const ua = navigator.userAgent || '';
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (isIOS) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function checkIsStandalone(): boolean {
  if (typeof window === 'undefined') return false;
  const standaloneDisplay = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
  const iosStandalone =
    (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
  return Boolean(standaloneDisplay || iosStandalone);
}

export function usePwaInstall() {
  const [, setTick] = useState(0);
  const [isStandalone, setIsStandalone] = useState(checkIsStandalone);
  const platform = detectDevicePlatform();

  useEffect(() => {
    const sync = () => {
      setIsStandalone(checkIsStandalone());
      setTick((t) => t + 1);
    };
    listeners.add(sync);

    const media = window.matchMedia?.('(display-mode: standalone)');
    media?.addEventListener?.('change', sync);

    return () => {
      listeners.delete(sync);
      media?.removeEventListener?.('change', sync);
    };
  }, []);

  const triggerNativePrompt = useCallback(async (): Promise<'accepted' | 'dismissed' | 'unavailable'> => {
    if (!deferredInstallPrompt) return 'unavailable';
    await deferredInstallPrompt.prompt();
    const choice = await deferredInstallPrompt.userChoice;
    if (choice.outcome === 'accepted') {
      deferredInstallPrompt = null;
      notifyListeners();
    }
    return choice.outcome;
  }, []);

  return {
    isStandalone,
    platform,
    isMobile: platform === 'ios' || platform === 'android',
    canPromptNatively: Boolean(deferredInstallPrompt),
    triggerNativePrompt,
  };
}
