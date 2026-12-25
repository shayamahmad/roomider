'use client';

import { useEffect } from 'react';

const KEY = 'roomider_stale_reload_at';
const MIN_GAP_MS = 15_000;

function isStaleActionError(reason: unknown): boolean {
  if (!reason || typeof reason !== 'object') return false;
  const e = reason as { name?: unknown; message?: unknown };
  return (
    e.name === 'UnrecognizedActionError' ||
    (typeof e.message === 'string' &&
      (e.message.includes('was not found on the server') || e.message.includes('Failed to find Server Action')))
  );
}

/**
 * After a new deployment (or a dev-server restart), a tab that was already open still runs
 * the old page code, and its calls to the server fail with "Server Action ... was not found".
 * Reload once so the tab picks up the current version. Never reloads twice within 15 seconds.
 */
export default function StaleVersionReload() {
  useEffect(() => {
    const onRejection = (event: PromiseRejectionEvent) => {
      if (!isStaleActionError(event.reason)) return;
      const last = Number(sessionStorage.getItem(KEY) ?? 0);
      if (Date.now() - last < MIN_GAP_MS) return; // avoid a reload loop
      event.preventDefault();
      sessionStorage.setItem(KEY, String(Date.now()));
      window.location.reload();
    };
    window.addEventListener('unhandledrejection', onRejection);
    return () => window.removeEventListener('unhandledrejection', onRejection);
  }, []);

  return null;
}
