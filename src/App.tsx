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
  StudioScene,
  type StudioHandle,
} from './phone/StudioScene'
import { isSupportedImage, loadTextureFromFile } from './phone/texture'
import './App.css'

const BG_PRESETS = [
  { id: 'gray', label: '浅灰', color: '#E8EAED' },
  { id: 'white', label: '白', color: '#F7F7F8' },
  { id: 'black', label: '黑', color: '#1A1B1E' },
] as const

type BgId = (typeof BG_PRESETS)[number]['id']

export default function App() {
  const studioRef = useRef<StudioHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const viewportRef = useRef<HTMLElement | null>(null)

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

  const bgColor = BG_PRESETS.find((b) => b.id === bgId)?.color ?? '#E8EAED'
  const preset = getPreset(presetId)

  const showToast = useCallback((msg: string) => {
    setToast(msg)
    window.setTimeout(() => setToast(null), 2800)
  }, [])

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

  // Changing preset resets drag offset so the new portrait frame re-centers
  useEffect(() => {
    setCropOffset({ x: 0, y: 0 })
  }, [presetId])

  const onDrop = (e: React.DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files?.[0]
    if (file) void importFile(file)
  }

  const handleExportPng = async () => {
    if (!studioRef.current || busy) return
    setBusy('png')
    setHideCrop(true)
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    try {
      // App Store Connect rejects transparent / alpha PNGs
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
                <kbd>X/Y/Z→0</kbd> 单轴归零矫正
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
