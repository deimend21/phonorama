import { useGLTF } from '@react-three/drei'
import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'

/** Front LCD / display glass mesh in this Sketchfab iPhone 15 Pro Max GLB. */
export const SCREEN_MESH = 'xXDHkMplTIDAXLN'

type Props = {
  screenTexture: THREE.Texture | null
  phoneIndex?: 1 | 2
  onClick?: (phoneIndex: 1 | 2) => void
}

/**
 * High-quality iPhone 15 Pro Max (vendored GLB, Draco).
 * Screenshot texture is applied ONLY to the display mesh so it fills the
 * screen glass edge-to-edge — not the chassis or bezels.
 *
 * Native baked materials are kept (finish tinting fights WebP albedos).
 */
export function IPhone({ screenTexture, phoneIndex = 1, onClick }: Props) {
  const { scene } = useGLTF('/models/iphone.glb', true)
  const rootRef = useRef<THREE.Group>(null)
  const pointerDownPos = useRef({ x: 0, y: 0 })

  const screenMat = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        color: '#0a0a0a',
        toneMapped: false,
      }),
    [],
  )

  // Clone once so we can safely mutate the screen material
  const model = useMemo(() => {
    const cloned = scene.clone(true)
    // Upstream asset is authored at cm-ish units; face +Z (screen toward camera)
    cloned.scale.setScalar(0.01)
    cloned.rotation.y = Math.PI
    cloned.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh
        mesh.castShadow = true
        mesh.receiveShadow = true
        if (mesh.name === SCREEN_MESH) {
          mesh.material = screenMat
        }
      }
    })
    return cloned
  }, [scene, screenMat])

  // Center on origin and normalize height to ~1.5 scene units
  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    root.position.set(0, 0, 0)
    root.scale.set(1, 1, 1)
    root.updateMatrixWorld(true)

    const box = new THREE.Box3().setFromObject(root)
    const size = new THREE.Vector3()
    const center = new THREE.Vector3()
    box.getSize(size)
    box.getCenter(center)

    const targetH = 1.5
    const s = targetH / Math.max(size.y, 1e-6)
    root.scale.setScalar(s)
    root.position.set(-center.x * s, -center.y * s, -center.z * s)
  }, [model])

  // Screenshot → display mesh only
  useEffect(() => {
    if (screenTexture) {
      screenMat.map = screenTexture
      screenMat.color.set('#ffffff')
    } else {
      screenMat.map = null
      screenMat.color.set('#0a0a0a')
    }
    screenMat.needsUpdate = true
  }, [screenTexture, screenMat])

  useEffect(() => () => screenMat.dispose(), [screenMat])

  return (
    <group
      ref={rootRef}
      onPointerDown={(e) => {
        pointerDownPos.current = { x: e.clientX, y: e.clientY }
      }}
      onPointerUp={(e) => {
        const dist = Math.hypot(
          e.clientX - pointerDownPos.current.x,
          e.clientY - pointerDownPos.current.y,
        )
        if (dist < 6 && onClick) {
          e.stopPropagation()
          onClick(phoneIndex)
        }
      }}
    >
      <primitive object={model} />
    </group>
  )
}

useGLTF.preload('/models/iphone.glb', true)
