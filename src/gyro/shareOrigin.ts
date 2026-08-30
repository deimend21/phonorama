/** Build a phone-reachable control URL (never localhost when a LAN IP exists). */

export function isLoopbackHost(hostname: string): boolean {
  const h = hostname.replace(/^\[|\]$/g, '').toLowerCase()
  return h === 'localhost' || h === '127.0.0.1' || h === '::1'
}

function privateScore(ip: string): number {
  if (ip.startsWith('192.168.')) return 3
  if (ip.startsWith('10.')) return 2
  const m = /^172\.(\d+)\./.exec(ip)
  if (m) {
    const n = Number(m[1])
    if (n >= 16 && n <= 31) return 1
  }
  return 0
}

export function pickPreferredLanIp(ips: string[]): string | null {
  const ranked = ips
    .filter((ip) => privateScore(ip) > 0)
    .map((ip) => ({ ip, score: privateScore(ip) }))
    .sort((a, b) => b.score - a.score)
  return ranked[0]?.ip ?? null
}

type LanJson = {
  ip: string | null
  origin: string | null
  https: boolean
  port: number
}

async function fetchDevLanOrigin(): Promise<string | null> {
  try {
    const res = await fetch('/__phonorama/lan.json', { cache: 'no-store' })
    if (!res.ok) return null
    const data = (await res.json()) as LanJson
    return data.origin
  } catch {
    return null
  }
}

/** WebRTC host candidates — fallback when the Vite LAN endpoint is missing. */
async function discoverLanIpViaWebRtc(): Promise<string | null> {
  if (typeof RTCPeerConnection === 'undefined') return null

  const ips = new Set<string>()
  const pc = new RTCPeerConnection({
    iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
  })

  try {
    pc.createDataChannel('phonorama-lan')
    const done = new Promise<void>((resolve) => {
      const timer = window.setTimeout(() => resolve(), 1200)
      pc.onicecandidate = (ev) => {
        if (!ev.candidate) {
          window.clearTimeout(timer)
          resolve()
          return
        }
        const text = ev.candidate.candidate
        // candidate:foundation component protocol priority ip port typ host ...
        const m = / ([0-9.]+) [0-9]+ typ host/.exec(text)
        if (m?.[1]) ips.add(m[1])
      }
    })
    const offer = await pc.createOffer()
    await pc.setLocalDescription(offer)
    await done
  } catch {
    /* ignore */
  } finally {
    pc.close()
  }

  return pickPreferredLanIp([...ips])
}

function originWithHost(protocol: string, host: string, port: string): string {
  const isDefault =
    (protocol === 'https:' && (port === '' || port === '443')) ||
    (protocol === 'http:' && (port === '' || port === '80'))
  return isDefault ? `${protocol}//${host}` : `${protocol}//${host}:${port}`
}

/**
 * Origin the phone should open. Rewrites loopback to a private LAN address
 * so iPhone Safari does not try to load itself.
 */
export async function resolvePhoneShareOrigin(): Promise<{
  origin: string
  rewritten: boolean
  hintHttps: boolean
}> {
  const { protocol, hostname, port, origin } = window.location
  if (!isLoopbackHost(hostname)) {
    return {
      origin,
      rewritten: false,
      hintHttps: protocol === 'https:',
    }
  }

  const fromDev = await fetchDevLanOrigin()
  if (fromDev) {
    return {
      origin: fromDev,
      rewritten: true,
      hintHttps: fromDev.startsWith('https:'),
    }
  }

  const lanIp = await discoverLanIpViaWebRtc()
  if (lanIp) {
    const next = originWithHost(protocol, lanIp, port)
    return {
      origin: next,
      rewritten: true,
      hintHttps: protocol === 'https:',
    }
  }

  return { origin, rewritten: false, hintHttps: protocol === 'https:' }
}
