import type { DataConnection, Peer } from 'peerjs'
import { hostPeerId, type DeviceAngles } from './orientation'

export type GyroWireMessage =
  | { type: 'hello' }
  | {
      type: 'orientation'
      alpha: number
      beta: number
      gamma: number
      orient?: number
    }
  | { type: 'bye' }

export type HostSession = {
  roomId: string
  peer: Peer
  destroy: () => void
}

async function loadPeer(): Promise<typeof import('peerjs').Peer> {
  const mod = await import('peerjs')
  return mod.Peer
}

/** Desktop: listen for a phone peer and forward orientation samples. */
export async function startHostSession(
  roomId: string,
  handlers: {
    onOpen: () => void
    onPhoneConnected: () => void
    onPhoneDisconnected: () => void
    onOrientation: (angles: DeviceAngles) => void
    onError: (msg: string) => void
  },
): Promise<HostSession> {
  const PeerCtor = await loadPeer()
  const peer = new PeerCtor(hostPeerId(roomId), {
    debug: 0,
  })

  let conn: DataConnection | null = null

  peer.on('open', () => {
    handlers.onOpen()
  })

  peer.on('error', (err) => {
    handlers.onError(err.message || '连接失败')
  })

  peer.on('connection', (c) => {
    if (conn && conn.open) {
      c.close()
      return
    }
    conn = c
    c.on('open', () => {
      handlers.onPhoneConnected()
      c.send({ type: 'hello' } satisfies GyroWireMessage)
    })
    c.on('data', (raw) => {
      const msg = raw as GyroWireMessage
      if (msg?.type === 'orientation') {
        handlers.onOrientation({
          alpha: msg.alpha,
          beta: msg.beta,
          gamma: msg.gamma,
          orient: msg.orient,
        })
      }
    })
    c.on('close', () => {
      if (conn === c) conn = null
      handlers.onPhoneDisconnected()
    })
  })

  return {
    roomId,
    peer,
    destroy: () => {
      try {
        conn?.close()
      } catch {
        /* ignore */
      }
      peer.destroy()
    },
  }
}

/** Phone control page: connect to desktop room and stream orientation. */
export async function startPhoneClient(
  roomId: string,
  handlers: {
    onOpen: () => void
    onConnected: () => void
    onDisconnected: () => void
    onError: (msg: string) => void
  },
): Promise<{
  peer: Peer
  sendOrientation: (a: DeviceAngles) => void
  destroy: () => void
}> {
  const PeerCtor = await loadPeer()
  const peer = new PeerCtor({ debug: 0 })
  let conn: DataConnection | null = null

  const ready = new Promise<void>((resolve, reject) => {
    peer.on('open', () => {
      handlers.onOpen()
      const c = peer.connect(hostPeerId(roomId), { reliable: true })
      conn = c
      c.on('open', () => {
        handlers.onConnected()
        resolve()
      })
      c.on('close', () => {
        handlers.onDisconnected()
      })
      c.on('error', (err) => {
        handlers.onError(err.message || '无法连上电脑')
        reject(err)
      })
    })
    peer.on('error', (err) => {
      handlers.onError(err.message || '连接失败')
      reject(err)
    })
  })

  await ready

  return {
    peer,
    sendOrientation: (a) => {
      if (conn?.open) {
        const msg: GyroWireMessage = {
          type: 'orientation',
          alpha: a.alpha,
          beta: a.beta,
          gamma: a.gamma,
          orient: a.orient ?? 0,
        }
        conn.send(msg)
      }
    },
    destroy: () => {
      try {
        if (conn?.open) {
          conn.send({ type: 'bye' } satisfies GyroWireMessage)
        }
        conn?.close()
      } catch {
        /* ignore */
      }
      peer.destroy()
    },
  }
}
