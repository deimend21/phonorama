/** Device orientation helpers for Phonorama gyro control. */

import * as THREE from 'three'

export type DeviceAngles = {
  alpha: number
  beta: number
  gamma: number
  /** Screen orientation in degrees (0 / 90 / -90 / 180), portrait = 0. */
  orient?: number
}

export type PhoneEuler = {
  x: number
  y: number
  z: number
}

/** Low-pass blend factor (~0.12) — higher = snappier, lower = smoother */
export const GYRO_LPF = 0.12

const _zee = new THREE.Vector3(0, 0, 1)
const _qScreen = new THREE.Quaternion()
const _qModelAxisRemap = new THREE.Quaternion().setFromAxisAngle(
  new THREE.Vector3(1, 0, 0),
  -Math.PI / 2,
)
const _qModelAxisRemapInv = _qModelAxisRemap.clone().invert()

/**
 * Convert DeviceOrientation angles (degrees) to a quaternion for our phone mesh.
 *
 * Base Tait–Bryan match Three.js / W3C: beta→X, alpha→Y, gamma→Z, order YXZ.
 *
 * Three.js DeviceOrientationControls targets a *camera looking out the back*
 * of the device and therefore uses (beta, alpha, −gamma) plus a −90° X fix.
 * Our iPhone GLB is authored so the *screen faces the viewer* (+Z after the
 * model's π Y flip). Viewed from the front, left/right are mirrored vs that
 * camera-through-the-back convention — so we keep beta→X (pitch already
 * matches on device) and flip the other two: (beta, −alpha, +gamma).
 */
export function deviceAnglesToQuaternion(
  angles: DeviceAngles,
  out = new THREE.Quaternion(),
): THREE.Quaternion {
  const euler = new THREE.Euler(
    THREE.MathUtils.degToRad(angles.beta),
    THREE.MathUtils.degToRad(-angles.alpha),
    THREE.MathUtils.degToRad(angles.gamma),
    'YXZ',
  )
  out.setFromEuler(euler)

  const orientDeg = angles.orient ?? 0
  if (orientDeg !== 0) {
    out.multiply(
      _qScreen.setFromAxisAngle(_zee, -THREE.MathUtils.degToRad(orientDeg)),
    )
  }
  return out
}

/**
 * Relative device motion applied on top of the phone pose at enable time.
 * The device's observed yaw/roll basis is rotated 90° around local X relative
 * to the screen-facing GLB basis. Conjugating the relative rotation remaps
 * device +Y→model −Z and device +Z→model +Y while keeping pitch on +X.
 *
 * phone = originPhone * basis * inv(originDevice) * currentDevice * inv(basis)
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
  // Exchange local yaw / screen-normal roll without swapping raw Euler channels.
  out.premultiply(_qModelAxisRemap).multiply(_qModelAxisRemapInv)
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
    orient: readScreenOrientationDeg(),
  }
}

/** Portrait-friendly screen angle for DeviceOrientation screen correction. */
export function readScreenOrientationDeg(): number {
  if (typeof window === 'undefined') return 0
  const so = window.screen?.orientation?.angle
  if (typeof so === 'number' && Number.isFinite(so)) return so
  const legacy = (window as unknown as { orientation?: number }).orientation
  if (typeof legacy === 'number' && Number.isFinite(legacy)) return legacy
  return 0
}

export function makeRoomId(): string {
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

export function hostPeerId(roomId: string) {
  return `phonorama-${roomId}`
}
