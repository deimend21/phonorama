import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { CropFrame } from './components/CropFrame'
import { EditorDialog } from './components/EditorDialog'
import { PreviewBoundary } from './components/PreviewBoundary'
import { TextPanel } from './components/TextPanel'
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
import { TextLayer } from './text/TextLayer'
import { clampPosition, createTextItem, ensureTextFonts, type TextItem } from './text/layer'
import {
  MAX_TEXT_PRESETS,
  createTextPreset,
  loadTextPresets,
  persistTextPresets,
  presetToItems,
  type TextPreset,
} from './text/presets'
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
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const saveNameRef = useRef<HTMLInputElement>(null)
  const hostRef = useRef<HostSession | null>(null)

  const [bgId, setBgId] = useState<BgId>('gray')
  const [transparentBg, setTransparentBg] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState<'png' | 'video' | null>(null)
  const [videoProgress, setVideoProgress] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [activePanel, setActivePanel] = useState<'views' | 'phone' | 'export' | 'text' | null>(null)
  const [exportKind, setExportKind] = useState<'png' | 'video'>('png')
  const [source, setSource] = useState({ url: '/sample-screen.png', name: '示例截图', detail: '导入你自己的界面', imported: false })
  const [importing, setImporting] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 })
  const importSequence = useRef(0)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [hideCrop, setHideCrop] = useState(false)
  const [cropRect, setCropRect] = useState<CropRect | null>(null)
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 })
  const [presetId, setPresetId] = useState<AppStorePresetId>(DEFAULT_PRESET_ID)
  const [savedViews, setSavedViews] = useState<SavedView[]>(() => loadSavedViews())
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')
  const [textItems, setTextItems] = useState<TextItem[]>([])
  const [selectedTextId, setSelectedTextId] = useState<string | null>(null)
  const [textPresets, setTextPresets] = useState<TextPreset[]>(() => loadTextPresets())
  const [textStage, setTextStage] = useState({ width: 0, height: 0 })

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
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(msg)
    toastTimer.current = setTimeout(() => setToast(null), 4200)
  }, [])

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])
  useEffect(() => () => { if (source.url.startsWith('blob:')) URL.revokeObjectURL(source.url) }, [source.url])
  useEffect(() => {
    const stage = stageRef.current
    if (!stage) return
    const observer = new ResizeObserver(() => setStageSize({ width: stage.clientWidth, height: stage.clientHeight }))
    observer.observe(stage)
    return () => observer.disconnect()
  }, [])
  const onSceneReady = useCallback(() => setSceneReady(true), [])
  const unavailable = !!busy || importing || !sceneReady
  const videoWidth = Math.min(stageSize.width, stageSize.height * 16 / 9)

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
          setShowConnect(false)
          setActivePanel(null)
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
      if (busy || !studioRef.current) return
      if (!isSupportedImage(file)) {
        showToast('请使用 PNG / JPG / WebP 图片')
        return
      }
      const sequence = ++importSequence.current
      setImporting(true)
      try {
        const tex = await loadTextureFromFile(file)
        if (sequence !== importSequence.current) { tex.dispose(); return }
        if (!studioRef.current) { tex.dispose(); return }
        studioRef.current.setScreenTexture(tex)
        const img = tex.image as HTMLImageElement
        setSource({ url: URL.createObjectURL(file), name: file instanceof File ? file.name : '粘贴的截图', detail: `${img.width} × ${img.height} px`, imported: true })
        showToast('截图已应用到屏幕')
      } catch {
        showToast('图片加载失败')
      } finally {
        if (sequence === importSequence.current) setImporting(false)
      }
    },
    [showToast, busy],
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

  const changePreset = (nextPresetId: AppStorePresetId) => {
    setPresetId(nextPresetId)
    setCropOffset({ x: 0, y: 0 })
  }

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
    const view = createSavedView(saveName, pose, { presetId, offset: cropOffset })
    const next = [view, ...savedViews].slice(0, MAX_SAVED_VIEWS)
    setSavedViews(next)
    persistSavedViews(next)
    setShowSaveDialog(false)
    showToast(`已保存「${view.name}」`)
  }

  const restoreView = (view: SavedView) => {
    if (view.crop) {
      // Restore together; only an explicit size selection should recenter the frame.
      setPresetId(view.crop.presetId)
      setCropOffset({ ...view.crop.offset })
    }
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 300
    studioRef.current?.applyPose(view, duration)
    if (gyro.isActive()) {
      window.setTimeout(() => gyro.rebase(), duration + 20)
    }
    showToast(`已切换到「${view.name}」`)
  }

  const deleteView = (id: string) => {
    const next = savedViews.filter((v) => v.id !== id)
    setSavedViews(next)
    persistSavedViews(next)
    showToast('视角已删除')
  }

  const addText = useCallback(() => {
    const item = createTextItem()
    setTextItems((prev) => [...prev, item])
    setSelectedTextId(item.id)
    setActivePanel('text')
  }, [])

  const updateText = useCallback((id: string, patch: Partial<TextItem>) => {
    setTextItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    )
  }, [])

  const moveText = useCallback((id: string, x: number, y: number) => {
    setTextItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...clampPosition(x, y) } : item)),
    )
  }, [])

  const deleteText = useCallback(
    (id: string) => {
      setTextItems((prev) => prev.filter((item) => item.id !== id))
      setSelectedTextId((current) => (current === id ? null : current))
      showToast('文字已删除')
    },
    [showToast],
  )

  const centerText = useCallback((id: string) => {
    setTextItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, x: 0.5 } : item)),
    )
  }, [])

  const editText = useCallback((id: string) => {
    setSelectedTextId(id)
    setActivePanel('text')
  }, [])

  const saveTextPreset = useCallback(
    (name: string) => {
      if (textItems.length === 0) return
      const preset = createTextPreset(name, textItems)
      const next = [preset, ...textPresets].slice(0, MAX_TEXT_PRESETS)
      setTextPresets(next)
      persistTextPresets(next)
      showToast(`样式「${preset.name}」已保存`)
    },
    [textItems, textPresets, showToast],
  )

  const applyTextPreset = useCallback(
    (id: string) => {
      const preset = textPresets.find((p) => p.id === id)
      if (!preset) return
      const items = presetToItems(preset)
      setTextItems(items)
      setSelectedTextId(items[0]?.id ?? null)
      showToast(`已应用样式「${preset.name}」`)
    },
    [textPresets, showToast],
  )

  const deleteTextPreset = useCallback(
    (id: string) => {
      const next = textPresets.filter((p) => p.id !== id)
      setTextPresets(next)
      persistTextPresets(next)
      showToast('样式已删除')
    },
    [textPresets, showToast],
  )

  const onTextStageSizeChange = useCallback(
    (size: { width: number; height: number }) => setTextStage(size),
    [],
  )

  // Delete / Backspace removes the selected text, unless typing somewhere.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Delete' && event.key !== 'Backspace') return
      if (!selectedTextId) return
      const target = event.target as HTMLElement | null
      if (target?.closest('input, textarea, select, dialog, [contenteditable="true"]')) return
      event.preventDefault()
      deleteText(selectedTextId)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedTextId, deleteText])

  const prepareTextFonts = useCallback(async () => {
    if (textItems.length === 0) return
    const ok = await ensureTextFonts(textItems)
    if (!ok) showToast('部分字体未加载完成，已回退到系统字体')
  }, [textItems, showToast])

  const handleExportPng = async () => {
    if (!studioRef.current || unavailable) return
    setActivePanel(null)
    setBusy('png')
    setHideCrop(true)
    setSelectedTextId(null)
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    await prepareTextFonts()
    try {
      await studioRef.current.exportPng({
        transparent: false,
        solidColor: bgColor,
        cropRect: cropRect ?? undefined,
        outputWidth: preset.width,
        outputHeight: preset.height,
        textItems,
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
    if (!studioRef.current || unavailable) return
    setActivePanel(null)
    setBusy('video')
    setVideoProgress(0)
    setHideCrop(true)
    setSelectedTextId(null)
    await prepareTextFonts()
    try {
      await studioRef.current.exportVideo((t) => setVideoProgress(t), textItems)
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
    <div className={`app ${dragOver ? 'app--drag' : ''}`}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes('Files') || unavailable) return
        event.preventDefault()
        setDragOver(true)
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setDragOver(false)
      }}
      onDrop={onDrop}>
      <header className="topbar">
        <div className="brand">
          <span className="brand-name">Phonorama<span className="brand-period">.</span></span>
          <span className="brand-tag">3D 手机摄影棚</span>
        </div>
        <button type="button" className="source-button" onClick={() => fileInputRef.current?.click()} disabled={unavailable}>
          <img src={source.url} alt="" className="source-thumbnail" />
          <span className="source-copy">
            <span className="source-name" title={source.name}>{source.name}</span>
            <span className="source-detail">{source.detail}</span>
          </span>
          <span className="source-action">{importing ? '载入中…' : source.imported ? '替换截图' : '导入截图'}</span>
        </button>
        <nav className="header-actions" aria-label="工作台操作">
          <button type="button" className="text-button phone-trigger" disabled={!!busy}
            aria-haspopup="dialog" onClick={() => setActivePanel('phone')}>
            <span className={`connection-dot ${gyroDriving ? 'is-connected' : ''}`} aria-hidden="true" />
            {remotePhase === 'connected' ? '手机已连接' : followGyro ? '本机跟随中' : remotePhase === 'waiting' ? '等待手机' : '手机控制'}
          </button>
          <button type="button" className="button button-primary export-trigger" disabled={unavailable}
            aria-haspopup="dialog" onClick={() => setActivePanel('export')}>
            {busy ? '导出中…' : '导出'}
          </button>
        </nav>
      </header>

      <section className="composition-bar" aria-label="作品画幅">
        <span className="eyebrow">{exportKind === 'png' ? '图片画幅' : '视频预览'}</span>
        {exportKind === 'png' ? (
          <label className="size-picker">
            <span className="sr-only">图片导出尺寸</span>
            <select value={presetId} disabled={unavailable} onChange={(event) => changePreset(event.target.value as AppStorePresetId)}>
              {APP_STORE_PRESETS.map((p) => <option value={p.id} key={p.id}>{p.shortLabel}</option>)}
            </select>
          </label>
        ) : (
          <>
            <span className="composition-size">1920 × 1080</span>
            <button className="text-button compact-button" disabled={!!busy} onClick={() => setExportKind('png')}>返回图片</button>
          </>
        )}
        <span className="composition-note">{exportKind === 'png' ? `PNG · ${preset.height > preset.width ? '竖屏' : '横屏'}` : '16:9 · 横屏'}</span>
      </section>

      <main className="stage" ref={stageRef} aria-label="作品预览">
        <div className={`viewport ${exportKind === 'video' ? 'viewport--video' : ''}`} ref={viewportRef}
          style={exportKind === 'video' && videoWidth > 0 ? { width: videoWidth, height: videoWidth * 9 / 16 } : undefined}>
          <PreviewBoundary onError={() => setSceneReady(false)}>
          <Canvas shadows dpr={[1, 2]}
            gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true, powerPreference: 'high-performance' }}
            camera={{ position: [0, 0.08, 2.55], fov: 35, near: 0.1, far: 50 }}>
            <Suspense fallback={null}>
              <StudioScene ref={studioRef} bgColor={bgColor} recording={!!busy}
                onOrbitDragEnd={onOrbitDragEnd} onReady={onSceneReady}
                transparentPreview={transparentBg && exportKind === 'png'} />
            </Suspense>
          </Canvas>
          <CropFrame viewportRef={viewportRef} presetId={presetId} rect={cropRect}
            onRectChange={setCropRect} offset={cropOffset} onOffsetChange={setCropOffset}
            hidden={hideCrop || exportKind === 'video'} disabled={unavailable} />
          <TextLayer
            items={textItems}
            selectedId={selectedTextId}
            interactive={!busy && !importing && !hideCrop}
            onSelect={setSelectedTextId}
            onEdit={editText}
            onMove={moveText}
            onStageSizeChange={onTextStageSizeChange}
          />
          {!sceneReady && <div className="scene-status" role="status">正在准备手机模型…</div>}
          </PreviewBoundary>
        </div>
        {busy && (
          <div className="progress-overlay" role="status">
            <div className="progress-card">
              <span className="eyebrow">{busy === 'video' ? '正在录制作品' : '正在生成图片'}</span>
              <h2>{busy === 'video' ? '让这个角度动起来。' : '保留每一处细节。'}</h2>
              {busy === 'video' ? <progress value={videoProgress} max={1} aria-label="视频录制进度" /> : <progress aria-label="图片导出进度" />}
              <p>{busy === 'video' ? `${Math.round(videoProgress * 100)}% · 请保持此页面在前台` : `${preset.shortLabel} · 不透明 PNG`}</p>
            </div>
          </div>
        )}
        {dragOver && <div className="drag-overlay">松开，将截图放进手机屏幕</div>}
      </main>

      <footer className="workspace-footer">
        <div className="context-tools">
          <div className="background-tools" role="group" aria-label="作品背景">
            <span className="tool-label">背景</span>
            {BG_PRESETS.map((b) => (
              <button key={b.id} type="button" className={`swatch-button ${bgId === b.id ? 'is-selected' : ''}`}
                onClick={() => setBgId(b.id)} disabled={unavailable} aria-pressed={bgId === b.id}
                aria-label={`${b.label}背景`} title={`${b.label}背景`}>
                <span className="swatch" style={{ backgroundColor: b.color }} />
                <span className="swatch-name">{b.label}</span>
              </button>
            ))}
          </div>
          <div className="text-tools">
            <button type="button" className="text-button" disabled={!!busy} onClick={addText}>
              <span className="plus" aria-hidden="true">+</span> 添加文本
            </button>
            {textItems.length > 0 && (
              <button type="button" className="text-button" disabled={!!busy}
                aria-haspopup="dialog" onClick={() => setActivePanel('text')}>
                文字<span className="count">{textItems.length}</span>
              </button>
            )}
          </div>
          <div className="view-tools">
            <button type="button" className="text-button" disabled={unavailable} aria-haspopup="dialog"
              onClick={() => setActivePanel('views')}>视角调整{savedViews.length > 0 && <span className="count">{savedViews.length}</span>}</button>
            <button type="button" className="text-button" disabled={unavailable}
              onClick={() => studioRef.current?.resetCamera()}>重置视角</button>
          </div>
        </div>
        <div className="workspace-hint">
          <span className="desktop-hint">拖动旋转 · 空格拖动平移 · 滚轮缩放</span>
          <span className="mobile-hint">拖动旋转 · 更多调整见「视角调整」</span>
          <button type="button" className="text-button compact-button" onClick={() => setShowHint(true)} aria-haspopup="dialog">帮助</button>
        </div>
      </footer>

      {activePanel === 'views' && !showSaveDialog && (
        <EditorDialog title="视角调整" status={toast} onClose={() => setActivePanel(null)}>
          <p className="dialog-description">微调当前角度，或回到你喜欢的构图。</p>
          <div className="setting-row">
            <span>轴向归零</span>
            <div className="axis-buttons" role="group" aria-label="轴向归零">
              {(['x', 'y', 'z'] as const).map((axis) => (
                <button key={axis} type="button" className="button button-subtle" disabled={unavailable}
                  aria-label={`将 ${axis.toUpperCase()} 轴旋转归零`} onClick={() => studioRef.current?.snapAxis(axis)}>{axis.toUpperCase()} → 0</button>
              ))}
            </div>
          </div>
          <div className="setting-row">
            <span>构图位置</span>
            <button type="button" className="text-button" disabled={unavailable} onClick={() => setCropOffset({ x: 0, y: 0 })}>取景框居中</button>
          </div>
          <div className="section-heading">
            <h3>已保存视角</h3>
            <button type="button" className="text-button" disabled={unavailable} onClick={() => setShowSaveDialog(true)}>保存当前视角</button>
          </div>
          {savedViews.length === 0 ? <p className="empty-note">还没有保存的视角。找到喜欢的角度后，可以在这里记下来。</p> : (
            <ul className="view-list">
              {savedViews.map((view) => (
                <li key={view.id} className="view-item">
                  <button type="button" className="view-item-name" disabled={unavailable}
                    onClick={() => { restoreView(view); setActivePanel(null) }} title={view.name}>{view.name}</button>
                  <button type="button" className="text-button delete-button" disabled={unavailable}
                    aria-label={`删除视角 ${view.name}`} onClick={() => deleteView(view.id)}>删除</button>
                </li>
              ))}
            </ul>
          )}
        </EditorDialog>
      )}

      {showSaveDialog && (
        <EditorDialog title="保存视角" status={toast} onClose={() => { setShowSaveDialog(false); setActivePanel(null) }}>
          <p className="dialog-description">记下手机角度、缩放和平移，以及取景框的位置与尺寸。</p>
          <form onSubmit={(event) => { event.preventDefault(); commitSaveView(); setActivePanel(null) }}>
            <label className="field-label" htmlFor="view-name">视角名称</label>
            <input ref={saveNameRef} id="view-name" className="text-input" value={saveName} maxLength={32}
              placeholder="例如：正面微倾" onChange={(event) => setSaveName(event.target.value)} autoFocus />
            <div className="dialog-actions">
              <button type="button" className="text-button" onClick={() => { setShowSaveDialog(false); setActivePanel(null) }}>取消</button>
              <button type="submit" className="button button-primary" disabled={unavailable}>保存</button>
            </div>
          </form>
        </EditorDialog>
      )}

      {activePanel === 'text' && (
        <EditorDialog title="文字图层" status={toast} onClose={() => setActivePanel(null)}>
          <TextPanel
            items={textItems}
            selectedId={selectedTextId}
            stageHeight={textStage.height || 520}
            disabled={!!busy}
            presets={textPresets}
            onSelect={setSelectedTextId}
            onChange={updateText}
            onAdd={addText}
            onDelete={deleteText}
            onCenter={centerText}
            onSavePreset={saveTextPreset}
            onApplyPreset={applyTextPreset}
            onDeletePreset={deleteTextPreset}
            onDone={() => setActivePanel(null)}
          />
        </EditorDialog>
      )}

      {activePanel === 'phone' && !showConnect && (
        <EditorDialog title="手机控制" status={toast} onClose={() => setActivePanel(null)}>
          <p className="dialog-description">拿起手机，转出你想要的角度。</p>
          <div className="phone-option">
            <div><h3>用另一台手机遥控</h3><p>同一 Wi-Fi 下，扫码连接这台工作台。</p></div>
            {remotePhase === 'connected' ? (
              <div className="setting-row"><span className="connected-label">已连接 · 转动手机即可同步</span><button className="text-button" onClick={stopRemote}>断开</button></div>
            ) : (
              <button className="button button-primary" onClick={() => remotePhase === 'waiting' ? setShowConnect(true) : void startConnectPhone()}>
                {remotePhase === 'waiting' ? '查看连接二维码' : '连接手机'}
              </button>
            )}
          </div>
          <label className="setting-row local-gyro">
            <span><strong>跟随本机陀螺仪</strong><small>仅适用于带运动传感器的设备，需要授权。</small></span>
            <input type="checkbox" checked={followGyro} disabled={!!busy} onChange={() => void toggleFollowGyro()} />
          </label>
        </EditorDialog>
      )}

      {showConnect && remoteRoomId && (
        <EditorDialog title="连接手机" status={toast} onClose={() => { setShowConnect(false); setActivePanel(null) }}>
          <div className="connect-content">
            <p className="dialog-description">{remotePhase === 'connected' ? '已连接，转动手机即可同步。' : '用手机扫码，并允许运动与方向访问。'}</p>
            {qrUrl ? <img className="connect-qr" src={qrUrl} alt="扫码打开手机控制页" width={200} height={200} /> : <p role="status">正在生成局域网地址…</p>}
            {shareReady && <><p className="small-note">或在同一 Wi-Fi 的手机浏览器中打开</p><a className="connect-url" href={controlUrl} target="_blank" rel="noreferrer">{controlUrl}</a></>}
            {shareHintHttps && <p className="small-note">本地开发使用自签名 HTTPS 证书。请先确认地址属于你的电脑，再由你决定是否信任。</p>}
          </div>
          <div className="dialog-actions">
            <button className="text-button" onClick={() => { stopRemote(); setActivePanel(null) }}>{remotePhase === 'waiting' ? '取消连接' : '断开'}</button>
            <button className="button button-subtle" onClick={() => { setShowConnect(false); setActivePanel(null) }}>收起</button>
          </div>
        </EditorDialog>
      )}

      {activePanel === 'export' && (
        <EditorDialog title="导出作品" status={toast} onClose={() => setActivePanel(null)}>
          <div className="segmented" role="group" aria-label="导出类型">
            <button className={exportKind === 'png' ? 'is-selected' : ''} aria-pressed={exportKind === 'png'} onClick={() => setExportKind('png')}>图片</button>
            <button className={exportKind === 'video' ? 'is-selected' : ''} aria-pressed={exportKind === 'video'} onClick={() => setExportKind('video')}>视频</button>
          </div>
          {exportKind === 'png' ? (
            <>
              <p className="dialog-description">只导出取景框内的作品，不包含任何工具。</p>
              <label className="setting-row"><span>尺寸</span><select aria-label="导出图片尺寸" value={presetId} onChange={(event) => changePreset(event.target.value as AppStorePresetId)}>
                {APP_STORE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.shortLabel}</option>)}
              </select></label>
              <div className="setting-row"><span>格式</span><strong>PNG · 不透明背景</strong></div>
              <div className="setting-row"><span>作品背景</span><strong>{BG_PRESETS.find((b) => b.id === bgId)?.label}</strong></div>
              {transparentBg && <p className="notice">你开启了透明预览。导出仍会使用所选的纯色背景。</p>}
            </>
          ) : (
            <>
              <p className="dialog-description">从当前角度开始，轻轻转过 30°。横屏预览已切换，可收起此面板检查构图。</p>
              <div className="setting-row"><span>画幅</span><strong>1920 × 1080 · 横屏</strong></div>
              <div className="setting-row"><span>时长 / 帧率</span><strong>约 4.5 秒 / 30 fps</strong></div>
              <p className="small-note">格式由浏览器支持情况决定（MP4 或 WebM）。视频不使用图片取景框，录制时请保持页面在前台。</p>
            </>
          )}
          <div className="dialog-actions">
            <button className="text-button" onClick={() => setActivePanel(null)}>检查构图</button>
            <button className="button button-primary" disabled={unavailable} onClick={() => void (exportKind === 'png' ? handleExportPng() : handleExportVideo())}>
              {exportKind === 'png' ? '导出图片' : '导出视频'}
            </button>
          </div>
        </EditorDialog>
      )}

      {showHint && (
        <EditorDialog title="操作帮助" onClose={() => setShowHint(false)}>
          <p className="dialog-description">导入截图，调整构图，然后导出。</p>
          <dl className="help-list">
            <div><dt>旋转手机</dt><dd>在作品区域拖动</dd></div>
            <div><dt>平移手机</dt><dd>按住空格，再拖动</dd></div>
            <div><dt>缩放</dt><dd>滚动鼠标滚轮</dd></div>
            <div><dt>移动取景框</dt><dd>拖动框外的「移动取景框」；聚焦后也可用方向键，双击或 Home 键居中</dd></div>
            <div><dt>导入截图</dt><dd>点击顶部导入，也可拖放或粘贴 PNG / JPG / WebP</dd></div>
          </dl>
          <label className="setting-row"><span><strong>透明预览</strong><small>仅改变图片预览；导出仍使用作品背景。</small></span>
            <input type="checkbox" checked={transparentBg} disabled={unavailable} onChange={(event) => setTransparentBg(event.target.checked)} />
          </label>
        </EditorDialog>
      )}

      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
        onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = '' }} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
