/**
 * Subtle tactile haptic feedback helper for supported mobile devices.
 * Silently no-ops on desktop browsers or devices without vibration API.
 */
export function triggerHaptic(pattern: number | number[] = 30): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore vibration errors (e.g., user hasn't interacted yet)
  }
}
