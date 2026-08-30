import { useCallback, useEffect, useMemo, useRef } from 'react'
import type { StudioHandle } from '../phone/StudioScene'
import {
  createLowPass,
  orientationToPhoneEuler,
  parseOrientationEvent,
  type DeviceAngles,
  type PhoneEuler,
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
 * Shared relative gyro → 3D phone mapping for same-device and remote streams.
 * Returns a stable API object (safe as a dependency).
 */
export function useGyroDrive(studioRef: React.RefObject<StudioHandle | null>): GyroDrive {
  const activeRef = useRef(false)
  const originDevice = useRef<DeviceAngles | null>(null)
  const originPhone = useRef<PhoneEuler | null>(null)
  const lpf = useRef(createLowPass())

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

  const rebase = useCallback(
    (angles?: DeviceAngles) => {
      const pose = studioRef.current?.getPose()
      if (!pose) return
      const sample = angles ?? lpf.current.value()
      if (!sample) return
      originDevice.current = { ...sample }
      originPhone.current = { ...pose.rotation }
    },
    [studioRef],
  )

  const pushAngles = useCallback(
    (raw: DeviceAngles) => {
      if (!activeRef.current) return
      const filtered = lpf.current.push(raw)
      if (!originDevice.current || !originPhone.current) {
        const pose = studioRef.current?.getPose()
        if (!pose) return
        originDevice.current = { ...filtered }
        originPhone.current = { ...pose.rotation }
        return
      }
      const next = orientationToPhoneEuler(
        filtered,
        originDevice.current,
        originPhone.current,
      )
      studioRef.current?.setGyroEuler(next.x, next.y)
    },
    [studioRef],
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
