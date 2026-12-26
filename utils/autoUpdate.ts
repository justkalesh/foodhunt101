/**
 * Moves an open app to a new release by itself.
 *
 * The service worker saves the app on the device and fetches new releases in the background,
 * but the page on screen stays on the old one until it reloads. Old pages can break when the
 * database has moved on, so reload once the new release is ready and nobody is in the middle
 * of something.
 */

const CHECK_EVERY = 30 * 60 * 1000;
const RELOADED_AT = 'fh_reloaded_at';

/** Reload, but never twice within 30 seconds, so a fault can't cause a loop */
export const reloadOnce = (): boolean => {
  try {
    if (Date.now() - Number(sessionStorage.getItem(RELOADED_AT) || 0) < 30000) return false;
    sessionStorage.setItem(RELOADED_AT, String(Date.now()));
  } catch { return false; } // storage blocked, so a loop couldn't be noticed
  window.location.reload();
  return true;
};

/** Something on screen would be lost: typed text, an open dialog, ticked dishes or a save in progress */
const inUse = () =>
  !!document.querySelector('[role="dialog"], [aria-busy="true"], .dish input:checked')
  || !!document.activeElement?.matches('input:not([type="range"]):not([type="checkbox"]), textarea')
  || Array.from(document.querySelectorAll<HTMLInputElement>('input, textarea'))
    .some(el => !['range', 'checkbox', 'radio', 'file', 'hidden'].includes(el.type) && el.value.trim() !== '');

export const startAutoUpdate = () => {
  const sw = navigator.serviceWorker;
  if (!sw) return;

  // On a first visit the page is already the newest version, so there's nothing to reload for
  let hadOne = !!sw.controller;
  let waiting = false;
  sw.addEventListener('controllerchange', () => {
    if (!hadOne) { hadOne = true; return; }
    if (waiting) return;
    waiting = true;
    const tryNow = () => { if (!inUse() && reloadOnce()) clearInterval(timer); };
    const timer = setInterval(tryNow, 3000);
    tryNow();
  });

  // Browsers look for a new release when a page loads. The installed app can stay open for days,
  // so look again when someone comes back to it.
  let checked = Date.now();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - checked < CHECK_EVERY) return;
    checked = Date.now();
    sw.getRegistration().then(r => r?.update()).catch(() => { /* offline: try again next time */ });
  });
};
