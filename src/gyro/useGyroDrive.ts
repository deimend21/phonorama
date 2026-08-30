import { useCallback, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import type { StudioHandle } from '../phone/StudioScene'
import {
  createQuatLowPass,
  deviceAnglesToQuaternion,
  parseOrientationEvent,
  relativePhoneQuaternion,
  type DeviceAngles,
} from './orientation'

export type GyroDrive = {
  setActive: (on: boolean) => void
  clearOrigin: () => void
  rebase: (angles?: DeviceAngles) => void
  pushAngles: (raw: DeviceAngles) => void
  onDeviceOrientation: (e: DeviceOrientationEvent) => void
  isActive: () => boolean
}

/**
 * Relative quaternion gyro → 3D phone. No pitch clamp; follows flip / roll / yaw.
 */
export function useGyroDrive(studioRef: React.RefObject<StudioHandle | null>): GyroDrive {
  const activeRef = useRef(false)
  const originDevice = useRef<THREE.Quaternion | null>(null)
  const originPhone = useRef<THREE.Quaternion | null>(null)
  const lpf = useRef(createQuatLowPass())
  const scratchDevice = useRef(new THREE.Quaternion())
  const scratchOut = useRef(new THREE.Quaternion())

  const clearOrigin = useCallback(() => {
    originDevice.current = null
    originPhone.current = null
    lpf.current.reset()
  }, [])

  const setActive = useCallback(
    (on: boolean) => {
      activeRef.current = on
      if (!on) clearOrigin()
    },
    [clearOrigin],
  )

  const capturePhoneQuat = useCallback(() => {
    return studioRef.current?.getOrientationQuaternion() ?? null
  }, [studioRef])

  const rebase = useCallback(
    (angles?: DeviceAngles) => {
      const phoneQ = capturePhoneQuat()
      if (!phoneQ) return
      let deviceQ = lpf.current.value()
      if (angles) {
        deviceAnglesToQuaternion(angles, scratchDevice.current)
        deviceQ = lpf.current.push(scratchDevice.current, 1)
      }
      if (!deviceQ) return
      originDevice.current = deviceQ.clone()
      originPhone.current = phoneQ.clone()
    },
    [capturePhoneQuat],
  )

  const pushAngles = useCallback(
    (raw: DeviceAngles) => {
      if (!activeRef.current) return
      deviceAnglesToQuaternion(raw, scratchDevice.current)
      const filtered = lpf.current.push(scratchDevice.current)

      if (!originDevice.current || !originPhone.current) {
        const phoneQ = capturePhoneQuat()
        if (!phoneQ) return
        originDevice.current = filtered.clone()
        originPhone.current = phoneQ
        return
      }

      relativePhoneQuaternion(
        originDevice.current,
        filtered,
        originPhone.current,
        scratchOut.current,
      )
      studioRef.current?.setGyroQuaternion(scratchOut.current)
    },
    [capturePhoneQuat, studioRef],
  )

  const onDeviceOrientation = useCallback(
    (e: DeviceOrientationEvent) => {
      const parsed = parseOrientationEvent(e)
      if (parsed) pushAngles(parsed)
    },
    [pushAngles],
  )

  const isActive = useCallback(() => activeRef.current, [])

  return useMemo(
    () => ({
      setActive,
      clearOrigin,
      rebase,
      pushAngles,
      onDeviceOrientation,
      isActive,
    }),
    [setActive, clearOrigin, rebase, pushAngles, onDeviceOrientation, isActive],
  )
}

/** Attach window deviceorientation while `enabled` is true. */
export function useLocalDeviceOrientation(
  enabled: boolean,
  onOrientation: (e: DeviceOrientationEvent) => void,
) {
  const handlerRef = useRef(onOrientation)
  handlerRef.current = onOrientation

  useEffect(() => {
    if (!enabled) return
    const handler = (e: DeviceOrientationEvent) => handlerRef.current(e)
    window.addEventListener('deviceorientation', handler)
    return () => window.removeEventListener('deviceorientation', handler)
  }, [enabled])
}
