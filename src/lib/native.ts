/**
 * Bridge to the Android wrapper (see android/app/java/.../MainActivity.java).
 * Absent in the normal browser / desktop version, so every helper degrades
 * gracefully to standard web APIs.
 */

export interface VerifQuestAndroidBridge {
  platform(): string;
  copyToClipboard(text: string): boolean;
  /** Saves a JSON backup to the phone's Downloads/VerifQuest folder. Returns the path or null. */
  exportBackup(filename: string, json: string): string | null;
}

declare global {
  interface Window {
    VerifQuestAndroid?: VerifQuestAndroidBridge;
  }
}

/** True when running inside the packaged Android app (APK). */
export function isNativeApp(): boolean {
  return typeof window !== 'undefined' && typeof window.VerifQuestAndroid === 'object' && window.VerifQuestAndroid !== null;
}

/** Copy text to the clipboard: native bridge → async Clipboard API → execCommand fallback. */
export async function copyText(text: string): Promise<boolean> {
  const bridge = typeof window !== 'undefined' ? window.VerifQuestAndroid : undefined;
  if (bridge) {
    try {
      if (bridge.copyToClipboard(text)) return true;
    } catch {
      /* fall through to web APIs */
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    /* clipboard API blocked — try the legacy path */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '0';
    ta.style.left = '0';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    ta.setSelectionRange(0, text.length);
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  } catch {
    return false;
  }
}

/** Save a backup through the Android bridge. Returns the saved path, or null if unavailable/failed. */
export function exportBackupNatively(filename: string, json: string): string | null {
  try {
    return window.VerifQuestAndroid?.exportBackup(filename, json) ?? null;
  } catch {
    return null;
  }
}
