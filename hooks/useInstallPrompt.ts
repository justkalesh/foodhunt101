import { useState, useEffect, useCallback } from 'react';

const DISMISS_KEY = 'fh_install_dismissed_at';
const INSTALLED_KEY = 'fh_installed';
const DISMISS_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // ask again after 7 days
const MANUAL_AFTER_MS = 4000;

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string | null) => {
  try { value === null ? localStorage.removeItem(key) : localStorage.setItem(key, value); } catch { /* storage blocked */ }
};

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
const isNativeApp = () => !!(window as any).Capacitor?.isNativePlatform?.();
// iPads say they are Macs, but Macs have no touch screen
const isIOS = /iPhone|iPad|iPod/i.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const isAndroid = /Android/i.test(navigator.userAgent);
// Browsers inside other apps can't install anything
const isInsideApp = /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|Snapchat|; wv\)/i.test(navigator.userAgent);

/**
 * button: the browser can install it for us
 * ios / android: show the steps, because the browser has no install button we can call
 * open: they are inside another app's browser and have to leave it first
 */
export type InstallWay = 'button' | 'ios' | 'android' | 'open';

// The browser offers the install once, often before React has started, so listen from the moment this file loads
let offer: any = null;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach(f => f());

window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  offer = e;
  write(INSTALLED_KEY, null); // only offered when it isn't installed
  tell();
});
window.addEventListener('appinstalled', () => {
  offer = null;
  write(INSTALLED_KEY, 'true');
  tell();
});

export function useInstallPrompt() {
  const [, refresh] = useState(0);
  const [waited, setWaited] = useState(false);

  useEffect(() => {
    if (isStandalone()) write(INSTALLED_KEY, 'true'); // so the browser version knows too
    const update = () => refresh(n => n + 1);
    listeners.add(update);
    const timer = setTimeout(() => setWaited(true), MANUAL_AFTER_MS);
    return () => { listeners.delete(update); clearTimeout(timer); };
  }, []);

  const dismiss = useCallback(() => {
    write(DISMISS_KEY, String(Date.now()));
    tell();
  }, []);

  const install = useCallback(async () => {
    const prompt = offer;
    offer = null; // each offer works once
    try {
      prompt?.prompt();
      if ((await prompt?.userChoice)?.outcome === 'accepted') write(INSTALLED_KEY, 'true');
      else write(DISMISS_KEY, String(Date.now()));
    } catch { write(DISMISS_KEY, String(Date.now())); }
    tell();
  }, []);

  const dismissedAt = Number(read(DISMISS_KEY));
  const snoozed = !!dismissedAt && Date.now() - dismissedAt < DISMISS_DURATION_MS;

  let way: InstallWay | null = null;
  if (!isStandalone() && !isNativeApp() && !snoozed) {
    if (offer) way = 'button';
    else if (read(INSTALLED_KEY)) way = null;
    else if (isInsideApp && (isIOS || isAndroid)) way = 'open';
    else if (isIOS) way = 'ios';
    else if (isAndroid && waited) way = 'android'; // gave the browser time to make its own offer
  }
  return { way, isIOS, install, dismiss };
}
