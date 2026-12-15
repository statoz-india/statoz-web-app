/** A Google account photo (`lh3.googleusercontent.com` and the like), which the app never shows. */
export function isGooglePhoto(url: string): boolean {
  try {
    return /(^|\.)googleusercontent\.com$/.test(new URL(url).hostname);
  } catch {
    return false;
  }
}
