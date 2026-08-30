import os from 'node:os'

/** Prefer home Wi-Fi ranges; skip VPN/tunnel-style interface names. */
const SKIP_IFACE = /^(lo|utun|tun|tap|wg|docker|veth|br-|bridge|vmnet|vboxnet|cni|flannel)/i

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

/** Best private IPv4 for phone-on-same-WiFi reachability. */
export function pickLanIpv4(): string | null {
  const ranked: { ip: string; score: number }[] = []
  const ifaces = os.networkInterfaces()
  for (const [name, addrs] of Object.entries(ifaces)) {
    if (SKIP_IFACE.test(name)) continue
    for (const a of addrs ?? []) {
      const family = a.family as string | number
      const isV4 = family === 'IPv4' || family === 4
      if (!isV4 || a.internal) continue
      const score = privateScore(a.address)
      if (score <= 0) continue
      ranked.push({ ip: a.address, score })
    }
  }
  ranked.sort((a, b) => b.score - a.score)
  return ranked[0]?.ip ?? null
}

export function buildLanOrigin(opts: {
  https: boolean
  port: number
  ip?: string | null
}): string | null {
  const ip = opts.ip ?? pickLanIpv4()
  if (!ip) return null
  const protocol = opts.https ? 'https' : 'http'
  return `${protocol}://${ip}:${opts.port}`
}
