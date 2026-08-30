import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { CropFrame } from './components/CropFrame'
import {
  APP_STORE_PRESETS,
  DEFAULT_PRESET_ID,
  getPreset,
  type AppStorePresetId,
  type CropRect,
} from './export/cropFrame'
import {
  isSecureContext,
  makeRoomId,
  requestOrientationPermission,
} from './gyro/orientation'
import { startHostSession, type HostSession } from './gyro/peer'
import { resolvePhoneShareOrigin } from './gyro/shareOrigin'
import { useGyroDrive, useLocalDeviceOrientation } from './gyro/useGyroDrive'
import {
  StudioScene,
  type StudioHandle,
} from './phone/StudioScene'
import { isSupportedImage, loadTextureFromFile } from './phone/texture'
import {
  createSavedView,
  loadSavedViews,
  MAX_SAVED_VIEWS,
  persistSavedViews,
  type SavedView,
} from './views/storage'
import './App.css'

const BG_PRESETS = [
  { id: 'gray', label: '浅灰', color: '#E8EAED' },
  { id: 'white', label: '白', color: '#F7F7F8' },
  { id: 'black', label: '黑', color: '#1A1B1E' },
] as const

type BgId = (typeof BG_PRESETS)[number]['id']
type RemotePhase = 'off' | 'waiting' | 'connected'

export default function App() {
  const studioRef = useRef<StudioHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const viewportRef = useRef<HTMLElement | null>(null)
  const saveNameRef = useRef<HTMLInputElement>(null)
  const hostRef = useRef<HostSession | null>(null)

  const [bgId, setBgId] = useState<BgId>('gray')
  const [transparentBg, setTransparentBg] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState<'png' | 'video' | null>(null)
  const [videoProgress, setVideoProgress] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [showHint, setShowHint] = useState(true)
  const [hideCrop, setHideCrop] = useState(false)
  const [cropRect, setCropRect] = useState<CropRect | null>(null)
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 })
  const [presetId, setPresetId] = useState<AppStorePresetId>(DEFAULT_PRESET_ID)
  const [savedViews, setSavedViews] = useState<SavedView[]>(() => loadSavedViews())
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')

  const [followGyro, setFollowGyro] = useState(false)
  const [remotePhase, setRemotePhase] = useState<RemotePhase>('off')
  const [remoteRoomId, setRemoteRoomId] = useState<string | null>(null)
  const [showConnect, setShowConnect] = useState(false)
  const [shareOrigin, setShareOrigin] = useState(() => window.location.origin)
  const [shareHintHttps, setShareHintHttps] = useState(
    () => window.location.protocol === 'https:',
  )
  const [shareReady, setShareReady] = useState(false)

  const gyro = useGyroDrive(studioRef)
  const gyroDriving = followGyro || remotePhase === 'connected'

  useEffect(() => {
    gyro.setActive(gyroDriving)
    if (!gyroDriving) gyro.clearOrigin()
  }, [gyroDriving, gyro])

  useLocalDeviceOrientation(followGyro, gyro.onDeviceOrientation)

  const bgColor = BG_PRESETS.find((b) => b.id === bgId)?.color ?? '#E8EAED'
  const preset = getPreset(presetId)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2800)
  }, [])

  const onOrbitDragEnd = useCallback(() => {
    if (gyro.isActive()) gyro.rebase()
  }, [gyro])

  const toggleFollowGyro = useCallback(async () => {
    if (followGyro) {
      setFollowGyro(false)
      return
    }
    if (!isSecureContext()) {
      showToast('请用 HTTPS 打开')
      return
    }
    if (remotePhase !== 'off') {
      hostRef.current?.destroy()
      hostRef.current = null
      setRemotePhase('off')
      setRemoteRoomId(null)
      setShowConnect(false)
    }
    const perm = await requestOrientationPermission()
    if (perm === 'denied') {
      showToast('需要允许运动与方向权限才能跟随陀螺仪')
      return
    }
    gyro.clearOrigin()
    setFollowGyro(true)
    showToast('已开启跟随陀螺仪')
  }, [followGyro, gyro, remotePhase, showToast])

  const stopRemote = useCallback(() => {
    hostRef.current?.destroy()
    hostRef.current = null
    setRemotePhase('off')
    setRemoteRoomId(null)
    setShowConnect(false)
  }, [])

  const startConnectPhone = useCallback(async () => {
    if (!isSecureContext()) {
      showToast('请用 HTTPS 打开')
      return
    }
    setFollowGyro(false)
    hostRef.current?.destroy()
    const roomId = makeRoomId()
    setRemoteRoomId(roomId)
    setRemotePhase('waiting')
    setShowConnect(true)
    gyro.clearOrigin()

    try {
      const session = await startHostSession(roomId, {
        onOpen: () => {},
        onPhoneConnected: () => {
          setRemotePhase('connected')
          gyro.clearOrigin()
          showToast('手机已连接')
        },
        onPhoneDisconnected: () => {
          setRemotePhase((p) => (p === 'off' ? 'off' : 'waiting'))
          gyro.clearOrigin()
          showToast('手机已断开')
        },
        onOrientation: (angles) => {
          gyro.pushAngles(angles)
        },
        onError: (msg) => {
          showToast(msg)
        },
      })
      hostRef.current = session
    } catch (err) {
      showToast(err instanceof Error ? err.message : '无法创建连接')
      stopRemote()
    }
  }, [gyro, showToast, stopRemote])

  useEffect(
    () => () => {
      hostRef.current?.destroy()
    },
    [],
  )

  useEffect(() => {
    if (!showConnect || !remoteRoomId) return
    let cancelled = false
    setShareReady(false)
    void resolvePhoneShareOrigin().then((r) => {
      if (cancelled) return
      setShareOrigin(r.origin)
      setShareHintHttps(r.hintHttps)
      setShareReady(true)
    })
    return () => {
      cancelled = true
    }
  }, [showConnect, remoteRoomId])

  const controlUrl =
    remoteRoomId != null ? `${shareOrigin}/control#${remoteRoomId}` : ''
  const qrUrl =
    controlUrl && shareReady
      ? `https://api.qrserver.com/v1/create-qr-code/?size=200x200&margin=8&data=${encodeURIComponent(controlUrl)}`
      : ''

  const importFile = useCallback(
    async (file: File | Blob) => {
      if (!isSupportedImage(file)) {
        showToast('请使用 PNG / JPG / WebP 图片')
        return
      }
      try {
        const tex = await loadTextureFromFile(file)
        studioRef.current?.setScreenTexture(tex)
        showToast('截图已应用到屏幕')
      } catch {
        showToast('图片加载失败')
      }
    },
    [showToast],
  )

  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile()
          if (file) {
            e.preventDefault()
            void importFile(file)
          }
          break
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [importFile])

  useEffect(() => {
    setCropOffset({ x: 0, y: 0 })
  }, [presetId])

  useEffect(() => {
    if (showSaveDialog) {
      const n = savedViews.length + 1
      setSaveName(`视角 ${n}`)
      window.setTimeout(() => saveNameRef.current?.select(), 30)
    }
  }, [showSaveDialog, savedViews.length])

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) void importFile(file)
  }

  const commitSaveView = () => {
    const pose = studioRef.current?.getPose()
    if (!pose) return
    if (savedViews.length >= MAX_SAVED_VIEWS) {
      showToast(`最多保存 ${MAX_SAVED_VIEWS} 个视角`)
      return
    }
    const view = createSavedView(saveName, pose)
    const next = [view, ...savedViews].slice(0, MAX_SAVED_VIEWS)
    setSavedViews(next)
    persistSavedViews(next)
    setShowSaveDialog(false)
    showToast(`已保存「${view.name}」`)
  }

  const restoreView = (view: SavedView) => {
    studioRef.current?.applyPose(view, 300)
    if (gyro.isActive()) {
      window.setTimeout(() => gyro.rebase(), 320)
    }
    showToast(`已切换到「${view.name}」`)
  }

  const deleteView = (id: string) => {
    const next = savedViews.filter((v) => v.id !== id)
    setSavedViews(next)
    persistSavedViews(next)
    showToast('视角已删除')
  }

  const handleExportPng = async () => {
    if (!studioRef.current || busy) return
    setBusy('png')
    setHideCrop(true)
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    try {
      await studioRef.current.exportPng({
        transparent: false,
        solidColor: bgColor,
        cropRect: cropRect ?? undefined,
        outputWidth: preset.width,
        outputHeight: preset.height,
      })
      showToast(`已导出 App Store 尺寸 ${preset.shortLabel}`)
    } catch {
      showToast('导出图片失败')
    } finally {
      setHideCrop(false)
      setBusy(null)
    }
  }

  const handleExportVideo = async () => {
    if (!studioRef.current || busy) return
    setBusy('video')
    setVideoProgress(0)
    setHideCrop(true)
    try {
      await studioRef.current.exportVideo((t) => setVideoProgress(t))
      showToast('视频已导出')
    } catch (err) {
      console.error(err)
      showToast('导出视频失败（浏览器可能不支持录制）')
    } finally {
      setHideCrop(false)
      setBusy(null)
      setVideoProgress(0)
    }
  }

  return (
    <div
      className={`app ${dragOver ? 'app--drag' : ''}`}
      onDragOver={(e) => {
        e.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={onDrop}
    >
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden />
          <div className="brand-text">
            <span className="brand-name">Phonorama</span>
            <span className="brand-tag">3D Mockup Studio</span>
          </div>
        </div>

        <nav className="actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => fileInputRef.current?.click()}
            disabled={!!busy}
          >
            导入截图
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => studioRef.current?.resetCamera()}
            disabled={!!busy}
          >
            重置视角
          </button>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowSaveDialog(true)}
            disabled={!!busy}
          >
            保存视角
          </button>
          <label
            className={`toggle toggle-gyro ${followGyro ? 'toggle-gyro--on' : ''}`}
            title="用本机陀螺仪驱动 3D 手机角度"
          >
            <input
              type="checkbox"
              checked={followGyro}
              onChange={() => void toggleFollowGyro()}
              disabled={!!busy}
            />
            <span>跟随陀螺仪</span>
          </label>
          <button
            type="button"
            className={`btn btn-ghost ${remotePhase !== 'off' ? 'btn--active' : ''}`}
            onClick={() => {
              if (remotePhase !== 'off') {
                setShowConnect(true)
              } else {
                void startConnectPhone()
              }
            }}
            disabled={!!busy}
            title="用另一台手机当遥控器"
          >
            {remotePhase === 'connected' ? '手机已连接' : '连接手机'}
          </button>
          <div className="axis-snaps" role="group" aria-label="轴向归零">
            <span className="axis-snaps-label">轴归零</span>
            {(['x', 'y', 'z'] as const).map((axis) => (
              <button
                key={axis}
                type="button"
                className="btn btn-axis"
                title={`将 ${axis.toUpperCase()} 轴旋转设为 0`}
                onClick={() => studioRef.current?.snapAxis(axis)}
                disabled={!!busy}
              >
                {axis.toUpperCase()}→0
              </button>
            ))}
          </div>
          <div className="btn-group">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => void handleExportPng()}
              disabled={!!busy}
            >
              {busy === 'png' ? '导出中…' : '导出图片'}
            </button>
            <label
              className="toggle"
              title="App Store 要求不透明背景，上架截图请用纯色"
            >
              <input
                type="checkbox"
                checked={transparentBg}
                onChange={(e) => setTransparentBg(e.target.checked)}
                disabled={!!busy}
              />
              <span>{transparentBg ? '透明（仅预览）' : '纯色背景'}</span>
            </label>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleExportVideo()}
            disabled={!!busy}
          >
            {busy === 'video'
              ? `编码中 ${Math.round(videoProgress * 100)}%`
              : '导出视频'}
          </button>
        </nav>
      </header>

      <main className="viewport" ref={viewportRef}>
        <Canvas
          shadows
          dpr={[1, 2]}
          gl={{
            antialias: true,
            preserveDrawingBuffer: true,
            alpha: true,
            powerPreference: 'high-performance',
          }}
          camera={{ position: [0, 0.08, 2.55], fov: 35, near: 0.1, far: 50 }}
        >
          <Suspense fallback={null}>
            <StudioScene
              ref={studioRef}
              bgColor={bgColor}
              recording={busy === 'video'}
              onOrbitDragEnd={onOrbitDragEnd}
            />
          </Suspense>
        </Canvas>

        <CropFrame
          viewportRef={viewportRef}
          presetId={presetId}
          rect={cropRect}
          onRectChange={setCropRect}
          offset={cropOffset}
          onOffsetChange={setCropOffset}
          hidden={hideCrop || !!showHint}
        />

        {showHint && (
          <div className="hint" role="dialog" aria-label="操作提示">
            <div className="hint-title">视口操作</div>
            <ul>
              <li>
                <kbd>拖拽</kbd> 旋转手机
              </li>
              <li>
                <kbd>空格 + 拖拽</kbd> 平移
              </li>
              <li>
                <kbd>滚轮</kbd> 缩放
              </li>
              <li>
                <kbd>粘贴 / 拖放</kbd> 导入截图
              </li>
              <li>
                <kbd>拖动按钮</kbd> 移动导出框
              </li>
              <li>
                <kbd>保存视角</kbd> 命名并复用
              </li>
              <li>
                <kbd>跟随陀螺仪</kbd> 本机转动同步
              </li>
              <li>
                <kbd>连接手机</kbd> 扫码遥控桌面
              </li>
            </ul>
            <button
              type="button"
              className="btn btn-ghost hint-close"
              onClick={() => setShowHint(false)}
            >
              知道了
            </button>
          </div>
        )}

        {showSaveDialog && (
          <div className="save-dialog" role="dialog" aria-label="保存视角">
            <div className="save-dialog-title">视角名称</div>
            <input
              ref={saveNameRef}
              className="save-dialog-input"
              value={saveName}
              maxLength={32}
              placeholder="视角 1"
              onChange={(e) => setSaveName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitSaveView()
                if (e.key === 'Escape') setShowSaveDialog(false)
              }}
            />
            <div className="save-dialog-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowSaveDialog(false)}
              >
                取消
              </button>
              <button type="button" className="btn btn-primary" onClick={commitSaveView}>
                保存
              </button>
            </div>
          </div>
        )}

        {showConnect && remoteRoomId && (
          <div className="connect-dialog" role="dialog" aria-label="连接手机">
            <div className="connect-dialog-title">连接手机</div>
            {remotePhase === 'waiting' && (
              <p className="connect-dialog-status">等待手机扫码…</p>
            )}
            {remotePhase === 'connected' && (
              <p className="connect-dialog-status connect-dialog-status--ok">
                已连接，转动手机即可同步
              </p>
            )}
            {qrUrl ? (
              <img
                className="connect-qr"
                src={qrUrl}
                alt="扫码打开手机控制页"
                width={200}
                height={200}
              />
            ) : (
              <p className="connect-dialog-status">正在生成局域网地址…</p>
            )}
            {shareReady && (
              <p className="connect-url-label">手机请打开下面的地址（可手输）：</p>
            )}
            {shareReady && (
              <a className="connect-url" href={controlUrl} target="_blank" rel="noreferrer">
                {controlUrl}
              </a>
            )}
            {shareHintHttps && (
              <p className="connect-cert-hint">
                首次用 Safari 打开可能提示证书不受信任，点「继续访问」即可。
              </p>
            )}
            <div className="connect-dialog-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => {
                  stopRemote()
                }}
              >
                {remotePhase === 'waiting' ? '取消' : '断开'}
              </button>
              {remotePhase === 'connected' && (
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setShowConnect(false)}
                >
                  收起
                </button>
              )}
            </div>
          </div>
        )}

        <aside className="side">
          <section className="panel">
            <h3>SOURCE</h3>
            <button
              type="button"
              className="dropzone"
              onClick={() => fileInputRef.current?.click()}
              disabled={!!busy}
            >
              <span className="dropzone-title">点击上传</span>
              <span className="dropzone-sub">拖放或粘贴 PNG / JPG / WebP</span>
            </button>
          </section>

          <section className="panel">
            <h3>已保存视角</h3>
            {savedViews.length === 0 ? (
              <p className="panel-hint">点击「保存视角」记下当前构图</p>
            ) : (
              <ul className="view-list">
                {savedViews.map((view) => (
                  <li key={view.id} className="view-item">
                    <button
                      type="button"
                      className="view-item-name"
                      onClick={() => restoreView(view)}
                      disabled={!!busy}
                      title="点击恢复此视角"
                    >
                      {view.name}
                    </button>
                    <button
                      type="button"
                      className="view-item-delete"
                      aria-label={`删除 ${view.name}`}
                      onClick={() => deleteView(view.id)}
                      disabled={!!busy}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel">
            <h3>APP STORE 尺寸</h3>
            <p className="panel-hint">iPhone 6.9″ 上架主尺寸（竖屏）</p>
            <div className="chips chips--stack">
              {APP_STORE_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`chip chip--block ${presetId === p.id ? 'chip--on' : ''}`}
                  onClick={() => setPresetId(p.id)}
                  disabled={!!busy}
                >
                  <span className="chip-main">{p.label}</span>
                  <span className="chip-sub">{p.note}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="panel">
            <h3>BACKGROUND</h3>
            <div className="chips">
              {BG_PRESETS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  className={`chip ${bgId === b.id ? 'chip--on' : ''}`}
                  onClick={() => setBgId(b.id)}
                  disabled={!!busy}
                >
                  <span className="chip-swatch" style={{ background: b.color }} />
                  {b.label}
                </button>
              ))}
            </div>
          </section>
        </aside>

        {busy === 'video' && (
          <div className="progress-overlay">
            <div className="progress-card">
              <div className="progress-label">正在编码视频…</div>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${Math.round(videoProgress * 100)}%` }}
                />
              </div>
              <div className="progress-pct">{Math.round(videoProgress * 100)}%</div>
            </div>
          </div>
        )}

        {dragOver && <div className="drag-overlay">释放以导入截图</div>}
      </main>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0]
          if (file) void importFile(file)
          e.target.value = ''
        }}
      />

      {toast && <div className="toast">{toast}</div>}
    </div>
  )
}
