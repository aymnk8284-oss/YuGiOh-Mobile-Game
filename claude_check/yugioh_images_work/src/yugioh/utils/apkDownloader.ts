// APK download helper.
// The APK is a real standalone file in public/ and is copied to dist/ by Vite.
// It is deliberately NOT embedded into the JS bundle (that made index.html ~13MB
// and caused blank screens in restricted preview webviews). The download URL is
// cache-busted with the current BUILD_ID so browsers never serve a stale APK.

import { BUILD_ID } from '../generated/buildInfo';

export const APK_FILENAME = 'YuGiOh-Duel-Master-Offline.apk';
export const APK_MIME = 'application/vnd.android.package-archive';
export const APK_URL = `./${APK_FILENAME}?v=${BUILD_ID}`;

export interface ApkAvailability {
  available: boolean;
  sizeBytes: number | null;
  checked: boolean;
  buildId: string;
}

let availabilityCache: ApkAvailability | null = null;

export async function checkApkAvailability(force = false): Promise<ApkAvailability> {
  if (availabilityCache && !force) return availabilityCache;

  try {
    const response = await fetch(APK_URL, {
      method: 'HEAD',
      cache: 'no-store',
    });
    const sizeHeader = response.headers.get('content-length');
    availabilityCache = {
      available: response.ok,
      sizeBytes: sizeHeader ? Number(sizeHeader) : null,
      checked: true,
      buildId: BUILD_ID,
    };
  } catch {
    availabilityCache = { available: false, sizeBytes: null, checked: true, buildId: BUILD_ID };
  }
  return availabilityCache;
}

export function getApkDownloadUrl(): string {
  return APK_URL;
}

export function getCurrentBuildId(): string {
  return BUILD_ID;
}

export function triggerDirectApkDownload(): boolean {
  try {
    const a = document.createElement('a');
    a.href = APK_URL;
    a.download = APK_FILENAME;
    a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      try {
        document.body.removeChild(a);
      } catch {
        /* ignore */
      }
    }, 1000);
    return true;
  } catch {
    return false;
  }
}

export async function shareApkNatively(): Promise<'shared' | 'cancelled' | 'unsupported'> {
  if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
    return 'unsupported';
  }
  try {
    const response = await fetch(APK_URL, { cache: 'no-store' });
    if (!response.ok) return 'unsupported';
    const blob = await response.blob();
    const file = new File([blob], APK_FILENAME, { type: APK_MIME });
    if (typeof navigator.canShare === 'function' && !navigator.canShare({ files: [file] })) {
      return 'unsupported';
    }
    await navigator.share({
      title: 'لعبة يوغي يو أوفلاين',
      text: `ملف تثبيت لعبة يوغي يو أوفلاين للأندرويد — Build ${BUILD_ID}`,
      files: [file],
    });
    return 'shared';
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') return 'cancelled';
    return 'unsupported';
  }
}
