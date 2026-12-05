import type { CropRect } from '../export/cropFrame'
import { getVideo, loadTextureFromUrl, createPlaceholderTexture } from './texture'
import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react'
import * as THREE from 'three'
import { exportPng, exportVideo } from '../export/media'
import type { SavedViewPose } from '../views/storage'
import { IPhone } from './IPhone'
import { PHONE } from './dimensions'
import { paintTextLayer, type TextItem } from '../text/layer'
import type { DualLayout } from '../views/slots'

export type ViewportBounds = { left: number; top: number; right: number; bottom: number; width: number; height: number }

export type StudioHandle = {
  resetCamera: () => void
  /** Snap one phone rotation axis to 0 (radians) for straightening. */
  snapAxis: (axis: 'x' | 'y' | 'z') => void
  getPose: () => SavedViewPose
  /** Current phone orientation as quaternion (preferred for gyro rebase). */
  getOrientationQuaternion: () => THREE.Quaternion
  /** Restore a saved pose with a short ease (~300ms). */
  applyPose: (pose: SavedViewPose, durationMs?: number) => void
  /**
   * Apply gyro-driven orientation (full SO(3) quaternion).
   * Skipped while the user is actively dragging so mouse can briefly override.
   */
  setGyroQuaternion: (q: THREE.Quaternion) => void
  /** True while pointer drag is rotating/panning the phone. */
  isDragging: () => boolean
  /**
   * Swap the screen image. `disposePrevious` defaults to false because a
   * texture may still belong to another view slot.
   */
  setScreenTexture: (tex: THREE.Texture, options?: { disposePrevious?: boolean }) => void
  /** Texture currently on the phone (owned by a view slot, never disposed here). */
  getScreenTexture: () => THREE.Texture | null
  /** Texture on secondary phone (when dual phone mode is enabled). */
  setScreenTexture2: (tex: THREE.Texture | null, options?: { disposePrevious?: boolean }) => void
  getScreenTexture2: () => THREE.Texture | null
  /** Bundled sample texture — the fallback for a slot without an import. */
  getDefaultTexture: () => THREE.Texture | null
  /** Small JPEG data URL of the live canvas, used for view thumbnails. */
  captureThumbnail: (maxWidth?: number) => string | null
  exportPng: (opts: {
    transparent: boolean
    solidColor: string
    bgGradient?: string | null
    bgImageUrl?: string | null
    bgImageMode?: 'contain-over-blur' | 'blur-fill'
    bgBlurStrength?: number
    cropRect?: { x: number; y: number; width: number; height: number }
    outputWidth: number
    outputHeight: number
    textItems?: TextItem[]
    filename?: string
  }) => Promise<void>
  exportVideo: (
    onProgress: (t: number) => void,
    textItems?: TextItem[],
    bgImageUrl?: string | null,
    motion?: 'fixed' | 'rotate',
    audio?: boolean,
    frame?: { cropRect: CropRect; width: number; height: number },
    bgImageMode?: 'contain-over-blur' | 'blur-fill',
    bgBlurStrength?: number,
  ) => Promise<void>
  /** Projected phone bounds in CSS pixels relative to the WebGL canvas. */
  getPhoneViewportBounds: () => ViewportBounds | null
  getPhoneGroup: () => THREE.Group | null
}

type Props = {
  bgColor: string
  recording: boolean
  /** Custom backdrop image URL — the 3D scene renders transparent above it. */
  bgImageUrl?: string | null
  /** Optional CSS linear gradient — the 3D scene renders transparent above it. */
  bgGradient?: string | null
  /** Fires when a rotate/pan drag ends (for gyro origin rebase). */
  onOrbitDragEnd?: () => void
  onReady?: () => void
  /** Hide the floor/shadow receiver so App Store artwork keeps one flat background. */
  flatBackdrop?: boolean
  /** Additional composition-only offset for marketing layouts; does not alter saved pan. */
  compositionOffset?: { x: number; y: number }
  transparentPreview?: boolean
  phoneCount?: 1 | 2
  dualLayout?: DualLayout
  dualScale?: number
  dualSpacing?: number
  isWidePreset?: boolean
  onScreenClick?: (phoneIndex: 1 | 2) => void
}

export const DUAL_CONFIGS: Record<
  DualLayout,
  {
    scale: number
    phone1: { position: [number, number, number]; rotation: [number, number, number] }
    phone2: { position: [number, number, number]; rotation: [number, number, number] }
  }
> = {
  // 1. shots.so phone-preset-2-0 (并排平齐)
  'side-by-side': {
    scale: 0.78,
    phone1: { position: [-0.38, 0, 0], rotation: [0, 0, 0] },
    phone2: { position: [0.38, 0, 0], rotation: [0, 0, 0] },
  },
  // 2. shots.so phone-preset-2-2 (错落高低: 节奏动感)
  staggered: {
    scale: 0.78,
    phone1: { position: [-0.38, -0.09, 0], rotation: [0, 0, 0] },
    phone2: { position: [0.38, 0.09, 0], rotation: [0, 0, 0] },
  },
  // 3. shots.so phone-preset-2-3 (紧凑层叠: 主辅层次)
  overlap: {
    scale: 0.82,
    phone1: { position: [-0.22, -0.06, 0.10], rotation: [0, 0.06, -0.03] },
    phone2: { position: [0.22, 0.06, -0.10], rotation: [0, -0.06, 0.03] },
  },
  // 4. shots.so phone-preset-2-4 (V形外倾: 舒展对称)
  tilted: {
    scale: 0.78,
    phone1: { position: [-0.35, 0, 0], rotation: [0, 0, 0.17] },
    phone2: { position: [0.35, 0, 0], rotation: [0, 0, -0.17] },
  },
  // 5. shots.so phone-preset-2-5 (同向微倾: 悬浮飘逸)
  parallel: {
    scale: 0.78,
    phone1: { position: [-0.32, -0.08, 0], rotation: [0, 0, 0.24] },
    phone2: { position: [0.32, 0.08, 0], rotation: [0, 0, 0.24] },
  },
  // 6. shots.so 3D立体对倾 (3D空间景深)
  perspective: {
    scale: 0.80,
    phone1: { position: [-0.38, 0, 0.05], rotation: [0, 0.32, -0.06] },
    phone2: { position: [0.38, 0, -0.05], rotation: [0, -0.32, 0.06] },
  },
}

/** Default hero pose: 3/4 view, slightly above */
export const DEFAULT_POSE = {
  rotation: { x: -0.28, y: 0.52, z: 0 },
  // Tuned so the phone keeps breathing room inside the crop frame after the
  // frame shrank to guarantee half-height vertical travel (cropFrame.ts).
  distance: 4.15,
  pan: { x: 0, y: 0 },
}

const DEFAULT_EULER = new THREE.Euler(
  DEFAULT_POSE.rotation.x,
  DEFAULT_POSE.rotation.y,
  DEFAULT_POSE.rotation.z,
  'XYZ',
)

// Leave breathing room around the phone in the centered portrait composition.
const ZOOM = { min: 1.6, max: 6.2, default: DEFAULT_POSE.distance }

type PoseAnim = {
  fromQ: THREE.Quaternion
  toQ: THREE.Quaternion
  fromDist: number
  toDist: number
  fromPan: { x: number; y: number }
  toPan: { x: number; y: number }
  startMs: number
  durationMs: number
}

function quatFromEulerValues(x: number, y: number, z: number, out: THREE.Quaternion) {
  return out.setFromEuler(new THREE.Euler(x, y, z, 'XYZ'))
}

function eulerValuesFromQuat(q: THREE.Quaternion) {
  const e = new THREE.Euler().setFromQuaternion(q, 'XYZ')
  return { x: e.x, y: e.y, z: e.z }
}

export const StudioScene = forwardRef<StudioHandle, Props>(function StudioScene(
  {
    bgColor,
    recording,
    bgImageUrl = null,
    bgGradient = null,
    onOrbitDragEnd,
    onReady,
    transparentPreview = false,
    flatBackdrop = false,
    compositionOffset = { x: 0, y: 0 },
    phoneCount = 1,
    dualLayout = 'side-by-side',
    dualScale = 1.0,
    dualSpacing = 1.0,
    isWidePreset = true,
    onScreenClick,
  },
  ref,
) {
  const phoneRef = useRef<THREE.Group>(null)
  const pivotRef = useRef<THREE.Group>(null)
  const { gl, scene, camera } = useThree()
  const [screenTexture, setScreenTexture] = useState<THREE.Texture | null>(null)
  const [screenTexture2, setScreenTexture2] = useState<THREE.Texture | null>(null)
  const [loadError, setLoadError] = useState<Error | null>(null)
  /** The bundled sample: shared fallback for every slot without an import. */
  const defaultTexture = useRef<THREE.Texture | null>(null)
  const placeholderTexture2 = useMemo(
    () => createPlaceholderTexture('点击添加素材', '手机 2 素材'),
    [],
  )

  useEffect(() => {
    return () => {
      placeholderTexture2.dispose()
    }
  }, [placeholderTexture2])

  useEffect(() => { if (screenTexture) onReady?.() }, [screenTexture, onReady])

  /** Primary orientation — quaternion avoids gimbal lock / Euler wrap snaps. */
  const orient = useRef(new THREE.Quaternion().setFromEuler(DEFAULT_EULER))
  const targetOrient = useRef(new THREE.Quaternion().setFromEuler(DEFAULT_EULER))
  const spinVel = useRef(new THREE.Vector3(0, 0, 0)) // camera-space rad/frame approx
  const distance = useRef(ZOOM.default)
  const targetDistance = useRef(ZOOM.default)
  const dragging = useRef(false)
  const last = useRef({ x: 0, y: 0 })
  const spaceDown = useRef(false)
  const shiftDown = useRef(false)
  const pan = useRef({ x: 0, y: 0 })
  const targetPan = useRef({ x: 0, y: 0 })
  const poseAnim = useRef<PoseAnim | null>(null)
  const onDragEndRef = useRef(onOrbitDragEnd)
  onDragEndRef.current = onOrbitDragEnd

  const scratchEuler = useRef(new THREE.Euler())
  const scratchQ = useRef(new THREE.Quaternion())
  const axisX = useRef(new THREE.Vector3(1, 0, 0))
  const axisY = useRef(new THREE.Vector3(0, 1, 0))
  const axisZ = useRef(new THREE.Vector3(0, 0, 1))

  useEffect(() => {
    let cancelled = false
    loadTextureFromUrl('/sample-screen.png').then((tex) => {
      if (cancelled) { tex.dispose(); return }
      defaultTexture.current = tex
      setScreenTexture(tex)
    }).catch(() => { if (!cancelled) setLoadError(new Error('示例截图加载失败')) })
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    camera.position.set(0, 0, distance.current)
    camera.lookAt(0, 0, 0)
    if (camera instanceof THREE.PerspectiveCamera) {
      camera.fov = 35
      camera.updateProjectionMatrix()
    }
  }, [camera])

  useEffect(() => {
    const el = gl.domElement

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select, button, dialog, [contenteditable="true"]')) return
      if (e.code === 'Space') {
        spaceDown.current = true
        e.preventDefault()
      }
      if (e.key === 'Shift') shiftDown.current = true
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDown.current = false
      if (e.key === 'Shift') shiftDown.current = false
    }

    const onPointerDown = (e: PointerEvent) => {
      if (recording) return
      poseAnim.current = null
      dragging.current = true
      spinVel.current.set(0, 0, 0)
      last.current = { x: e.clientX, y: e.clientY }
      el.setPointerCapture(e.pointerId)
    }
    const onPointerUp = (e: PointerEvent) => {
      const wasDragging = dragging.current
      dragging.current = false
      try {
        el.releasePointerCapture(e.pointerId)
      } catch {
        /* ignore */
      }
      if (wasDragging) onDragEndRef.current?.()
    }
    const onPointerMove = (e: PointerEvent) => {
      if (!dragging.current || recording) return
      const dx = e.clientX - last.current.x
      const dy = e.clientY - last.current.y
      last.current = { x: e.clientX, y: e.clientY }

      if (spaceDown.current) {
        targetPan.current.x += dx * 0.0015
        targetPan.current.y -= dy * 0.0015
        targetPan.current.x = THREE.MathUtils.clamp(targetPan.current.x, -0.6, 0.6)
        targetPan.current.y = THREE.MathUtils.clamp(targetPan.current.y, -0.4, 0.4)
        return
      }

      // Trackball-style: camera-fixed axes, no pitch clamp, full SO(3)
      const yaw = dx * 0.005
      const pitch = dy * 0.004
      const roll = shiftDown.current ? dx * 0.003 : 0

      spinVel.current.set(pitch, yaw, roll)

      scratchQ.current.setFromAxisAngle(axisY.current, yaw)
      targetOrient.current.premultiply(scratchQ.current)
      scratchQ.current.setFromAxisAngle(axisX.current, pitch)
      targetOrient.current.premultiply(scratchQ.current)
      if (roll !== 0) {
        scratchQ.current.setFromAxisAngle(axisZ.current, roll)
        targetOrient.current.premultiply(scratchQ.current)
      }
      targetOrient.current.normalize()
    }
    const onWheel = (e: WheelEvent) => {
      if (recording) return
      poseAnim.current = null
      e.preventDefault()
      targetDistance.current = THREE.MathUtils.clamp(
        targetDistance.current + e.deltaY * 0.0022,
        ZOOM.min,
        ZOOM.max,
      )
    }

    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    el.addEventListener('pointerdown', onPointerDown)
    el.addEventListener('pointerup', onPointerUp)
    el.addEventListener('pointercancel', onPointerUp)
    el.addEventListener('pointermove', onPointerMove)
    el.addEventListener('wheel', onWheel, { passive: false })

    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      el.removeEventListener('pointerdown', onPointerDown)
      el.removeEventListener('pointerup', onPointerUp)
      el.removeEventListener('pointercancel', onPointerUp)
      el.removeEventListener('pointermove', onPointerMove)
      el.removeEventListener('wheel', onWheel)
    }
  }, [gl, recording])

  useImperativeHandle(ref, () => ({
    resetCamera: () => {
      poseAnim.current = null
      orient.current.setFromEuler(DEFAULT_EULER)
      targetOrient.current.setFromEuler(DEFAULT_EULER)
      spinVel.current.set(0, 0, 0)
      targetDistance.current = ZOOM.default
      distance.current = ZOOM.default
      targetPan.current = { x: 0, y: 0 }
      pan.current = { x: 0, y: 0 }
      if (phoneRef.current) phoneRef.current.quaternion.copy(orient.current)
    },
    snapAxis: (axis) => {
      poseAnim.current = null
      spinVel.current.set(0, 0, 0)
      const e = scratchEuler.current.setFromQuaternion(orient.current, 'XYZ')
      e[axis] = 0
      orient.current.setFromEuler(e)
      targetOrient.current.copy(orient.current)
      if (phoneRef.current) phoneRef.current.quaternion.copy(orient.current)
    },
    getPose: () => ({
      rotation: eulerValuesFromQuat(orient.current),
      distance: distance.current,
      pan: { ...pan.current },
    }),
    getOrientationQuaternion: () => orient.current.clone(),
    applyPose: (pose, durationMs = 300) => {
      spinVel.current.set(0, 0, 0)
      const toQ = quatFromEulerValues(
        pose.rotation.x,
        pose.rotation.y,
        pose.rotation.z,
        new THREE.Quaternion(),
      )
      poseAnim.current = {
        fromQ: orient.current.clone(),
        toQ,
        fromDist: distance.current,
        toDist: THREE.MathUtils.clamp(pose.distance, ZOOM.min, ZOOM.max),
        fromPan: { ...pan.current },
        toPan: {
          x: THREE.MathUtils.clamp(pose.pan.x, -0.6, 0.6),
          y: THREE.MathUtils.clamp(pose.pan.y, -0.4, 0.4),
        },
        startMs: performance.now(),
        durationMs,
      }
    },
    setGyroQuaternion: (q) => {
      if (recording || dragging.current) return
      poseAnim.current = null
      spinVel.current.set(0, 0, 0)
      // Shortest-arc copy into target
      if (targetOrient.current.dot(q) < 0) {
        targetOrient.current.set(-q.x, -q.y, -q.z, -q.w)
      } else {
        targetOrient.current.copy(q)
      }
      targetOrient.current.normalize()
    },
    isDragging: () => dragging.current,
    setScreenTexture: (tex, options) => {
      setScreenTexture((prev) => {
        if (options?.disposePrevious && prev && prev !== tex) prev.dispose()
        return tex
      })
    },
    getScreenTexture: () => screenTexture,
    setScreenTexture2: (tex, options) => {
      setScreenTexture2((prev) => {
        if (options?.disposePrevious && prev && prev !== tex) prev.dispose()
        return tex
      })
    },
    getScreenTexture2: () => screenTexture2,
    getDefaultTexture: () => defaultTexture.current,
    captureThumbnail: (maxWidth = 220) => {
      const canvas = gl.domElement
      const cssW = canvas.clientWidth
      const cssH = canvas.clientHeight
      if (!cssW || !cssH) return null
      try {
        const scale = Math.min(1, maxWidth / cssW)
        const w = Math.max(1, Math.round(cssW * scale))
        const h = Math.max(1, Math.round(cssH * scale))
        const off = document.createElement('canvas')
        off.width = w
        off.height = h
        const ctx = off.getContext('2d')
        if (!ctx) return null
        ctx.drawImage(canvas, 0, 0, w, h)
        return off.toDataURL('image/jpeg', 0.72)
      } catch {
        return null
      }
    },
    exportPng: async (opts) => {
      await exportPng(gl, scene, camera, {
        transparent: opts.transparent,
        solidColor: opts.solidColor,
        bgImageUrl: opts.bgImageUrl,
        bgImageMode: opts.bgImageMode,
        bgBlurStrength: opts.bgBlurStrength,
        cropRect: opts.cropRect,
        outputWidth: opts.outputWidth,
        outputHeight: opts.outputHeight,
        textItems: opts.textItems,
        filename: opts.filename,
      })
    },
    exportVideo: async (onProgress, textItems, bgImageUrl, motion = 'fixed', audio = true, frame, bgImageMode = 'contain-over-blur', bgBlurStrength = 65) => {
      const group = phoneRef.current
      if (!group) return

      const baseQ = orient.current.clone()
      const yawQ = new THREE.Quaternion()
      const tiltQ = new THREE.Quaternion()
      const frameQ = new THREE.Quaternion()
      const yawArc = THREE.MathUtils.degToRad(30)
      const tiltAmp = THREE.MathUtils.degToRad(3)

      // Stage size in CSS px — the text layer is laid out against this box.
      const viewW = gl.domElement.clientWidth
      const viewH = gl.domElement.clientHeight
      const overlay =
        textItems && textItems.length > 0
          ? (ctx: CanvasRenderingContext2D, _width: number, height: number) =>
              paintTextLayer(ctx, textItems, {
                viewW,
                viewH,
                scale: height / Math.max(1, frame?.cropRect.height ?? viewH),
                originX: frame?.cropRect.x ?? 0,
                originY: frame?.cropRect.y ?? 0,
              })
          : undefined

      await exportVideo(gl, scene, camera, {
        durationSec: getVideo(screenTexture)?.duration ?? 4.5,
        video: getVideo(screenTexture),
        audio,
        fps: 30,
        width: frame?.width ?? 1920,
        height: frame?.height ?? 1080,
        cropRect: frame?.cropRect,
        overlay,
        backgroundImageUrl: bgImageUrl,
        backgroundImageMode: bgImageMode,
        backgroundBlurStrength: bgBlurStrength,
        backgroundGradient: bgGradient,
        solidColor: bgColor,
        onProgress,
        onStart: () => {
          group.quaternion.copy(baseQ)
        },
        onFrame: (t) => {
          yawQ.setFromAxisAngle(axisY.current, yawArc * (motion === 'rotate' ? t : 0))
          tiltQ.setFromAxisAngle(axisX.current, Math.sin(t * Math.PI) * (motion === 'rotate' ? tiltAmp : 0))
          frameQ.copy(baseQ).premultiply(yawQ).premultiply(tiltQ)
          group.quaternion.copy(frameQ)
        },
        onEnd: () => {
          group.quaternion.copy(baseQ)
          orient.current.copy(baseQ)
          targetOrient.current.copy(baseQ)
          spinVel.current.set(0, 0, 0)
        },
      })
    },
    getPhoneViewportBounds: () => {
      const group = phoneRef.current
      const canvas = gl.domElement
      if (!group || !canvas.clientWidth || !canvas.clientHeight) return null
      group.updateWorldMatrix(true, true)
      camera.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(group)
      if (box.isEmpty()) return null
      const corners = [
        new THREE.Vector3(box.min.x, box.min.y, box.min.z),
        new THREE.Vector3(box.min.x, box.min.y, box.max.z),
        new THREE.Vector3(box.min.x, box.max.y, box.min.z),
        new THREE.Vector3(box.min.x, box.max.y, box.max.z),
        new THREE.Vector3(box.max.x, box.min.y, box.min.z),
        new THREE.Vector3(box.max.x, box.min.y, box.max.z),
        new THREE.Vector3(box.max.x, box.max.y, box.min.z),
        new THREE.Vector3(box.max.x, box.max.y, box.max.z),
      ]
      let left = Infinity
      let right = -Infinity
      let top = Infinity
      let bottom = -Infinity
      for (const point of corners) {
        point.project(camera)
        const x = (point.x * 0.5 + 0.5) * canvas.clientWidth
        const y = (-point.y * 0.5 + 0.5) * canvas.clientHeight
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
      return { left, top, right, bottom, width: right - left, height: bottom - top }
    },
    getPhoneGroup: () => phoneRef.current,
  }))

  // A custom backdrop image or gradient lives behind the canvas (CSS background on the
  // viewport), so the 3D scene clears transparent to let it show through.
  useEffect(() => {
    const seeThrough = transparentPreview || !!bgImageUrl || !!bgGradient
    scene.background = seeThrough ? null : new THREE.Color(bgColor)
    gl.setClearAlpha(seeThrough ? 0 : 1)
  }, [bgColor, bgImageUrl, bgGradient, scene, gl, transparentPreview])

  if (loadError) throw loadError

  return (
    <>
      <fog attach="fog" args={[bgColor, 8, 18]} />

      <ambientLight intensity={0.35} />
      <directionalLight
        position={[3.5, 4.5, 2.5]}
        intensity={1.6}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-camera-near={0.5}
        shadow-camera-far={12}
        shadow-camera-left={-2}
        shadow-camera-right={2}
        shadow-camera-top={2}
        shadow-camera-bottom={-2}
      />
      <directionalLight position={[-3, 1.5, 1]} intensity={0.45} color="#b8c8ff" />
      <directionalLight position={[0.5, 2, -3]} intensity={0.7} color="#fff5e8" />

      <Environment resolution={256}>
        <Lightformer
          form="rect"
          intensity={2.2}
          position={[0, 3, 2]}
          scale={[6, 2, 1]}
          color="#ffffff"
        />
        <Lightformer
          form="ring"
          intensity={0.8}
          position={[-3, 1, -2]}
          scale={4}
          color="#a8b8ff"
        />
        <Lightformer
          form="rect"
          intensity={1.2}
          position={[4, 0, -1]}
          scale={[2, 5, 1]}
          color="#ffe8d0"
        />
      </Environment>

      <PhoneAnimator
        phoneRef={phoneRef}
        pivotRef={pivotRef}
        orient={orient}
        targetOrient={targetOrient}
        spinVel={spinVel}
        distance={distance}
        targetDistance={targetDistance}
        pan={pan}
        targetPan={targetPan}
        dragging={dragging}
        recording={recording}
        poseAnim={poseAnim}
        compositionOffset={compositionOffset}
      />

      <group ref={pivotRef}>
        <group ref={phoneRef}>
          {phoneCount === 2 ? (
            <group scale={DUAL_CONFIGS[dualLayout].scale * (isWidePreset ? 1.25 : 0.95) * dualScale}>
              <group
                position={[
                  DUAL_CONFIGS[dualLayout].phone1.position[0] * (isWidePreset ? 1.20 : 1.0) * dualSpacing,
                  DUAL_CONFIGS[dualLayout].phone1.position[1],
                  DUAL_CONFIGS[dualLayout].phone1.position[2],
                ]}
                rotation={DUAL_CONFIGS[dualLayout].phone1.rotation}
              >
                <IPhone
                  screenTexture={screenTexture}
                  phoneIndex={1}
                  onClick={onScreenClick}
                />
              </group>
              <group
                position={[
                  DUAL_CONFIGS[dualLayout].phone2.position[0] * (isWidePreset ? 1.20 : 1.0) * dualSpacing,
                  DUAL_CONFIGS[dualLayout].phone2.position[1],
                  DUAL_CONFIGS[dualLayout].phone2.position[2],
                ]}
                rotation={DUAL_CONFIGS[dualLayout].phone2.rotation}
              >
                <IPhone
                  screenTexture={screenTexture2 ?? placeholderTexture2}
                  phoneIndex={2}
                  onClick={onScreenClick}
                />
              </group>
            </group>
          ) : (
            <IPhone
              screenTexture={screenTexture}
              phoneIndex={1}
              onClick={onScreenClick}
            />
          )}
        </group>
      </group>

      {!flatBackdrop && (
        <>
          <ContactShadows
            position={[0, -PHONE.height / 2 - 0.002, 0]}
            opacity={0.45}
            scale={phoneCount === 2 ? 5.5 : 4}
            blur={2.4}
            far={2.5}
            resolution={1024}
            color="#000000"
          />

          {!bgImageUrl && (
            <mesh
              rotation={[-Math.PI / 2, 0, 0]}
              position={[0, -PHONE.height / 2 - 0.004, 0]}
              receiveShadow
            >
              <circleGeometry args={[phoneCount === 2 ? 4.6 : 3.5, 64]} />
              <meshStandardMaterial color={bgColor} roughness={1} metalness={0} />
            </mesh>
          )}
        </>
      )}
    </>
  )
})

function easeInOutCubic(x: number) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function PhoneAnimator({
  phoneRef,
  pivotRef,
  orient,
  targetOrient,
  spinVel,
  distance,
  targetDistance,
  pan,
  targetPan,
  dragging,
  recording,
  poseAnim,
  compositionOffset,
}: {
  phoneRef: RefObject<THREE.Group | null>
  pivotRef: RefObject<THREE.Group | null>
  orient: MutableRefObject<THREE.Quaternion>
  targetOrient: MutableRefObject<THREE.Quaternion>
  spinVel: MutableRefObject<THREE.Vector3>
  distance: MutableRefObject<number>
  targetDistance: MutableRefObject<number>
  pan: MutableRefObject<{ x: number; y: number }>
  targetPan: MutableRefObject<{ x: number; y: number }>
  dragging: MutableRefObject<boolean>
  recording: boolean
  compositionOffset: { x: number; y: number }
  poseAnim: MutableRefObject<PoseAnim | null>
}) {
  const { camera } = useThree()
  const inertiaQ = useRef(new THREE.Quaternion())
  const slerpTarget = useRef(new THREE.Quaternion())
  const axisX = useRef(new THREE.Vector3(1, 0, 0))
  const axisY = useRef(new THREE.Vector3(0, 1, 0))
  const axisZ = useRef(new THREE.Vector3(0, 0, 1))

  useFrame((_, delta) => {
    if (recording) return

    const anim = poseAnim.current
    if (anim) {
      const u = Math.min(1, (performance.now() - anim.startMs) / anim.durationMs)
      const e = easeInOutCubic(u)
      orient.current.slerpQuaternions(anim.fromQ, anim.toQ, e)
      distance.current = THREE.MathUtils.lerp(anim.fromDist, anim.toDist, e)
      pan.current.x = THREE.MathUtils.lerp(anim.fromPan.x, anim.toPan.x, e)
      pan.current.y = THREE.MathUtils.lerp(anim.fromPan.y, anim.toPan.y, e)

      if (u >= 1) {
        targetOrient.current.copy(anim.toQ)
        targetDistance.current = anim.toDist
        targetPan.current = { ...anim.toPan }
        poseAnim.current = null
      }
    } else {
      if (!dragging.current) {
        spinVel.current.multiplyScalar(0.92)
        const v = spinVel.current
        if (v.lengthSq() > 1e-10) {
          inertiaQ.current.setFromAxisAngle(axisX.current, v.x)
          targetOrient.current.premultiply(inertiaQ.current)
          inertiaQ.current.setFromAxisAngle(axisY.current, v.y)
          targetOrient.current.premultiply(inertiaQ.current)
          if (Math.abs(v.z) > 1e-8) {
            inertiaQ.current.setFromAxisAngle(axisZ.current, v.z)
            targetOrient.current.premultiply(inertiaQ.current)
          }
          targetOrient.current.normalize()
        }
      }

      const lerp = 1 - Math.pow(0.001, delta)
      slerpTarget.current.copy(targetOrient.current)
      if (orient.current.dot(slerpTarget.current) < 0) {
        slerpTarget.current.set(
          -slerpTarget.current.x,
          -slerpTarget.current.y,
          -slerpTarget.current.z,
          -slerpTarget.current.w,
        )
      }
      orient.current.slerp(slerpTarget.current, lerp)
      distance.current = THREE.MathUtils.lerp(
        distance.current,
        targetDistance.current,
        lerp,
      )
      pan.current.x = THREE.MathUtils.lerp(pan.current.x, targetPan.current.x, lerp)
      pan.current.y = THREE.MathUtils.lerp(pan.current.y, targetPan.current.y, lerp)
    }

    if (phoneRef.current) {
      phoneRef.current.quaternion.copy(orient.current)
    }
    if (pivotRef.current) {
      pivotRef.current.position.x = pan.current.x + compositionOffset.x
      pivotRef.current.position.y = pan.current.y + compositionOffset.y
    }

    camera.position.set(0, 0.08, distance.current)
    camera.lookAt(pan.current.x, pan.current.y, 0)
  })

  return null
}
