import { useCallback, useEffect, useRef, useState } from 'react'
import {
  isSecureContext,
  parseOrientationEvent,
  requestOrientationPermission,
} from '../gyro/orientation'
import { startPhoneClient } from '../gyro/peer'
import './ControlPage.css'

type Status =
  | 'need-room'
  | 'need-https'
  | 'idle'
  | 'connecting'
  | 'need-permission'
  | 'streaming'
  | 'denied'
  | 'error'

function roomFromHash(): string {
  const h = window.location.hash.replace(/^#/, '').trim()
  return h
}

export default function ControlPage() {
  const [roomId] = useState(() => roomFromHash())
  const [status, setStatus] = useState<Status>(() => {
    if (!roomFromHash()) return 'need-room'
    if (!isSecureContext()) return 'need-https'
    return 'idle'
  })
  const [errorMsg, setErrorMsg] = useState('')
  const clientRef = useRef<Awaited<ReturnType<typeof startPhoneClient>> | null>(
    null,
  )
  const streamingRef = useRef(false)

  const cleanup = useCallback(() => {
    streamingRef.current = false
    clientRef.current?.destroy()
    clientRef.current = null
  }, [])

  useEffect(() => () => cleanup(), [cleanup])

  const connect = useCallback(async () => {
    if (!roomId) {
      setStatus('need-room')
      return
    }
    if (!isSecureContext()) {
      setStatus('need-https')
      return
    }
    setStatus('connecting')
    setErrorMsg('')
    cleanup()
    try {
      const client = await startPhoneClient(roomId, {
        onOpen: () => {},
        onConnected: () => {
          setStatus('need-permission')
        },
        onDisconnected: () => {
          streamingRef.current = false
          setStatus('idle')
        },
        onError: (msg) => {
          setErrorMsg(msg)
          setStatus('error')
        },
      })
      clientRef.current = client
      setStatus('need-permission')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : '连接失败')
      setStatus('error')
    }
  }, [cleanup, roomId])

  const enableGyro = useCallback(async () => {
    const perm = await requestOrientationPermission()
    if (perm === 'denied') {
      setStatus('denied')
      return
    }
    streamingRef.current = true
    setStatus('streaming')
  }, [])

  const disconnect = useCallback(() => {
    cleanup()
    if (!roomId) setStatus('need-room')
    else if (!isSecureContext()) setStatus('need-https')
    else setStatus('idle')
  }, [cleanup, roomId])

  useEffect(() => {
    if (status === 'idle' && roomId && isSecureContext()) {
      void connect()
    }
    // Auto-connect once when opened via QR
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (status !== 'streaming') return
    const onOrient = (e: DeviceOrientationEvent) => {
      if (!streamingRef.current) return
      const a = parseOrientationEvent(e)
      if (a) clientRef.current?.sendOrientation(a)
    }
    window.addEventListener('deviceorientation', onOrient)
    return () => window.removeEventListener('deviceorientation', onOrient)
  }, [status])

  return (
    <div className="control">
      <header className="control-head">
        <span className="control-mark" aria-hidden />
        <div>
          <div className="control-brand">Phonorama</div>
          <div className="control-sub">手机遥控器</div>
        </div>
      </header>

      <main className="control-main">
        {status === 'need-room' && (
          <p className="control-msg">请扫描电脑上的二维码打开此页</p>
        )}
        {status === 'need-https' && (
          <p className="control-msg">
            请用 HTTPS 打开（扫电脑上的二维码；首次可能需在 Safari 点「继续访问」）
          </p>
        )}
        {status === 'idle' && (
          <>
            <p className="control-msg">房间 {roomId}</p>
            <button type="button" className="control-btn" onClick={() => void connect()}>
              连接电脑
            </button>
          </>
        )}
        {status === 'connecting' && (
          <p className="control-msg">正在连接…</p>
        )}
        {status === 'need-permission' && (
          <>
            <p className="control-msg control-msg--ok">已连接</p>
            <button type="button" className="control-btn" onClick={() => void enableGyro()}>
              允许陀螺仪并开始
            </button>
            <button type="button" className="control-btn control-btn--ghost" onClick={disconnect}>
              断开
            </button>
          </>
        )}
        {status === 'streaming' && (
          <>
            <p className="control-msg control-msg--ok">已连接，转动手机</p>
            <div className="control-pulse" aria-hidden />
            <button type="button" className="control-btn control-btn--ghost" onClick={disconnect}>
              断开
            </button>
          </>
        )}
        {status === 'denied' && (
          <>
            <p className="control-msg">需要允许运动与方向权限才能跟随陀螺仪</p>
            <button type="button" className="control-btn" onClick={() => void enableGyro()}>
              重试
            </button>
            <button type="button" className="control-btn control-btn--ghost" onClick={disconnect}>
              断开
            </button>
          </>
        )}
        {status === 'error' && (
          <>
            <p className="control-msg">{errorMsg || '连接失败'}</p>
            <button type="button" className="control-btn" onClick={() => void connect()}>
              重试
            </button>
          </>
        )}
      </main>
    </div>
  )
}
