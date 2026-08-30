/** Device orientation helpers for Phonorama gyro control. */

export type DeviceAngles = {
  alpha: number
  beta: number
  gamma: number
}

export type PhoneEuler = {
  x: number
  y: number
  z: number
}

/** Low-pass blend factor (~0.12) — higher = snappier, lower = smoother */
export const GYRO_LPF = 0.12

/**
 * Scale: degrees of device tilt → radians of 3D phone rotation.
 * Tuned so twisting a phone in hand roughly matches the on-screen product.
 */
const BETA_TO_X = 0.018
const GAMMA_TO_Y = 0.02

export const TILT_CLAMP = 1.15

export function isSecureContext(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext
}

type IOSPermission = {
  requestPermission?: () => Promise<'granted' | 'denied' | 'default'>
}

/** iOS 13+ requires a user-gesture call to DeviceOrientationEvent.requestPermission */
export async function requestOrientationPermission(): Promise<
  'granted' | 'denied' | 'unsupported'
> {
  if (typeof window === 'undefined') return 'unsupported'
  if (!isSecureContext()) return 'denied'

  const DOE = DeviceOrientationEvent as unknown as IOSPermission
  if (typeof DOE.requestPermission === 'function') {
    try {
      const result = await DOE.requestPermission()
      return result === 'granted' ? 'granted' : 'denied'
    } catch {
      return 'denied'
    }
  }
  // Non-iOS: permission is usually implicit if the event fires
  return 'granted'
}

export function createLowPass(initial?: DeviceAngles) {
  let filtered: DeviceAngles | null = initial ? { ...initial } : null

  return {
    reset(next?: DeviceAngles) {
      filtered = next ? { ...next } : null
    },
    push(raw: DeviceAngles, alpha = GYRO_LPF): DeviceAngles {
      if (!filtered) {
        filtered = { ...raw }
        return filtered
      }
      filtered = {
        alpha: filtered.alpha + (raw.alpha - filtered.alpha) * alpha,
        beta: filtered.beta + (raw.beta - filtered.beta) * alpha,
        gamma: filtered.gamma + (raw.gamma - filtered.gamma) * alpha,
      }
      return filtered
    },
    value(): DeviceAngles | null {
      return filtered
    },
  }
}

/**
 * Map device-orientation deltas onto 3D phone euler.
 * Origin = angles + phone pose at enable time (relative, not compass-north).
 * beta → tilt X, gamma → yaw Y. Absolute alpha ignored to avoid 180° jumps.
 */
export function orientationToPhoneEuler(
  current: DeviceAngles,
  originDevice: DeviceAngles,
  originPhone: PhoneEuler,
): PhoneEuler {
  const dBeta = current.beta - originDevice.beta
  const dGamma = current.gamma - originDevice.gamma
  return {
    x: clamp(originPhone.x + dBeta * BETA_TO_X, -TILT_CLAMP, TILT_CLAMP),
    y: originPhone.y + dGamma * GAMMA_TO_Y,
    z: originPhone.z,
  }
}

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v))
}

export function parseOrientationEvent(e: DeviceOrientationEvent): DeviceAngles | null {
  if (e.beta == null || e.gamma == null) return null
  return {
    alpha: e.alpha ?? 0,
    beta: e.beta,
    gamma: e.gamma,
  }
}

export function makeRoomId(): string {
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function hostPeerId(roomId: string) {
  return `phonorama-${roomId}`
}
