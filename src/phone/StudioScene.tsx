import { ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useFrame, useThree } from '@react-three/fiber'
import {
  forwardRef,
  useEffect,
  useImperativeHandle,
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
import { loadTextureFromUrl } from './texture'

export type StudioHandle = {
  resetCamera: () => void
  /** Snap one phone rotation axis to 0 (radians) for straightening. */
  snapAxis: (axis: 'x' | 'y' | 'z') => void
  getPose: () => SavedViewPose
  /** Restore a saved pose with a short ease (~300ms). */
  applyPose: (pose: SavedViewPose, durationMs?: number) => void
  /**
   * Apply gyro-driven X/Y rotation (radians). Skipped while the user is
   * actively dragging so mouse/touch can briefly override.
   */
  setGyroEuler: (x: number, y: number) => void
  /** True while pointer drag is rotating/panning the phone. */
  isDragging: () => boolean
  setScreenTexture: (tex: THREE.Texture) => void
  exportPng: (opts: {
    transparent: boolean
    solidColor: string
    cropRect?: { x: number; y: number; width: number; height: number }
    outputWidth: number
    outputHeight: number
  }) => Promise<void>
  exportVideo: (onProgress: (t: number) => void) => Promise<void>
  getPhoneGroup: () => THREE.Group | null
}

type Props = {
  bgColor: string
  recording: boolean
  /** Fires when a rotate/pan drag ends (for gyro origin rebase). */
  onOrbitDragEnd?: () => void
}

/** Default hero pose: 3/4 view, slightly above */
const DEFAULT_EULER = {
  x: -0.28,
  y: 0.52,
  z: 0,
}

const ZOOM = { min: 1.6, max: 4.2, default: 2.55 }

type PoseAnim = {
  from: SavedViewPose
  to: SavedViewPose
  startMs: number
  durationMs: number
}

export const StudioScene = forwardRef<StudioHandle, Props>(function StudioScene(
  { bgColor, recording, onOrbitDragEnd },
  ref,
) {
  const phoneRef = useRef<THREE.Group>(null)
  const pivotRef = useRef<THREE.Group>(null)
  const { gl, scene, camera } = useThree()
  const [screenTexture, setScreenTexture] = useState<THREE.Texture | null>(null)

  const rot = useRef({ ...DEFAULT_EULER })
  const targetRot = useRef({ ...DEFAULT_EULER })
  const velocity = useRef({ x: 0, y: 0 })
  const distance = useRef(ZOOM.default)
  const targetDistance = useRef(ZOOM.default)
  const dragging = useRef(false)
  const last = useRef({ x: 0, y: 0 })
  const spaceDown = useRef(false)
  const pan = useRef({ x: 0, y: 0 })
  const targetPan = useRef({ x: 0, y: 0 })
  const poseAnim = useRef<PoseAnim | null>(null)
  const onDragEndRef = useRef(onOrbitDragEnd)
  onDragEndRef.current = onOrbitDragEnd

  useEffect(() => {
    let cancelled = false
    loadTextureFromUrl('/sample-screen.png').then((tex) => {
      if (!cancelled) setScreenTexture(tex)
    })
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
      if (e.code === 'Space') {
        spaceDown.current = true
        e.preventDefault()
      }
    }
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') spaceDown.current = false
    }

    const onPointerDown = (e: PointerEvent) => {
      if (recording) return
      poseAnim.current = null
      dragging.current = true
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
      } else {
        velocity.current.y = dx * 0.005
        velocity.current.x = dy * 0.004
        targetRot.current.y += velocity.current.y
        targetRot.current.x += velocity.current.x
        targetRot.current.x = THREE.MathUtils.clamp(targetRot.current.x, -1.15, 1.15)
      }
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
      targetRot.current = { ...DEFAULT_EULER }
      rot.current = { ...DEFAULT_EULER }
      velocity.current = { x: 0, y: 0 }
      targetDistance.current = ZOOM.default
      distance.current = ZOOM.default
      targetPan.current = { x: 0, y: 0 }
      pan.current = { x: 0, y: 0 }
    },
    snapAxis: (axis) => {
      poseAnim.current = null
      targetRot.current[axis] = 0
      rot.current[axis] = 0
      if (axis === 'x' || axis === 'y') {
        velocity.current[axis] = 0
      }
      if (phoneRef.current) {
        phoneRef.current.rotation[axis] = 0
      }
    },
    getPose: () => ({
      rotation: { ...rot.current },
      distance: distance.current,
      pan: { ...pan.current },
    }),
    applyPose: (pose, durationMs = 300) => {
      velocity.current = { x: 0, y: 0 }
      poseAnim.current = {
        from: {
          rotation: { ...rot.current },
          distance: distance.current,
          pan: { ...pan.current },
        },
        to: {
          rotation: {
            x: THREE.MathUtils.clamp(pose.rotation.x, -1.15, 1.15),
            y: pose.rotation.y,
            z: pose.rotation.z,
          },
          distance: THREE.MathUtils.clamp(pose.distance, ZOOM.min, ZOOM.max),
          pan: {
            x: THREE.MathUtils.clamp(pose.pan.x, -0.6, 0.6),
            y: THREE.MathUtils.clamp(pose.pan.y, -0.4, 0.4),
          },
        },
        startMs: performance.now(),
        durationMs,
      }
    },
    setGyroEuler: (x, y) => {
      if (recording || dragging.current) return
      poseAnim.current = null
      velocity.current = { x: 0, y: 0 }
      targetRot.current.x = THREE.MathUtils.clamp(x, -1.15, 1.15)
      targetRot.current.y = y
    },
    isDragging: () => dragging.current,
    setScreenTexture: (tex: THREE.Texture) => {
      setScreenTexture((prev) => {
        prev?.dispose()
        return tex
      })
    },
    exportPng: async (opts) => {
      await exportPng(gl, scene, camera, {
        transparent: opts.transparent,
        solidColor: opts.solidColor,
        cropRect: opts.cropRect,
        outputWidth: opts.outputWidth,
        outputHeight: opts.outputHeight,
      })
    },
    exportVideo: async (onProgress) => {
      const group = phoneRef.current
      if (!group) return

      // Gentle product-shot pan from the CURRENT pose — not a full orbit
      const baseY = rot.current.y
      const baseX = rot.current.x
      const baseZ = rot.current.z
      const yawArc = THREE.MathUtils.degToRad(30) // ~30° total from current
      const tiltAmp = THREE.MathUtils.degToRad(3)

      await exportVideo(gl, scene, camera, {
        durationSec: 4.5,
        fps: 30,
        width: 1920,
        height: 1080,
        onProgress,
        onStart: () => {
          group.rotation.set(baseX, baseY, baseZ)
        },
        onFrame: (t) => {
          group.rotation.y = baseY + yawArc * t
          group.rotation.x = baseX + Math.sin(t * Math.PI) * tiltAmp
          group.rotation.z = baseZ
        },
        onEnd: () => {
          group.rotation.set(baseX, baseY, baseZ)
          rot.current = { x: baseX, y: baseY, z: baseZ }
          targetRot.current = { x: baseX, y: baseY, z: baseZ }
          velocity.current = { x: 0, y: 0 }
        },
      })
    },
    getPhoneGroup: () => phoneRef.current,
  }))

  useEffect(() => {
    scene.background = new THREE.Color(bgColor)
  }, [bgColor, scene])

  return (
    <>
      <color attach="background" args={[bgColor]} />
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
        rot={rot}
        targetRot={targetRot}
        velocity={velocity}
        distance={distance}
        targetDistance={targetDistance}
        pan={pan}
        targetPan={targetPan}
        dragging={dragging}
        recording={recording}
        poseAnim={poseAnim}
      />

      <group ref={pivotRef}>
        <group ref={phoneRef}>
          <IPhone screenTexture={screenTexture} />
        </group>
      </group>

      <ContactShadows
        position={[0, -PHONE.height / 2 - 0.002, 0]}
        opacity={0.45}
        scale={4}
        blur={2.4}
        far={2.5}
        resolution={1024}
        color="#000000"
      />

      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -PHONE.height / 2 - 0.004, 0]}
        receiveShadow
      >
        <circleGeometry args={[3.5, 64]} />
        <meshStandardMaterial color={bgColor} roughness={1} metalness={0} />
      </mesh>
    </>
  )
})

function easeInOutCubic(x: number) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

function PhoneAnimator({
  phoneRef,
  pivotRef,
  rot,
  targetRot,
  velocity,
  distance,
  targetDistance,
  pan,
  targetPan,
  dragging,
  recording,
  poseAnim,
}: {
  phoneRef: RefObject<THREE.Group | null>
  pivotRef: RefObject<THREE.Group | null>
  rot: MutableRefObject<{ x: number; y: number; z: number }>
  targetRot: MutableRefObject<{ x: number; y: number; z: number }>
  velocity: MutableRefObject<{ x: number; y: number }>
  distance: MutableRefObject<number>
  targetDistance: MutableRefObject<number>
  pan: MutableRefObject<{ x: number; y: number }>
  targetPan: MutableRefObject<{ x: number; y: number }>
  dragging: MutableRefObject<boolean>
  recording: boolean
  poseAnim: MutableRefObject<PoseAnim | null>
}) {
  const { camera } = useThree()

  useFrame((_, delta) => {
    if (recording) return

    const anim = poseAnim.current
    if (anim) {
      const u = Math.min(1, (performance.now() - anim.startMs) / anim.durationMs)
      const e = easeInOutCubic(u)
      rot.current.x = THREE.MathUtils.lerp(anim.from.rotation.x, anim.to.rotation.x, e)
      rot.current.y = THREE.MathUtils.lerp(anim.from.rotation.y, anim.to.rotation.y, e)
      rot.current.z = THREE.MathUtils.lerp(anim.from.rotation.z, anim.to.rotation.z, e)
      distance.current = THREE.MathUtils.lerp(anim.from.distance, anim.to.distance, e)
      pan.current.x = THREE.MathUtils.lerp(anim.from.pan.x, anim.to.pan.x, e)
      pan.current.y = THREE.MathUtils.lerp(anim.from.pan.y, anim.to.pan.y, e)

      if (u >= 1) {
        targetRot.current = { ...anim.to.rotation }
        targetDistance.current = anim.to.distance
        targetPan.current = { ...anim.to.pan }
        poseAnim.current = null
      }
    } else {
      if (!dragging.current) {
        velocity.current.x *= 0.92
        velocity.current.y *= 0.92
        if (Math.abs(velocity.current.x) > 0.00005 || Math.abs(velocity.current.y) > 0.00005) {
          targetRot.current.x = THREE.MathUtils.clamp(
            targetRot.current.x + velocity.current.x,
            -1.15,
            1.15,
          )
          targetRot.current.y += velocity.current.y
        }
      }

      const lerp = 1 - Math.pow(0.001, delta)
      rot.current.x = THREE.MathUtils.lerp(rot.current.x, targetRot.current.x, lerp)
      rot.current.y = THREE.MathUtils.lerp(rot.current.y, targetRot.current.y, lerp)
      rot.current.z = THREE.MathUtils.lerp(rot.current.z, targetRot.current.z, lerp)
      distance.current = THREE.MathUtils.lerp(
        distance.current,
        targetDistance.current,
        lerp,
      )
      pan.current.x = THREE.MathUtils.lerp(pan.current.x, targetPan.current.x, lerp)
      pan.current.y = THREE.MathUtils.lerp(pan.current.y, targetPan.current.y, lerp)
    }

    if (phoneRef.current) {
      phoneRef.current.rotation.x = rot.current.x
      phoneRef.current.rotation.y = rot.current.y
      phoneRef.current.rotation.z = rot.current.z
    }
    if (pivotRef.current) {
      pivotRef.current.position.x = pan.current.x
      pivotRef.current.position.y = pan.current.y
    }

    camera.position.set(0, 0.08, distance.current)
    camera.lookAt(pan.current.x, pan.current.y, 0)
  })

  return null
}
