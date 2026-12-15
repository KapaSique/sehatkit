type DmePermission = { requestPermission?: () => Promise<'granted' | 'denied' | 'default'> };

export const motionSupported = (): boolean => typeof window !== 'undefined' && 'DeviceMotionEvent' in window;

/**
 * iOS 13+ needs an explicit permission prompt, which must be triggered by a user gesture (call from a click).
 * Other platforms grant motion access without a prompt.
 */
export async function requestMotionPermission(): Promise<boolean> {
  const DME = (typeof window !== 'undefined' ? window.DeviceMotionEvent : undefined) as unknown as
    | DmePermission
    | undefined;
  if (!DME?.requestPermission) return true;
  try {
    return (await DME.requestPermission()) === 'granted';
  } catch {
    return false;
  }
}
