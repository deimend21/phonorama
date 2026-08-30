/** Device orientation helpers for Phonorama gyro control. */

import * as THREE from 'three'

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
 * Convert DeviceOrientation angles (degrees) to a quaternion.
 * Uses the W3C / Three.js YXZ convention: beta→X, alpha→Y, -gamma→Z.
 * Full SO(3) — no pitch clamp; handles flip / upside-down.
 */
export function deviceAnglesToQuaternion(
  angles: DeviceAngles,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(angles.beta),
    THREE.MathUtils.degToRad(angles.alpha),
    THREE.MathUtils.degToRad(-angles.gamma),
    'YXZ',
  )
  return out.setFromEuler(euler)
}

/**
 * Relative device motion applied on top of the phone pose at enable time.
 * phone = originPhone * inv(originDevice) * currentDevice
 * Avoids compass-north jump at enable and beta/gamma wrap fold from raw euler deltas.
 */
export function relativePhoneQuaternion(
  originDevice: THREE.Quaternion,
  currentDevice: THREE.Quaternion,
  originPhone: THREE.Quaternion,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  // out = inv(originDevice) * currentDevice
  out.copy(originDevice).invert().multiply(currentDevice)
  // out = originPhone * out
  return out.premultiply(originPhone)
}

export function eulerToQuaternion(
  e: PhoneEuler,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  return out.setFromEuler(new THREE.Euler(e.x, e.y, e.z, 'XYZ'))
}

export function quaternionToEuler(
  q: THREE.Quaternion,
  out: PhoneEuler = { x: 0, y: 0, z: 0 },
): PhoneEuler {
  const euler = new THREE.Euler().setFromQuaternion(q, 'XYZ')
  out.x = euler.x
  out.y = euler.y
  out.z = euler.z
  return out
}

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
  return 'granted'
}

/**
 * Low-pass on the device quaternion (slerp), not on raw alpha/beta/gamma,
 * so wrap discontinuities do not yank the phone.
 */
export function createQuatLowPass(initial?: THREE.Quaternion) {
  let filtered: THREE.Quaternion | null = initial ? initial.clone() : null
  const scratch = new THREE.Quaternion()

  return {
    reset(next?: THREE.Quaternion) {
      filtered = next ? next.clone() : null
    },
    push(raw: THREE.Quaternion, alpha = GYRO_LPF): THREE.Quaternion {
      if (!filtered) {
        filtered = raw.clone()
        return filtered
      }
      // Prefer shortest-arc slerp
      if (filtered.dot(raw) < 0) {
        scratch.set(-raw.x, -raw.y, -raw.z, -raw.w)
        filtered.slerp(scratch, alpha)
      } else {
        filtered.slerp(raw, alpha)
      }
      return filtered
    },
    value(): THREE.Quaternion | null {
      return filtered
    },
  }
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
