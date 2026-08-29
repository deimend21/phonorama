import { RoundedBox } from '@react-three/drei'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { FINISHES, PHONE, type PhoneFinish } from './dimensions'

type Props = {
  screenTexture: THREE.Texture | null
  finish?: PhoneFinish
}

/** Flat rounded-rect plane with clean 0–1 UVs for screenshot mapping. */
function createScreenGeometry(width: number, height: number, radius: number) {
  const shape = new THREE.Shape()
  const w = width / 2
  const h = height / 2
  const r = Math.min(radius, w, h)
  shape.moveTo(-w + r, -h)
  shape.lineTo(w - r, -h)
  shape.quadraticCurveTo(w, -h, w, -h + r)
  shape.lineTo(w, h - r)
  shape.quadraticCurveTo(w, h, w - r, h)
  shape.lineTo(-w + r, h)
  shape.quadraticCurveTo(-w, h, -w, h - r)
  shape.lineTo(-w, -h + r)
  shape.quadraticCurveTo(-w, -h, -w + r, -h)
  const geo = new THREE.ShapeGeometry(shape, 24)
  // ShapeGeometry lies in XY; remap UVs to full 0–1 over the rect bounds
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const x = geo.attributes.position.getX(i)
    const y = geo.attributes.position.getY(i)
    uv.setXY(i, (x + w) / width, (y + h) / height)
  }
  uv.needsUpdate = true
  return geo
}

function SideButton({
  position,
  rotation,
  size,
  color,
}: {
  position: [number, number, number]
  rotation?: [number, number, number]
  size: [number, number, number]
  color: string
}) {
  return (
    <mesh position={position} rotation={rotation} castShadow>
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={color}
        metalness={0.85}
        roughness={0.28}
      />
    </mesh>
  )
}

function CameraLens({
  position,
  radius,
}: {
  position: [number, number, number]
  radius: number
}) {
  return (
    <group position={position}>
      {/* Outer metal ring */}
      <mesh>
        <cylinderGeometry args={[radius, radius, 0.006, 48]} />
        <meshStandardMaterial color="#2C2E32" metalness={0.9} roughness={0.25} />
      </mesh>
      {/* Glass */}
      <mesh position={[0, 0.004, 0]}>
        <cylinderGeometry args={[radius * 0.78, radius * 0.78, 0.003, 48]} />
        <meshPhysicalMaterial
          color="#0A0C10"
          metalness={0.2}
          roughness={0.05}
          transmission={0.15}
          thickness={0.02}
          clearcoat={1}
          clearcoatRoughness={0.05}
          reflectivity={1}
        />
      </mesh>
      {/* Specular catch */}
      <mesh position={[radius * 0.22, 0.006, radius * 0.15]} rotation={[Math.PI / 2, 0, 0]}>
        <circleGeometry args={[radius * 0.18, 24]} />
        <meshBasicMaterial color="#6A7A90" transparent opacity={0.35} />
      </mesh>
    </group>
  )
}

function CameraBump({ finish }: { finish: PhoneFinish }) {
  const colors = FINISHES[finish]
  const bumpW = 0.28
  const bumpH = 0.28
  const bumpD = 0.018
  const backZ = -PHONE.depth / 2

  return (
    <group position={[-PHONE.width * 0.22, PHONE.height * 0.28, backZ - bumpD / 2]}>
      <RoundedBox args={[bumpW, bumpH, bumpD]} radius={0.055} smoothness={8} castShadow>
        <meshStandardMaterial
          color={colors.frame}
          metalness={0.88}
          roughness={0.32}
        />
      </RoundedBox>
      {/* Lenses sit on the bump facing outward (-Z) */}
      <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -bumpD / 2 - 0.001]}>
        <CameraLens position={[-0.055, 0, 0.055]} radius={0.038} />
        <CameraLens position={[0.055, 0, 0.055]} radius={0.038} />
        <CameraLens position={[-0.055, 0, -0.055]} radius={0.038} />
        {/* Flash */}
        <mesh position={[0.055, 0.002, -0.055]}>
          <cylinderGeometry args={[0.016, 0.016, 0.004, 32]} />
          <meshStandardMaterial
            color="#F5F0E6"
            emissive="#FFF5D6"
            emissiveIntensity={0.35}
            roughness={0.4}
          />
        </mesh>
        {/* Mic */}
        <mesh position={[0.0, 0.002, -0.01]}>
          <cylinderGeometry args={[0.006, 0.006, 0.003, 16]} />
          <meshStandardMaterial color="#111" roughness={0.8} />
        </mesh>
      </group>
    </group>
  )
}

/**
 * Procedural iPhone 17-class body: titanium frame, glass screen,
 * frosted back, Dynamic Island, triple-camera bump, side buttons, USB-C.
 */
export function IPhone({ screenTexture, finish = 'white' }: Props) {
  const colors = FINISHES[finish]

  const screenMat = useMemo(() => {
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#050608',
      metalness: 0.1,
      roughness: 0.12,
      clearcoat: 1,
      clearcoatRoughness: 0.08,
      reflectivity: 0.9,
      envMapIntensity: 1.1,
    })
    return mat
  }, [])

  useEffect(() => {
    if (screenTexture) {
      screenMat.map = screenTexture
      screenMat.color.set('#ffffff')
      screenMat.needsUpdate = true
    } else {
      screenMat.map = null
      screenMat.color.set('#050608')
      screenMat.needsUpdate = true
    }
  }, [screenTexture, screenMat])

  const screenW = PHONE.screenWidth
  const screenH = PHONE.screenHeight
  const frontZ = PHONE.depth / 2

  const screenGeo = useMemo(
    () => createScreenGeometry(screenW, screenH, PHONE.screenRadius - 0.004),
    [screenW, screenH],
  )

  useEffect(() => () => screenGeo.dispose(), [screenGeo])

  return (
    <group>
      {/* Titanium frame / chassis */}
      <RoundedBox
        args={[PHONE.width, PHONE.height, PHONE.depth]}
        radius={PHONE.cornerRadius}
        smoothness={16}
        castShadow
        receiveShadow
      >
        <meshStandardMaterial
          color={colors.frame}
          metalness={0.92}
          roughness={0.28}
          envMapIntensity={1.2}
        />
      </RoundedBox>

      {/* Frosted glass back plate */}
      <RoundedBox
        args={[PHONE.width - 0.006, PHONE.height - 0.006, 0.004]}
        radius={PHONE.cornerRadius - 0.003}
        smoothness={12}
        position={[0, 0, -PHONE.depth / 2 + 0.003]}
      >
        <meshPhysicalMaterial
          color={colors.back}
          metalness={0.35}
          roughness={colors.backRoughness}
          clearcoat={0.6}
          clearcoatRoughness={0.35}
          envMapIntensity={0.85}
        />
      </RoundedBox>

      {/* Apple-logo-like subtle circle (abstract, not trademarked glyph) */}
      <mesh position={[0, 0.05, -PHONE.depth / 2 - 0.001]} rotation={[Math.PI, 0, 0]}>
        <circleGeometry args={[0.055, 48]} />
        <meshStandardMaterial
          color={colors.frame}
          metalness={0.7}
          roughness={0.4}
          transparent
          opacity={0.35}
        />
      </mesh>

      {/* Black display bezel under glass */}
      <RoundedBox
        args={[screenW + 0.004, screenH + 0.004, 0.002]}
        radius={PHONE.screenRadius}
        smoothness={12}
        position={[0, 0, frontZ - 0.008]}
      >
        <meshStandardMaterial color="#050505" roughness={0.9} metalness={0} />
      </RoundedBox>

      {/* Screen content — flat rounded plane with correct UVs */}
      <mesh
        geometry={screenGeo}
        position={[0, 0, frontZ - 0.006]}
        material={screenMat}
      />

      {/* Cover glass with reflections */}
      <RoundedBox
        args={[screenW + 0.002, screenH + 0.002, 0.002]}
        radius={PHONE.screenRadius - 0.002}
        smoothness={12}
        position={[0, 0, frontZ - 0.0035]}
      >
        <meshPhysicalMaterial
          color="#ffffff"
          metalness={0}
          roughness={0.02}
          transmission={0.92}
          thickness={0.01}
          ior={1.5}
          clearcoat={1}
          clearcoatRoughness={0.02}
          transparent
          opacity={0.15}
          envMapIntensity={1.4}
          depthWrite={false}
        />
      </RoundedBox>

      {/* Dynamic Island — horizontal pill */}
      <mesh
        position={[0, screenH / 2 - 0.055, frontZ - 0.0045]}
        rotation={[0, 0, Math.PI / 2]}
      >
        <capsuleGeometry args={[0.016, 0.078, 8, 24]} />
        <meshStandardMaterial color="#000000" roughness={0.35} metalness={0.2} />
      </mesh>
      {/* Island sensors hint */}
      <mesh position={[0.03, screenH / 2 - 0.055, frontZ - 0.0035]}>
        <circleGeometry args={[0.007, 24]} />
        <meshStandardMaterial color="#0A1520" roughness={0.2} metalness={0.5} />
      </mesh>

      {/* Side buttons — right (power) */}
      <SideButton
        position={[PHONE.width / 2 + 0.003, 0.22, 0]}
        size={[0.006, 0.095, 0.028]}
        color={colors.button}
      />
      {/* Left — action / volume */}
      <SideButton
        position={[-PHONE.width / 2 - 0.003, 0.32, 0]}
        size={[0.005, 0.042, 0.024]}
        color={colors.button}
      />
      <SideButton
        position={[-PHONE.width / 2 - 0.003, 0.18, 0]}
        size={[0.006, 0.075, 0.028]}
        color={colors.button}
      />
      <SideButton
        position={[-PHONE.width / 2 - 0.003, 0.08, 0]}
        size={[0.006, 0.075, 0.028]}
        color={colors.button}
      />

      {/* USB-C port */}
      <mesh position={[0, -PHONE.height / 2 + 0.001, 0]} rotation={[0, 0, 0]}>
        <boxGeometry args={[0.055, 0.006, 0.018]} />
        <meshStandardMaterial color="#111" metalness={0.6} roughness={0.4} />
      </mesh>

      {/* Speaker grilles */}
      {[-0.09, -0.06, 0.06, 0.09].map((x) => (
        <mesh key={x} position={[x, -PHONE.height / 2 + 0.001, 0]}>
          <boxGeometry args={[0.012, 0.004, 0.01]} />
          <meshStandardMaterial color="#1A1A1A" roughness={0.7} />
        </mesh>
      ))}

      <CameraBump finish={finish} />
    </group>
  )
}
