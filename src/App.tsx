import { Canvas } from '@react-three/fiber'
import { Suspense, useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { CropFrame } from './components/CropFrame'
import { EditorDialog } from './components/EditorDialog'
import { PreviewBoundary } from './components/PreviewBoundary'
import { TextPanel } from './components/TextPanel'
import {
  APP_STORE_PRESETS,
  cropOptionsForWidth,
  getPreset,
  resolveCropRect,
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
import { KIVOO_STORY, KIVOO_STORY_EN, kivooSlideForIndex, type KivooStory } from './kivoo/storyConfig'
import {
  StudioScene,
  type StudioHandle,
} from './phone/StudioScene'
import { getVideo, isSupportedMedia, isSupportedImage, loadTextureFromFile } from './phone/texture'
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
import { clearSession, fetchBlob, loadSession, saveSession } from './views/persist'
import {
  createInitialSlots,
  slotFileName,
  type ViewSlot,
} from './views/slots'
import { BackgroundPicker } from './components/BackgroundPicker'
import {
  CLASSIC_BG_PRESETS,
  findBackgroundPreset,
  type BackgroundPreset,
} from './backgrounds/presets'
import './App.css'

const BG_PRESETS = CLASSIC_BG_PRESETS

type BgId = (typeof BG_PRESETS)[number]['id']
type BackgroundMode = 'source-blur' | 'solid' | 'gradient' | 'image' | 'custom'
type RemotePhase = 'off' | 'waiting' | 'connected'

/** 「重置视角」回到这个保存的视角；没保存过时回退到出厂角度。 */
const HOME_VIEW_NAME = '封面1'

export default function App() {
  const studioRef = useRef<StudioHandle>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const bgFileInputRef = useRef<HTMLInputElement>(null)
  const viewportRef = useRef<HTMLDivElement | null>(null)
  const saveNameRef = useRef<HTMLInputElement>(null)
  const hostRef = useRef<HostSession | null>(null)

  const targetUploadPhoneRef = useRef<1 | 2>(1)
  const slotBlobsRef = useRef<Map<string, Blob>>(new Map())
  const slotBlobs2Ref = useRef<Map<string, Blob>>(new Map())

  const [bgId, setBgId] = useState<BgId>('gray')
  const [bgSolidColor, setBgSolidColor] = useState<string>('#E8EAED')
  const [bgGradient, setBgGradient] = useState<string>(
    'linear-gradient(140deg, #ff6432 12.8%, #ff0065 43.52%, #7b2eff 84.34%)',
  )
  const [bgPresetId, setBgPresetId] = useState<string>('gray')
  const [bgPresetImage, setBgPresetImage] = useState<{ url: string; name: string } | null>(null)
  const [showBgPicker, setShowBgPicker] = useState(false)
  const [bgImage, setBgImage] = useState<{ url: string; name: string } | null>(null)
  const [backgroundMode, setBackgroundMode] = useState<BackgroundMode>('source-blur')
  const [backgroundBlur, setBackgroundBlur] = useState(65)
  const [transparentBg, setTransparentBg] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [busy, setBusy] = useState<'png' | 'video' | null>(null)
  const [videoProgress, setVideoProgress] = useState(0)
  const [toast, setToast] = useState<string | null>(null)
  const [showHint, setShowHint] = useState(false)
  const [cleanKivooPreview, setCleanKivooPreview] = useState(false)
  const [activeKivooStory, setActiveKivooStory] = useState<KivooStory>(KIVOO_STORY)
  const [confirmClear, setConfirmClear] = useState(false)
  const [activePanel, setActivePanel] = useState<'views' | 'phone' | 'export' | 'text' | null>(null)
  const [videoMotion, setVideoMotion] = useState<'fixed' | 'rotate'>('fixed')
  const [videoAudio, setVideoAudio] = useState(true)
  const [videoTime, setVideoTime] = useState(0)
  const [videoPlaying, setVideoPlaying] = useState(false)
  const [exportKind, setExportKind] = useState<'png' | 'video'>('png')
  /** Six independent views; the 3D scene shows whichever one is active. */
  const [slots, setSlots] = useState<ViewSlot[]>(createInitialSlots)
  const [activeId, setActiveId] = useState<string>('slot-1')
  const [exportScope, setExportScope] = useState<'current' | 'all'>('current')
  const [exportJob, setExportJob] = useState<{ done: number; total: number } | null>(null)
  const [importing, setImporting] = useState(false)
  const [sceneReady, setSceneReady] = useState(false)
  const stageRef = useRef<HTMLDivElement>(null)
  const importSequence = useRef(0)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [hideCrop, setHideCrop] = useState(false)
  const [cropRect, setCropRect] = useState<CropRect | null>(null)
  const [savedViews, setSavedViews] = useState<SavedView[]>(() => loadSavedViews())
  const [showSaveDialog, setShowSaveDialog] = useState(false)
  const [saveName, setSaveName] = useState('')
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

  const bgColor = backgroundMode === 'solid'
    ? (bgSolidColor || (BG_PRESETS.find((b) => b.id === bgId)?.color ?? '#E8EAED'))
    : (BG_PRESETS.find((b) => b.id === bgId)?.color ?? '#E8EAED')

  const handleSelectBackgroundPreset = useCallback((presetItem: BackgroundPreset) => {
    setBgPresetId(presetItem.id)
    if (presetItem.type === 'solid') {
      setBackgroundMode('solid')
      setBgSolidColor(presetItem.value)
      const matchingClassic = BG_PRESETS.find((b) => b.id === presetItem.id || b.color.toLowerCase() === presetItem.value.toLowerCase())
      if (matchingClassic) setBgId(matchingClassic.id)
    } else if (presetItem.type === 'gradient') {
      setBackgroundMode('gradient')
      setBgGradient(presetItem.value)
    } else if (presetItem.type === 'image') {
      setBackgroundMode('image')
      setBgPresetImage({ url: presetItem.value, name: presetItem.name })
    }
  }, [])

  const activeIndex = Math.max(0, slots.findIndex((s) => s.id === activeId))
  const activeSlot = slots[activeIndex] ?? slots[0]!
  const { source, textItems, presetId, cropOffset } = activeSlot
  const preset = getPreset(presetId)
  const activeKivooDesign = cleanKivooPreview ? kivooSlideForIndex(activeIndex, activeKivooStory) : null
  const sourceBackdropUrl = getVideo(activeSlot.texture) ? null : activeSlot.source.url
  const previewBgImageUrl = backgroundMode === 'custom'
    ? (bgImage?.url ?? null)
    : backgroundMode === 'image'
      ? (bgPresetImage?.url ?? null)
      : backgroundMode === 'source-blur'
        ? sourceBackdropUrl
        : null
  const previewUsesSourceBlur = backgroundMode === 'source-blur' && !!previewBgImageUrl

  // Agent bridge: exposes live geometry + design tokens so automated tuning can
  // reason about layout without requiring a human to paste screenshots back.
  useEffect(() => {
    type AgentWindow = typeof window & {
      __PHONORAMA_AGENT__?: {
        design: KivooStory
        getLayoutReport: () => unknown
      }
    }
    const agentWindow = window as AgentWindow
    agentWindow.__PHONORAMA_AGENT__ = {
      design: activeKivooStory,
      getLayoutReport: () => {
        const viewport = viewportRef.current?.getBoundingClientRect()
        const phone = studioRef.current?.getPhoneViewportBounds() ?? null
        const textRects = [...document.querySelectorAll<HTMLElement>('.text-item')].map((el, index) => {
          const r = el.getBoundingClientRect()
          return {
            role: index === 0 ? 'brand' : index === 1 ? 'title' : `text-${index + 1}`,
            text: el.textContent?.trim() ?? '',
            left: viewport ? r.left - viewport.left : r.left,
            right: viewport ? r.right - viewport.left : r.right,
            top: viewport ? r.top - viewport.top : r.top,
            bottom: viewport ? r.bottom - viewport.top : r.bottom,
            width: r.width,
            height: r.height,
          }
        })
        const brand = textRects.find((x) => x.role === 'brand') ?? null
        const title = textRects.find((x) => x.role === 'title') ?? null
        const width = viewport?.width ?? 0
        const height = viewport?.height ?? 0
        const crop = cropRect ?? { x: 0, y: 0, width, height }
        const scaleX = activeKivooStory.canvas.width / Math.max(1, crop.width)
        const scaleY = activeKivooStory.canvas.height / Math.max(1, crop.height)
        const toOutputRect = (rect: { left: number; right: number; top: number; bottom: number; width: number; height: number } | null) =>
          rect
            ? {
                left: (rect.left - crop.x) * scaleX,
                right: (rect.right - crop.x) * scaleX,
                top: (rect.top - crop.y) * scaleY,
                bottom: (rect.bottom - crop.y) * scaleY,
                width: rect.width * scaleX,
                height: rect.height * scaleY,
              }
            : null
        const brandOutput = brand ? { ...brand, ...toOutputRect(brand) } : null
        const titleOutput = title ? { ...title, ...toOutputRect(title) } : null
        const phoneOutput = phone ? { ...phone, ...toOutputRect(phone) } : null
        const safe = {
          left: activeKivooStory.canvas.width * activeKivooStory.safeArea.horizontalRatio,
          right: activeKivooStory.canvas.width * (1 - activeKivooStory.safeArea.horizontalRatio),
          top: activeKivooStory.canvas.height * activeKivooStory.safeArea.topRatio,
          bottom: activeKivooStory.canvas.height * (1 - activeKivooStory.safeArea.bottomRatio),
        }
        const titlePhoneGapOutputPx = titleOutput && phoneOutput ? phoneOutput.top - titleOutput.bottom : null
        const issues: string[] = []
        for (const item of [brandOutput, titleOutput]) {
          if (!item) continue
          if (item.left < safe.left || item.right > safe.right) issues.push(`${item.role}:horizontal-safe-area`)
          if (item.top < safe.top) issues.push(`${item.role}:top-safe-area`)
          if (item.bottom > safe.bottom) issues.push(`${item.role}:bottom-safe-area`)
        }
        if (titlePhoneGapOutputPx != null && titlePhoneGapOutputPx < activeKivooStory.safeArea.minTitlePhoneGapPx) issues.push('title-phone-gap')
        if (phoneOutput && (phoneOutput.left < 0 || phoneOutput.right > activeKivooStory.canvas.width || phoneOutput.top < 0 || phoneOutput.bottom > activeKivooStory.canvas.height)) issues.push('phone-outside-output')
        return {
          slideIndex: activeIndex,
          slideId: activeKivooDesign?.id ?? null,
          canvas: activeKivooStory.canvas,
          stage: viewport ? { width, height } : null,
          crop,
          scale: { x: scaleX, y: scaleY },
          design: activeKivooDesign,
          safeArea: { ...safe, minTitlePhoneGapPx: activeKivooStory.safeArea.minTitlePhoneGapPx },
          elementsStage: { brand, title, phone },
          elements: { brand: brandOutput, title: titleOutput, phone: phoneOutput },
          metrics: {
            brandTitleGapOutputPx: brandOutput && titleOutput ? titleOutput.top - brandOutput.bottom : null,
            titlePhoneGapOutputPx,
          },
          issues,
          ok: issues.length === 0,
        }
      },
    }
    return () => {
      delete agentWindow.__PHONORAMA_AGENT__
    }
  }, [activeIndex, activeKivooDesign, activeKivooStory, cleanKivooPreview, cropRect, textItems])

  /** Write a patch onto the active slot only. */
  const patchActive = useCallback(
    (patch: Partial<ViewSlot>) => {
      setSlots((prev) =>
        prev.map((slot) => (slot.id === activeId ? { ...slot, ...patch } : slot)),
      )
    },
    [activeId],
  )

  const updateActiveText = useCallback(
    (updater: (items: TextItem[]) => TextItem[]) => {
      setSlots((prev) =>
        prev.map((slot) =>
          slot.id === activeId ? { ...slot, textItems: updater(slot.textItems) } : slot,
        ),
      )
    },
    [activeId],
  )

  const [renamingId, setRenamingId] = useState<string | null>(null)
  const [renameDraft, setRenameDraft] = useState('')

  const startRenaming = (slot: ViewSlot) => {
    if (busy || importing) return
    setRenamingId(slot.id)
    setRenameDraft(slot.name)
  }

  /** Empty input keeps the old name; Escape cancels via the keydown handler. */
  const commitRename = () => {
    const id = renamingId
    setRenamingId(null)
    if (!id) return
    const name = renameDraft.trim().slice(0, 24)
    if (!name) return
    setSlots((prev) => prev.map((slot) => (slot.id === id ? { ...slot, name } : slot)))
  }

  /** Crop rect for a slot, computed the same way the on-screen frame is. */
  const cropRectForSlot = useCallback((slot: ViewSlot): CropRect | undefined => {
    const el = viewportRef.current
    if (!el) return undefined
    const w = el.clientWidth
    const h = el.clientHeight
    const p = getPreset(slot.presetId)
    return resolveCropRect(w, h, slot.cropOffset, cropOptionsForWidth(w, p.width / p.height))
  }, [])

  /**
   * Store the live 3D state (pose + screen texture + thumbnail) back into the
   * active slot. Everything else already lives in React state.
   */
  const snapshotActive = useCallback(() => {
    const handle = studioRef.current
    if (!handle) return
    const pose = handle.getPose()
    const fallback = handle.getDefaultTexture()
    const texture = handle.getScreenTexture()
    const texture2 = handle.getScreenTexture2()
    const thumb = handle.captureThumbnail(220)
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.id !== activeId) return slot
        return {
          ...slot,
          pose,
          // Keep null when the phone still shows the shared sample texture.
          texture: texture && texture !== fallback ? texture : slot.texture,
          texture2: texture2 ?? slot.texture2,
          thumbnail: thumb ?? slot.thumbnail,
        }
      }),
    )
  }, [activeId])

  /** Load one slot's data into the single 3D scene. */
  const applySlot = useCallback((slot: ViewSlot, animate: boolean) => {
    const handle = studioRef.current
    if (!handle) return
    const tex = slot.texture ?? handle.getDefaultTexture()
    if (tex) handle.setScreenTexture(tex)
    handle.setScreenTexture2(slot.texture2 ?? null)
    handle.applyPose(slot.pose, animate ? 260 : 1)
  }, [])

  const showToast = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(msg)
    toastTimer.current = setTimeout(() => setToast(null), 4200)
  }, [])

  const switchTo = useCallback(
    (id: string) => {
      if (id === activeId || busy || importing) return
      snapshotActive()
      const target = slots.find((slot) => slot.id === id)
      if (!target) return
      setActiveId(id)
      setSelectedTextId(null)
      applySlot(target, true)
      showToast(`已切换到「${target.name}」`)
    },
    [activeId, applySlot, busy, importing, showToast, slots, snapshotActive],
  )

  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current) }, [])
  // Screen blob URLs belong to a slot and are revoked when that slot re-imports.
  // (Switching views must not revoke another slot's still-visible image.)
  useEffect(() => () => { if (bgImage?.url.startsWith('blob:')) URL.revokeObjectURL(bgImage.url) }, [bgImage?.url])
  const onSceneReady = useCallback(() => setSceneReady(true), [])

  // Restore the last session once the scene can receive textures. Runs once;
  // the home-view effect below still owns the initial pose (「封面1」).
  const restoredRef = useRef(false)
  const hydratedRef = useRef(false)
  useEffect(() => {
    if (!sceneReady || restoredRef.current) return
    restoredRef.current = true
    let cancelled = false
    void (async () => {
      try {
        const saved = await loadSession()
        if (!saved || cancelled) return
        const restoredSlots = await Promise.all(
          slots.map(async (slot) => {
            const p = saved.slots.find((s) => s.id === slot.id)
            if (!p) return slot
            let texture = slot.texture
            let source = slot.source
            if (p.sourceBlob) {
              slotBlobsRef.current.set(slot.id, p.sourceBlob)
              try {
                texture = await loadTextureFromFile(p.sourceBlob)
                source = {
                  url: URL.createObjectURL(p.sourceBlob),
                  name: p.sourceName,
                  detail: p.sourceDetail,
                  imported: true,
                }
              } catch {
                /* keep the sample screenshot */
              }
            }
            let texture2 = slot.texture2
            let source2 = slot.source2
            if (p.sourceBlob2) {
              slotBlobs2Ref.current.set(slot.id, p.sourceBlob2)
              try {
                texture2 = await loadTextureFromFile(p.sourceBlob2)
                source2 = {
                  url: URL.createObjectURL(p.sourceBlob2),
                  name: p.sourceName2 ?? '手机 2 素材',
                  detail: p.sourceDetail2 ?? '',
                  imported: true,
                }
              } catch {
                /* keep null */
              }
            }
            return {
              ...slot,
              name: p.name,
              texture,
              source,
              phoneCount: p.phoneCount ?? 1,
              dualLayout: p.dualLayout ?? 'side-by-side',
              dualScale: p.dualScale ?? 1.0,
              dualSpacing: p.dualSpacing ?? 1.0,
              texture2,
              source2,
              pose: p.pose,
              presetId: p.presetId,
              cropOffset: { ...p.cropOffset },
              textItems: p.textItems,
            }
          }),
        )
        if (cancelled) return
        setSlots(restoredSlots)
        if (restoredSlots.some((s) => s.id === saved.activeId)) setActiveId(saved.activeId)
        const active = restoredSlots.find((s) => s.id === saved.activeId) ?? restoredSlots[0]
        if (active?.texture) studioRef.current?.setScreenTexture(active.texture)
        if (active?.texture2) studioRef.current?.setScreenTexture2(active.texture2)
        if (BG_PRESETS.some((b) => b.id === saved.bgId)) setBgId(saved.bgId as BgId)
        if (saved.bgGradient) setBgGradient(saved.bgGradient)
        if (saved.bgPresetId) setBgPresetId(saved.bgPresetId)
        if (saved.bgPresetUrl) setBgPresetImage({ url: saved.bgPresetUrl, name: '预设壁纸' })
        setBackgroundMode(saved.backgroundMode ?? (saved.bgImageBlob ? 'custom' : 'source-blur'))
        if (typeof saved.backgroundBlur === 'number') {
          setBackgroundBlur(Math.max(0, Math.min(100, saved.backgroundBlur)))
        }
        if (saved.bgImageBlob) {
          bgBlobRef.current = saved.bgImageBlob
          setBgImage({ url: URL.createObjectURL(saved.bgImageBlob), name: saved.bgImageName || '背景图' })
        }
        if (restoredSlots.some((s) => s.source.imported || s.source2?.imported || s.textItems.length > 0)) {
          showToast('已恢复上次的编辑状态')
        }
      } finally {
        hydratedRef.current = true
      }
    })()
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sceneReady, showToast])

  // Session save — a refresh or reopen restores everything above. Runs
  // debounced while editing, and immediately when the tab closes or hides,
  // so sub-second edits are never lost to the debounce window. Blobs are
  // kept in memory (below) so the close-time flush starts its IndexedDB
  // transaction without waiting on any fetch.
  const bgBlobRef = useRef<Blob | null>(null)
  const saveSessionNow = useCallback(() => {
    if (!sceneReady || !hydratedRef.current) return
    void (async () => {
      const persisted = await Promise.all(
        slots.map(async (slot) => ({
          id: slot.id,
          name: slot.name,
          sourceBlob: slot.source.imported
            ? slotBlobsRef.current.get(slot.id) ?? await fetchBlob(slot.source.url)
            : null,
          sourceName: slot.source.name,
          sourceDetail: slot.source.detail,
          phoneCount: slot.phoneCount ?? 1,
          dualLayout: slot.dualLayout ?? 'side-by-side',
          dualScale: slot.dualScale ?? 1.0,
          dualSpacing: slot.dualSpacing ?? 1.0,
          sourceBlob2: slot.source2?.imported
            ? slotBlobs2Ref.current.get(slot.id) ?? (slot.source2.url ? await fetchBlob(slot.source2.url) : null)
            : null,
          sourceName2: slot.source2?.name,
          sourceDetail2: slot.source2?.detail,
          pose: slot.pose,
          presetId: slot.presetId,
          cropOffset: { ...slot.cropOffset },
          textItems: slot.textItems,
        })),
      )
      await saveSession({
        version: 1,
        activeId,
        slots: persisted,
        bgId,
        bgImageBlob: bgImage ? bgBlobRef.current ?? await fetchBlob(bgImage.url) : null,
        bgImageName: bgImage?.name ?? '',
        backgroundMode,
        backgroundBlur,
        bgGradient,
        bgPresetId,
        bgPresetUrl: bgPresetImage?.url,
      })
    })()
  }, [slots, activeId, bgId, bgImage, backgroundMode, backgroundBlur, bgGradient, bgPresetId, bgPresetImage, sceneReady])

  useEffect(() => {
    if (!sceneReady || !hydratedRef.current) return
    const timer = window.setTimeout(saveSessionNow, 900)
    return () => window.clearTimeout(timer)
  }, [saveSessionNow, sceneReady])

  useEffect(() => {
    const flush = () => saveSessionNow()
    const onVisibility = () => { if (document.visibilityState === 'hidden') flush() }
    window.addEventListener('pagehide', flush)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('pagehide', flush)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [saveSessionNow])

  // On first load, start from the saved 「封面1」 view when it exists, so the
  // initial composition matches what 重置视角 restores. Runs once per session.
  const homeAppliedRef = useRef(false)
  useEffect(() => {
    if (!sceneReady || homeAppliedRef.current) return
    homeAppliedRef.current = true
    const home = savedViews.find((v) => v.name.trim() === HOME_VIEW_NAME)
    if (home) studioRef.current?.applyPose(home, 1)
  }, [sceneReady, savedViews])

  // Give the view being edited a thumbnail too (switching only snapshots the
  // one we are leaving).
  useEffect(() => {
    if (!sceneReady) return
    const timer = window.setTimeout(() => {
      const thumb = studioRef.current?.captureThumbnail(220)
      if (!thumb) return
      setSlots((prev) =>
        prev.map((slot) => (slot.id === activeId ? { ...slot, thumbnail: thumb } : slot)),
      )
    }, 700)
    return () => window.clearTimeout(timer)
  }, [sceneReady, activeId])

  const unavailable = !!busy || importing || !sceneReady

  const onOrbitDragEnd = useCallback(() => {
    if (gyro.isActive()) gyro.rebase()
    // Keep the active slot's pose (and card thumbnail) current so the
    // persisted session and the view picker reflect the last drag.
    snapshotActive()
  }, [gyro, snapshotActive])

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

  const loadKivooStory = useCallback(async (story: KivooStory = KIVOO_STORY) => {
    if (busy || !studioRef.current) return
    setImporting(true)
    try {
      const next = await Promise.all(slots.map(async (slot, index) => {
        const design = kivooSlideForIndex(index, story)
        const response = await fetch(design.source)
        if (!response.ok) throw new Error(`Kivoo screenshot ${design.id} missing`)
        const blob = await response.blob()
        slotBlobsRef.current.set(slot.id, blob)
        const texture = await loadTextureFromFile(blob)
        const image = texture.image as HTMLImageElement
        const url = URL.createObjectURL(blob)
        if (slot.source.url.startsWith('blob:')) URL.revokeObjectURL(slot.source.url)
        return {
          ...slot,
          name: design.name,
          texture,
          source: { url, name: `${design.id}.png`, detail: `${image.width} × ${image.height} px`, imported: true },
          pose: design.phonePose,
          presetId: design.presetId,
          cropOffset: { x: 0, y: 0 },
          textItems: [
            createTextItem({
              text: story.brandText,
              ...design.brand,
              align: 'center',
            }),
            createTextItem({
              text: design.headline,
              ...design.title,
              align: 'center',
            }),
          ],
        }
      }))
      setActiveKivooStory(story)
      setSlots(next)
      setActiveId(next[0]?.id ?? 'slot-1')
      setBgId('warm')
      setBgImage(null)
      setBackgroundMode('source-blur')
      setSelectedTextId(null)
      setCleanKivooPreview(true)
      if (next[0]) applySlot(next[0], false)
      showToast(story === KIVOO_STORY_EN ? '已载入 Kivoo 英文 App Store 方案' : '已载入 Kivoo 六张 App Store 方案')
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Kivoo 方案载入失败')
    } finally {
      setImporting(false)
    }
  }, [applySlot, busy, showToast, slots])

  const activeVideo = getVideo(slots.find(slot => slot.id === activeId)?.texture)
  useEffect(() => {
    setVideoTime(activeVideo?.currentTime ?? 0)
    setVideoPlaying(false)
    if (!activeVideo) return
    const update = () => { setVideoTime(activeVideo.currentTime); setVideoPlaying(!activeVideo.paused) }
    for (const event of ['timeupdate', 'play', 'pause', 'ended']) activeVideo.addEventListener(event, update)
    return () => {
      activeVideo.pause()
      for (const event of ['timeupdate', 'play', 'pause', 'ended']) activeVideo.removeEventListener(event, update)
    }
  }, [activeVideo])

  const triggerPhoneUpload = useCallback((phoneIndex: 1 | 2) => {
    targetUploadPhoneRef.current = phoneIndex
    fileInputRef.current?.click()
  }, [])

  const importFile = useCallback(
    async (file: File | Blob, explicitPhone?: 1 | 2) => {
      if (busy || !studioRef.current) return
      if (!isSupportedMedia(file)) {
        showToast('请使用图片或 MP4 / WebM 视频')
        return
      }
      const targetPhone = explicitPhone ?? targetUploadPhoneRef.current
      const sequence = ++importSequence.current
      setImporting(true)
      setCleanKivooPreview(false)
      try {
        const tex = await loadTextureFromFile(file)
        if (sequence !== importSequence.current) { tex.dispose(); return }
        if (!studioRef.current) { tex.dispose(); return }

        const img = tex.image as HTMLImageElement
        const url = URL.createObjectURL(file)
        const nextSource = {
          url,
          name: file instanceof File ? file.name : (targetPhone === 2 ? '手机 2 截图' : '粘贴的截图'),
          detail: getVideo(tex)
            ? `${getVideo(tex)!.videoWidth} × ${getVideo(tex)!.videoHeight} · ${getVideo(tex)!.duration.toFixed(1)} 秒`
            : `${img.width} × ${img.height} px`,
          imported: true,
        }

        if (targetPhone === 2) {
          const previous2 = studioRef.current.getScreenTexture2()
          studioRef.current.setScreenTexture2(tex, {
            disposePrevious: previous2 != null,
          })
          slotBlobs2Ref.current.set(activeId, file)
          setSlots((prev) =>
            prev.map((slot) => {
              if (slot.id !== activeId) return slot
              if (slot.source2?.url.startsWith('blob:')) URL.revokeObjectURL(slot.source2.url)
              return { ...slot, source2: nextSource, texture2: tex }
            }),
          )
          showToast('素材已应用到手机 2')
        } else {
          const fallback = studioRef.current.getDefaultTexture()
          const previous = studioRef.current.getScreenTexture()
          studioRef.current.setScreenTexture(tex, {
            disposePrevious: previous != null && previous !== fallback,
          })
          slotBlobsRef.current.set(activeId, file)
          setSlots((prev) =>
            prev.map((slot) => {
              if (slot.id !== activeId) return slot
              if (slot.source.url.startsWith('blob:')) URL.revokeObjectURL(slot.source.url)
              return { ...slot, source: nextSource, texture: tex }
            }),
          )
          showToast('素材已应用到手机 1')
        }
      } catch {
        showToast('素材加载失败，请尝试 H.264 MP4 或图片')
      } finally {
        if (sequence === importSequence.current) setImporting(false)
      }
    },
    [activeId, showToast, busy],
  )

  const clearPhone2 = useCallback(() => {
    slotBlobs2Ref.current.delete(activeId)
    studioRef.current?.setScreenTexture2(null)
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.id !== activeId) return slot
        if (slot.source2?.url.startsWith('blob:')) URL.revokeObjectURL(slot.source2.url)
        return { ...slot, source2: null, texture2: null }
      }),
    )
    showToast('已清空手机 2 素材')
  }, [activeId, showToast])

  const importBgFile = useCallback(
    (file: File | Blob) => {
      if (!isSupportedImage(file)) {
        showToast('请使用 PNG / JPG / WebP 图片')
        return
      }
      const url = URL.createObjectURL(file)
      bgBlobRef.current = file
      setBgImage((prev) => {
        if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url)
        return { url, name: file instanceof File ? file.name : '粘贴的图片' }
      })
      setBackgroundMode('custom')
      showToast('背景图已应用')
    },
    [showToast],
  )

  const clearBgImage = useCallback(() => {
    bgBlobRef.current = null
    setBgImage((prev) => {
      if (prev?.url.startsWith('blob:')) URL.revokeObjectURL(prev.url)
      return null
    })
  }, [])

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
    patchActive({ presetId: nextPresetId, cropOffset: { x: 0, y: 0 } })
  }

  const switchToDualPhone = () => {
    const isPortrait = preset.height > preset.width
    patchActive({
      phoneCount: 2,
      ...(isPortrait ? { presetId: 'canvas-16-9', cropOffset: { x: 0, y: 0 } } : {}),
    })
    if (isPortrait) {
      showToast('已切换为双手机，取景框已自动适配 16:9 宽画幅')
    } else {
      showToast('已切换为双手机模式')
    }
  }

  /** In the export dialog the size is a batch-wide choice: apply to every view. */
  const changeExportPreset = (nextPresetId: AppStorePresetId) => {
    if (exportScope === 'all') {
      setSlots((prev) =>
        prev.map((slot) => ({ ...slot, presetId: nextPresetId, cropOffset: { x: 0, y: 0 } })),
      )
      return
    }
    changePreset(nextPresetId)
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
    if (!file) return
    if (activeSlot.phoneCount === 2 && viewportRef.current) {
      const rect = viewportRef.current.getBoundingClientRect()
      const isRightHalf = e.clientX > rect.left + rect.width / 2
      void importFile(file, isRightHalf ? 2 : 1)
    } else {
      void importFile(file, 1)
    }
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
      patchActive({ presetId: view.crop.presetId, cropOffset: { ...view.crop.offset } })
    }
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 300
    studioRef.current?.applyPose(view, duration)
    if (gyro.isActive()) {
      window.setTimeout(() => gyro.rebase(), duration + 20)
    }
    showToast(`已切换到「${view.name}」`)
  }

  const resetToHomeView = () => {
    const home = savedViews.find((v) => v.name.trim() === HOME_VIEW_NAME)
    if (home) {
      restoreView(home)
      return
    }
    studioRef.current?.resetCamera()
    showToast(`未找到保存的视角「${HOME_VIEW_NAME}」，已恢复默认`)
  }

  const clearConfirmTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (clearConfirmTimer.current) clearTimeout(clearConfirmTimer.current) }, [])

  /** Two-step clear: first click arms, second click (within 4s) wipes everything. */
  const handleClearSession = () => {
    if (!confirmClear) {
      setConfirmClear(true)
      if (clearConfirmTimer.current) clearTimeout(clearConfirmTimer.current)
      clearConfirmTimer.current = setTimeout(() => setConfirmClear(false), 4000)
      return
    }
    if (clearConfirmTimer.current) clearTimeout(clearConfirmTimer.current)
    setConfirmClear(false)
    setSlots((prev) => {
      for (const slot of prev) {
        slot.texture?.dispose()
        slot.texture2?.dispose()
        if (slot.source.url.startsWith('blob:')) URL.revokeObjectURL(slot.source.url)
        if (slot.source2?.url.startsWith('blob:')) URL.revokeObjectURL(slot.source2.url)
      }
      return createInitialSlots()
    })
    slotBlobsRef.current.clear()
    slotBlobs2Ref.current.clear()
    studioRef.current?.setScreenTexture2(null)
    setActiveId('slot-1')
    setSelectedTextId(null)
    clearBgImage()
    setBgId('gray')
    setBackgroundMode('source-blur')
    setBackgroundBlur(65)
    void clearSession()
    showToast('已清空，从空白开始')
  }

  const deleteView = (id: string) => {
    const next = savedViews.filter((v) => v.id !== id)
    setSavedViews(next)
    persistSavedViews(next)
    showToast('视角已删除')
  }

  const addText = useCallback(() => {
    const item = createTextItem()
    updateActiveText((prev) => [...prev, item])
    setSelectedTextId(item.id)
    setActivePanel('text')
  }, [updateActiveText])

  const updateText = useCallback(
    (id: string, patch: Partial<TextItem>) => {
      updateActiveText((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      )
    },
    [updateActiveText],
  )

  const moveText = useCallback(
    (id: string, x: number, y: number) => {
      updateActiveText((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...clampPosition(x, y) } : item)),
      )
    },
    [updateActiveText],
  )

  const deleteText = useCallback(
    (id: string) => {
      updateActiveText((prev) => prev.filter((item) => item.id !== id))
      setSelectedTextId((current) => (current === id ? null : current))
      showToast('文字已删除')
    },
    [showToast, updateActiveText],
  )

  const centerText = useCallback(
    (id: string) => {
      updateActiveText((prev) =>
        prev.map((item) => (item.id === id ? { ...item, x: 0.5 } : item)),
      )
    },
    [updateActiveText],
  )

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
      updateActiveText(() => items)
      setSelectedTextId(items[0]?.id ?? null)
      showToast(`已应用样式「${preset.name}」`)
    },
    [textPresets, showToast, updateActiveText],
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

  /** Wait a few frames so a pose / texture change is on screen before capture. */
  const nextFrames = (count: number) =>
    new Promise<void>((resolve) => {
      let left = count
      const tick = () => {
        left -= 1
        if (left <= 0) resolve()
        else requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })

  const exportSlot = async (slot: ViewSlot, index: number) => {
    const handle = studioRef.current
    if (!handle) return
    const target = getPreset(slot.presetId)
    await handle.exportPng({
      transparent: false,
      solidColor: bgColor,
      bgGradient: backgroundMode === 'gradient' ? bgGradient : null,
      bgImageUrl: backgroundMode === 'custom'
        ? (bgImage?.url ?? null)
        : backgroundMode === 'image'
          ? (bgPresetImage?.url ?? null)
          : backgroundMode === 'source-blur' && !getVideo(slot.texture)
            ? slot.source.url
            : null,
      bgImageMode: backgroundMode === 'source-blur' ? 'blur-fill' : 'contain-over-blur',
      bgBlurStrength: backgroundBlur,
      cropRect: cropRectForSlot(slot),
      outputWidth: target.width,
      outputHeight: target.height,
      textItems: slot.textItems,
      filename: slotFileName(slot, index, target.shortLabel),
    })
  }

  const handleExportPng = async () => {
    if (!studioRef.current || unavailable) return
    const batch = exportScope === 'all'
    const order = batch ? slots : [activeSlot]
    setActivePanel(null)
    setBusy('png')
    setHideCrop(true)
    setSelectedTextId(null)
    setExportJob(batch ? { done: 0, total: order.length } : null)
    await nextFrames(1)
    // Every slot's copy may need its own webfont.
    await ensureTextFonts(order.flatMap((slot) => slot.textItems))
    let failed = 0
    try {
      for (const [i, slot] of order.entries()) {
        setExportJob(batch ? { done: i, total: order.length } : null)
        // Load this view into the single scene, then capture it.
        applySlot(slot, false)
        await nextFrames(3)
        // Free win: the scene is showing this view, so refresh its thumbnail.
        const thumb = studioRef.current?.captureThumbnail(220)
        if (thumb) {
          setSlots((prev) =>
            prev.map((s) => (s.id === slot.id ? { ...s, thumbnail: thumb } : s)),
          )
        }
        try {
          await exportSlot(slot, i)
        } catch {
          failed += 1
        }
      }
      setExportJob(batch ? { done: order.length, total: order.length } : null)
      if (failed > 0) showToast(`${failed} 个视图导出失败`)
      else if (batch) showToast(`已导出 ${order.length} 张图片`)
      else showToast(`已导出 App Store 尺寸 ${preset.shortLabel}`)
    } finally {
      // Leave the studio on the view the user was editing.
      applySlot(activeSlot, false)
      await nextFrames(1)
      setHideCrop(false)
      setBusy(null)
      setExportJob(null)
    }
  }

  const handleExportVideo = async () => {
    if (!studioRef.current || unavailable || !cropRect) return
    setActivePanel(null)
    setBusy('video')
    setVideoProgress(0)
    setHideCrop(true)
    setSelectedTextId(null)
    try {
      await prepareTextFonts()
      await studioRef.current.exportVideo(
        (t) => setVideoProgress(t),
        textItems,
        backgroundMode === 'custom'
          ? (bgImage?.url ?? null)
          : backgroundMode === 'image'
            ? (bgPresetImage?.url ?? null)
            : backgroundMode === 'source-blur'
              ? sourceBackdropUrl
              : null,
        videoMotion,
        videoAudio,
        { cropRect, width: preset.width, height: preset.height },
        backgroundMode === 'source-blur' ? 'blur-fill' : 'contain-over-blur',
        backgroundBlur,
      )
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

  const bgLayerStyle: CSSProperties =
    !cropRect
      ? { inset: 0 }
      : {
          left: cropRect.x,
          top: cropRect.y,
          width: cropRect.width,
          height: cropRect.height,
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
      <nav className="view-strip" aria-label="视图切换">
        <span className="strip-title" aria-hidden="true">视图</span>
        <button type="button" className="text-button" disabled={unavailable} onClick={() => void loadKivooStory(KIVOO_STORY)}>载入 Kivoo 6 张</button>
        <button type="button" className="text-button" disabled={unavailable} onClick={() => void loadKivooStory(KIVOO_STORY_EN)}>载入 Kivoo EN</button>
        {slots.map((slot, index) => (
          <div key={slot.id} className="slot-wrap">
            {renamingId === slot.id ? (
              <input className="slot-rename" value={renameDraft} autoFocus maxLength={24}
                aria-label={`重命名 ${slot.name}`}
                onChange={(event) => setRenameDraft(event.target.value)}
                onBlur={commitRename}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') commitRename()
                  if (event.key === 'Escape') setRenamingId(null)
                }} />
            ) : (
              <button type="button"
                className={`slot-card ${slot.id === activeId ? 'is-active' : ''}`}
                aria-pressed={slot.id === activeId}
                disabled={unavailable}
                onDoubleClick={() => startRenaming(slot)}
                onClick={() => switchTo(slot.id)}>
                <span className="slot-thumb">
                  {slot.thumbnail
                    ? <img src={slot.thumbnail} alt="" />
                    : <span className="slot-thumb-empty" aria-hidden="true">{index + 1}</span>}
                </span>
                <span className="slot-meta">
                  <span className="slot-name">{slot.name}</span>
                  <span className="slot-flags">
                    {slot.phoneCount === 2 && <span className="slot-flag flag--dual">双机</span>}
                    {slot.source.imported && <span className="slot-flag">已导入</span>}
                    {slot.textItems.length > 0 && <span className="slot-flag">文字 {slot.textItems.length}</span>}
                  </span>
                </span>
              </button>
            )}
            {slot.id === activeId && renamingId !== slot.id && (
              <button type="button" className="slot-edit" disabled={unavailable}
                aria-label={`重命名 ${slot.name}`} title="重命名（或双击卡片）"
                onClick={() => startRenaming(slot)}>✎</button>
            )}
          </div>
        ))}
      </nav>

      <main className="stage" ref={stageRef} aria-label="作品预览">
        <div className="viewport" ref={viewportRef}
          >
          {backgroundMode === 'gradient' && bgGradient && (
            <div className="bg-layer" aria-hidden="true" style={{ ...bgLayerStyle, background: bgGradient }} />
          )}
          {previewBgImageUrl && (
            <div className={`bg-layer ${previewUsesSourceBlur ? 'bg-layer--source-blur' : ''}`} aria-hidden="true" style={bgLayerStyle}>
              <img className="bg-layer-fill" src={previewBgImageUrl} alt="" style={{ filter: `blur(${8 + backgroundBlur * 0.62}px) saturate(.88)` }} />
              {!previewUsesSourceBlur && <img className="bg-layer-fit" src={previewBgImageUrl} alt="" />}
            </div>
          )}
          <PreviewBoundary onError={() => setSceneReady(false)}>
          <Canvas shadows dpr={[1, 2]}
            gl={{ antialias: true, preserveDrawingBuffer: true, alpha: true, powerPreference: 'high-performance' }}
            camera={{ position: [0, 0.08, 2.55], fov: 35, near: 0.1, far: 50 }}>
            <Suspense fallback={null}>
            <StudioScene ref={studioRef} bgColor={bgColor} recording={!!busy}
              bgImageUrl={previewBgImageUrl}
              bgGradient={backgroundMode === 'gradient' ? bgGradient : null}
              flatBackdrop
              compositionOffset={activeKivooDesign?.phoneCompositionOffset ?? { x: 0, y: 0 }}
              phoneCount={activeSlot.phoneCount ?? 1}
              dualLayout={activeSlot.dualLayout ?? 'side-by-side'}
              dualScale={activeSlot.dualScale ?? 1.0}
              dualSpacing={activeSlot.dualSpacing ?? 1.0}
              isWidePreset={preset.width >= preset.height}
              onScreenClick={triggerPhoneUpload}
              onOrbitDragEnd={onOrbitDragEnd} onReady={onSceneReady}
              transparentPreview={transparentBg && exportKind === 'png'} />
            </Suspense>
          </Canvas>
          <CropFrame viewportRef={viewportRef} presetId={presetId} rect={cropRect}
            onRectChange={setCropRect} offset={cropOffset}
            onOffsetChange={(offset) => patchActive({ cropOffset: offset })}
            hidden={hideCrop || cleanKivooPreview} disabled={unavailable}
            cleanPreview={cleanKivooPreview} />
          <TextLayer
            items={busy ? [] : textItems}
            selectedId={selectedTextId}
            interactive={!busy && !importing && !hideCrop && !cleanKivooPreview}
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
              {exportJob ? (
                <p>正在导出第 {Math.min(exportJob.done + 1, exportJob.total)} / {exportJob.total} 个视图 · 请保持此页面在前台</p>
              ) : (
                <p>{busy === 'video' ? `${Math.round(videoProgress * 100)}% · 请保持此页面在前台` : `${preset.shortLabel} · 不透明 PNG`}</p>
              )}
            </div>
          </div>
        )}
        {dragOver && (
          <div className="drag-overlay">
            {activeSlot.phoneCount === 2
              ? '松开，拖入左侧设为手机 1，拖入右侧设为手机 2'
              : '松开，将图片或视频放进手机屏幕'}
          </div>
        )}
      </main>

      <aside className="workspace-side" aria-label="工作台设置">
        <div className="side-head">
          <div className="brand">
            <span className="brand-name">Phonorama<span className="brand-period">.</span></span>
            <span className="brand-tag">3D 手机摄影棚</span>
          </div>

          {activeSlot.phoneCount === 2 ? (
            <div className="dual-media-group">
              <div className="dual-media-card">
                <button
                  type="button"
                  className="dual-media-btn"
                  onClick={() => triggerPhoneUpload(1)}
                  disabled={unavailable}
                  title="点击更换手机 1 素材（或直接在画布中点击左侧手机屏幕）"
                >
                  {activeVideo ? (
                    <span className="source-thumbnail">▶</span>
                  ) : (
                    <img src={source.url} alt="" className="source-thumbnail" />
                  )}
                  <span className="dual-media-meta">
                    <span className="dual-media-tag">📱 手机 1</span>
                    <span className="source-name" title={source.name}>{source.name}</span>
                    <span className="source-detail">{source.detail}</span>
                  </span>
                  <span className="source-action">{source.imported ? '更换' : '导入'}</span>
                </button>
              </div>

              <div className="dual-media-card">
                <button
                  type="button"
                  className="dual-media-btn"
                  onClick={() => triggerPhoneUpload(2)}
                  disabled={unavailable}
                  title="点击添加/更换手机 2 素材（或直接在画布中点击右侧手机屏幕）"
                >
                  {activeSlot.source2 ? (
                    <img src={activeSlot.source2.url} alt="" className="source-thumbnail" />
                  ) : (
                    <span className="source-thumbnail source-thumbnail--empty">＋</span>
                  )}
                  <span className="dual-media-meta">
                    <span className="dual-media-tag">📱 手机 2</span>
                    <span className="source-name" title={activeSlot.source2?.name ?? '点击添加素材'}>
                      {activeSlot.source2?.name ?? '未上传'}
                    </span>
                    <span className="source-detail">
                      {activeSlot.source2?.detail ?? '点击选择图片或视频'}
                    </span>
                  </span>
                  <span className="source-action">{activeSlot.source2?.imported ? '更换' : '导入'}</span>
                </button>
                {activeSlot.source2 && (
                  <button
                    type="button"
                    className="dual-media-clear"
                    onClick={clearPhone2}
                    title="移除手机 2 素材并显示占位图"
                    aria-label="清空手机 2 素材"
                  >
                    ×
                  </button>
                )}
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="source-button source-button--side"
              onClick={() => triggerPhoneUpload(1)}
              disabled={unavailable}
              title="点击更换手机素材（或直接在画布中点击手机屏幕）"
            >
              {activeVideo ? <span className="source-thumbnail">▶</span> : <img src={source.url} alt="" className="source-thumbnail" />}
              <span className="source-copy">
                <span className="source-name" title={source.name}>{source.name}</span>
                <span className="source-detail">{source.detail}</span>
              </span>
              <span className="source-action">{importing ? '载入中…' : source.imported ? '替换素材' : '导入素材'}</span>
            </button>
          )}

          {activeVideo && <div className="video-controls">
            <button type="button" disabled={unavailable} onClick={() => {
              if (activeVideo.paused) void activeVideo.play().catch(() => showToast('视频播放失败'))
              else activeVideo.pause()
            }}>{videoPlaying ? '暂停' : '播放'}</button>
            <input aria-label="视频进度" type="range" min="0" max={activeVideo.duration} step="0.01" value={videoTime} disabled={unavailable}
              onChange={(e) => { activeVideo.currentTime = Number(e.target.value); setVideoTime(Number(e.target.value)) }} />
            <span>{videoTime.toFixed(1)} / {activeVideo.duration.toFixed(1)} 秒</span>
          </div>}
          <div className="side-actions">
            <button type="button" className="text-button phone-trigger" disabled={!!busy}
              aria-haspopup="dialog" onClick={() => setActivePanel('phone')}>
              <span className={`connection-dot ${gyroDriving ? 'is-connected' : ''}`} aria-hidden="true" />
              {remotePhase === 'connected' ? '手机已连接' : followGyro ? '本机跟随中' : remotePhase === 'waiting' ? '等待手机' : '手机控制'}
            </button>
            <button type="button" className="button button-primary export-trigger" disabled={unavailable}
              aria-haspopup="dialog" onClick={() => setActivePanel('export')}>
              {busy ? '导出中…' : '导出'}
            </button>
          </div>
        </div>

        <div className="side-body">
          <section className="side-group">
            <span className="eyebrow">设备模式</span>
            <div className="segmented" role="group" aria-label="设备数量" style={{ margin: '4px 0 6px' }}>
              <button
                type="button"
                className={activeSlot.phoneCount !== 2 ? 'is-selected' : ''}
                aria-pressed={activeSlot.phoneCount !== 2}
                onClick={() => patchActive({ phoneCount: 1 })}
              >
                📱 单手机
              </button>
              <button
                type="button"
                className={activeSlot.phoneCount === 2 ? 'is-selected' : ''}
                aria-pressed={activeSlot.phoneCount === 2}
                onClick={switchToDualPhone}
              >
                📱📱 双手机
              </button>
            </div>

            {activeSlot.phoneCount === 2 && (
              <>
                <span className="eyebrow" style={{ marginTop: '4px' }}>双机排布 (对标 shots.so)</span>
                <div className="dual-layout-grid" role="group" aria-label="双手机排布">
                  {[
                    { id: 'side-by-side' as const, label: '并排', icon: '❚❚', title: '并排平齐对称' },
                    { id: 'staggered' as const, label: '错落', icon: '❚❙', title: '高低错落节奏' },
                    { id: 'overlap' as const, label: '层叠', icon: '❐', title: '紧凑主辅层叠' },
                    { id: 'tilted' as const, label: 'V形微倾', icon: '╲╱', title: '外向微倾舒展' },
                    { id: 'parallel' as const, label: '同向微倾', icon: '╱╱', title: '同向优雅悬浮' },
                    { id: 'perspective' as const, label: '3D对倾', icon: '◰◱', title: '3D立体深度' },
                  ].map((layout) => (
                    <button
                      key={layout.id}
                      type="button"
                      className={`dual-layout-btn ${(activeSlot.dualLayout ?? 'side-by-side') === layout.id ? 'is-selected' : ''}`}
                      onClick={() => patchActive({ dualLayout: layout.id })}
                      title={layout.title}
                    >
                      <span className="dual-layout-icon">{layout.icon}</span>
                      <span>{layout.label}</span>
                    </button>
                  ))}
                </div>

                <div className="dual-adjust-row">
                  <span>留白大小</span>
                  <input
                    type="range"
                    min="0.7"
                    max="1.1"
                    step="0.02"
                    value={activeSlot.dualScale ?? 1.0}
                    disabled={unavailable}
                    onChange={(e) => patchActive({ dualScale: Number(e.target.value) })}
                  />
                  <output>{Math.round((activeSlot.dualScale ?? 1.0) * 100)}%</output>
                </div>

                <div className="dual-adjust-row">
                  <span>双机间距</span>
                  <input
                    type="range"
                    min="0.75"
                    max="1.3"
                    step="0.02"
                    value={activeSlot.dualSpacing ?? 1.0}
                    disabled={unavailable}
                    onChange={(e) => patchActive({ dualSpacing: Number(e.target.value) })}
                  />
                  <output>{Math.round((activeSlot.dualSpacing ?? 1.0) * 100)}%</output>
                </div>
              </>
            )}
          </section>

          <section className="side-group">
            <span className="eyebrow">画幅预设 (取景框)</span>
            <div className="dual-ratio-pills" style={{ margin: '4px 0 8px' }}>
              {[
                { id: 'canvas-16-9' as const, label: '16:9 横屏' },
                { id: 'canvas-4-3' as const, label: '4:3 经典' },
                { id: 'canvas-1-1' as const, label: '1:1 方形' },
                { id: 'iphone-2688x1242' as const, label: '2688×1242' },
                { id: 'iphone-1242x2688' as const, label: '1242×2688' },
              ].map((p) => (
                <button
                  key={p.id}
                  type="button"
                  className={`dual-ratio-pill ${presetId === p.id ? 'is-active' : ''}`}
                  onClick={() => changePreset(p.id)}
                >
                  {p.label}
                </button>
              ))}
            </div>
            <label className="side-field">
              <span className="sr-only">导出画幅尺寸</span>
              <select className="side-select" value={presetId} disabled={unavailable}
                onChange={(event) => changePreset(event.target.value as AppStorePresetId)}>
                {APP_STORE_PRESETS.map((p) => (
                  <option value={p.id} key={p.id}>
                    {p.label} ({p.note})
                  </option>
                ))}
              </select>
            </label>
            <span className="side-note">
              {activeSlot.phoneCount === 2
                ? (preset.width >= preset.height
                    ? `已选宽画幅 · ${preset.width}×${preset.height} · 双机最佳视野`
                    : `⚠️ 当前为竖屏取景框，双机推荐点击上方 16:9 或 4:3 宽画幅`)
                : `取景框范围 · ${preset.width}×${preset.height} (${preset.height > preset.width ? '竖屏' : '横屏'})`}
            </span>
          </section>

          <section className="side-group">
            <div className="side-group-header">
              <span className="eyebrow">背景</span>
              <button
                type="button"
                className="bg-more-btn"
                onClick={() => setShowBgPicker(true)}
                title="打开完整背景图库（潮流渐变、纯色、磨砂玻璃、桌面壁纸等）"
              >
                ✨ 更多背景库
              </button>
            </div>
            <div className="side-grid" role="group" aria-label="作品背景">
              <button type="button" className={`swatch-button ${backgroundMode === 'source-blur' ? 'is-selected' : ''}`}
                onClick={() => setBackgroundMode('source-blur')} disabled={unavailable || !!getVideo(activeSlot.texture)}
                aria-pressed={backgroundMode === 'source-blur'} title="使用当前截图的模糊版本作为背景">
                <span className="swatch swatch--image">◌</span>
                <span className="swatch-name">截图模糊</span>
              </button>
              {BG_PRESETS.map((b) => (
                <button key={b.id} type="button" className={`swatch-button ${backgroundMode === 'solid' && (bgPresetId === b.id || (bgId === b.id && bgSolidColor === b.color)) ? 'is-selected' : ''}`}
                  onClick={() => { setBgId(b.id); setBgSolidColor(b.color); setBgPresetId(b.id); setBackgroundMode('solid') }} disabled={unavailable}
                  aria-pressed={backgroundMode === 'solid' && (bgPresetId === b.id || (bgId === b.id && bgSolidColor === b.color))}
                  aria-label={`${b.label}背景`} title={`${b.label}背景`}>
                  <span className="swatch" style={{ backgroundColor: b.color }} />
                  <span className="swatch-name">{b.label}</span>
                </button>
              ))}
              <button type="button" className={`swatch-button ${backgroundMode === 'gradient' ? 'is-selected' : ''}`}
                onClick={() => setBackgroundMode('gradient')} disabled={unavailable}
                aria-pressed={backgroundMode === 'gradient'}
                aria-label="潮流渐变" title="切换到潮流渐变背景">
                <span className="swatch" style={{ background: bgGradient }} />
                <span className="swatch-name">潮流渐变</span>
              </button>
              <button type="button" className={`swatch-button ${backgroundMode === 'image' ? 'is-selected' : ''}`}
                onClick={() => setShowBgPicker(true)} disabled={unavailable}
                aria-pressed={backgroundMode === 'image'}
                aria-label="精选壁纸" title="浏览磨砂玻璃与系统壁纸等">
                <span className="swatch swatch--image">
                  {bgPresetImage
                    ? <img src={bgPresetImage.url} alt="" />
                    : <span className="swatch-plus" aria-hidden="true">🖼️</span>}
                </span>
                <span className="swatch-name">{backgroundMode === 'image' && bgPresetImage ? bgPresetImage.name : '壁纸库'}</span>
              </button>
              <button type="button" className={`swatch-button ${backgroundMode === 'custom' ? 'is-selected' : ''}`}
                onClick={() => bgFileInputRef.current?.click()} disabled={unavailable}
                aria-pressed={backgroundMode === 'custom'} aria-label="自定义背景图" title="添加自定义背景图">
                <span className="swatch swatch--image">
                  {bgImage
                    ? <img src={bgImage.url} alt="" />
                    : <span className="swatch-plus" aria-hidden="true">＋</span>}
                </span>
                <span className="swatch-name">自定义</span>
              </button>
            </div>
            <div className="current-bg-banner">
              <span className="current-bg-label">当前:</span>
              <span className="current-bg-desc truncate">
                {backgroundMode === 'source-blur'
                  ? '截图高斯模糊'
                  : backgroundMode === 'gradient'
                    ? (findBackgroundPreset(bgPresetId)?.name ?? '潮流渐变')
                    : backgroundMode === 'image'
                      ? (bgPresetImage?.name ?? '预设壁纸')
                      : backgroundMode === 'custom'
                        ? (bgImage?.name || '自定义图片')
                        : (findBackgroundPreset(bgPresetId)?.name ?? BG_PRESETS.find((b) => b.id === bgId)?.label ?? '纯色')}
              </span>
              <button type="button" className="current-bg-change-btn" onClick={() => setShowBgPicker(true)}>浏览库</button>
            </div>
            <label className="background-blur-control">
              <span>模糊</span>
              <input type="range" min="0" max="100" step="1" value={backgroundBlur}
                disabled={unavailable || backgroundMode === 'solid' || backgroundMode === 'gradient'}
                onChange={(event) => setBackgroundBlur(Number(event.target.value))} />
              <output>{backgroundBlur}</output>
            </label>
          </section>

          <section className="side-group">
            <span className="eyebrow">文字</span>
            <div className="side-grid">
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
          </section>

          <section className="side-group">
            <span className="eyebrow">视角</span>
            <div className="side-grid">
              <button type="button" className="text-button" disabled={unavailable} aria-haspopup="dialog"
                onClick={() => setActivePanel('views')}>视角调整{savedViews.length > 0 && <span className="count">{savedViews.length}</span>}</button>
              <button type="button" className="text-button" disabled={unavailable}
                onClick={resetToHomeView}>重置视角</button>
            </div>
          </section>
        </div>

        <div className="side-foot">
          <p className="side-hint">
            <span className="desktop-hint">拖动旋转 · 空格拖动平移 · 滚轮缩放</span>
            <span className="mobile-hint">拖动旋转 · 更多调整见「视角调整」</span>
          </p>
          <div className="side-foot-actions">
            <button type="button" className="text-button compact-button" onClick={() => setShowHint(true)} aria-haspopup="dialog">帮助</button>
            <button type="button"
              className={`text-button compact-button ${confirmClear ? 'is-danger' : ''}`}
              disabled={!!busy || importing}
              onClick={handleClearSession}
              title="清空所有视图的截图、文字与设置，从空白开始">
              {confirmClear ? '再点一次确认清空' : '清空会话'}
            </button>
          </div>
        </div>
      </aside>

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
            <button type="button" className="text-button" disabled={unavailable} onClick={() => patchActive({ cropOffset: { x: 0, y: 0 } })}>取景框居中</button>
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
              <div className="setting-row">
                <span>导出范围</span>
                <div className="segmented segmented--inline" role="group" aria-label="导出范围">
                  <button className={exportScope === 'current' ? 'is-selected' : ''} aria-pressed={exportScope === 'current'}
                    onClick={() => setExportScope('current')}>当前视图</button>
                  <button className={exportScope === 'all' ? 'is-selected' : ''} aria-pressed={exportScope === 'all'}
                    onClick={() => setExportScope('all')}>全部 {slots.length} 张</button>
                </div>
              </div>
              {exportScope === 'all' && (
                <p className="small-note">按顺序把每个视图载入场景后依次导出，得到 {slots.length} 个 PNG，统一使用下方所选尺寸（各视图的角度、文字、取景框位置保留）。浏览器可能询问「是否允许下载多个文件」，请选择允许。</p>
              )}
              <label className="setting-row"><span>尺寸{exportScope === 'all' ? '（应用到全部）' : ''}</span><select aria-label="导出图片尺寸" value={presetId} onChange={(event) => changeExportPreset(event.target.value as AppStorePresetId)}>
                {APP_STORE_PRESETS.map((p) => <option key={p.id} value={p.id}>{p.shortLabel}</option>)}
              </select></label>
              <div className="setting-row"><span>格式</span><strong>PNG · 不透明背景</strong></div>
              <div className="setting-row"><span>作品背景</span><strong>{backgroundMode === 'source-blur' ? `截图模糊 · ${backgroundBlur}` : backgroundMode === 'gradient' ? (findBackgroundPreset(bgPresetId)?.name ?? '潮流渐变') : backgroundMode === 'image' ? (bgPresetImage?.name ?? '预设壁纸') : backgroundMode === 'custom' ? '自定义背景图' : (findBackgroundPreset(bgPresetId)?.name ?? BG_PRESETS.find((b) => b.id === bgId)?.label ?? '纯色')}</strong></div>
              {transparentBg && <p className="notice">你开启了透明预览。导出仍会使用当前选择的作品背景。</p>}
            </>
          ) : (
            <>
              <p className="dialog-description">从素材开头导出完整视频，画面范围与当前取景框一致。</p>
              <div className="setting-row"><span>画幅</span><strong>{preset.width} × {preset.height} · 取景框范围</strong></div>
              <div className="setting-row"><span>时长 / 帧率</span><strong>{activeVideo ? activeVideo.duration.toFixed(1) : "4.5"} 秒 / 30 fps</strong></div>
              <label className="setting-row"><span>手机运动</span><select value={videoMotion} onChange={e => setVideoMotion(e.target.value as 'fixed' | 'rotate')}><option value="fixed">固定角度</option><option value="rotate">缓慢旋转 30°</option></select></label>
              {activeVideo && <label className="setting-row"><span>保留原声</span><input type="checkbox" checked={videoAudio} onChange={e => setVideoAudio(e.target.checked)} /></label>}
              <p className="small-note">格式由浏览器支持情况决定（MP4 或 WebM）。仅导出取景框内画面，录制时请保持页面在前台。</p>
            </>
          )}
          <div className="dialog-actions">
            <button className="text-button" onClick={() => setActivePanel(null)}>检查构图</button>
            <button className="button button-primary" disabled={unavailable} onClick={() => void (exportKind === 'png' ? handleExportPng() : handleExportVideo())}>
              {exportKind === 'png' ? (exportScope === 'all' ? `导出 ${slots.length} 张` : '导出图片') : '导出视频'}
            </button>
          </div>
        </EditorDialog>
      )}

      {showHint && (
        <EditorDialog title="操作帮助" onClose={() => setShowHint(false)}>
          <p className="dialog-description">导入图片或视频，调整构图，然后导出。</p>
          <dl className="help-list">
            <div><dt>旋转手机</dt><dd>在作品区域拖动</dd></div>
            <div><dt>平移手机</dt><dd>按住空格，再拖动</dd></div>
            <div><dt>缩放</dt><dd>滚动鼠标滚轮</dd></div>
            <div><dt>移动取景框</dt><dd>拖动框外的「移动取景框」；聚焦后也可用方向键，双击或 Home 键居中</dd></div>
            <div><dt>导入素材</dt><dd>点击右侧「导入素材」或拖放图片、MP4 / WebM 视频；也可粘贴图片</dd></div>
            <div><dt>六个视图</dt><dd>右侧「视图」里切换；导入截图、文字、角度都只作用于当前选中的视图</dd></div>
          </dl>
          <label className="setting-row"><span><strong>透明预览</strong><small>仅改变图片预览；导出仍使用作品背景。</small></span>
            <input type="checkbox" checked={transparentBg} disabled={unavailable} onChange={(event) => setTransparentBg(event.target.checked)} />
          </label>
        </EditorDialog>
      )}

      <BackgroundPicker
        open={showBgPicker}
        onClose={() => setShowBgPicker(false)}
        currentPresetId={bgPresetId}
        currentMode={backgroundMode}
        onSelectPreset={handleSelectBackgroundPreset}
        onSelectSourceBlur={() => setBackgroundMode('source-blur')}
        onUploadCustom={() => bgFileInputRef.current?.click()}
      />

      <input ref={fileInputRef} type="file" accept="image/png,image/jpeg,image/webp,video/mp4,video/webm,video/quicktime" hidden
        onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = '' }} />
      <input ref={bgFileInputRef} type="file" accept="image/png,image/jpeg,image/webp" hidden
        onChange={(event) => { const file = event.target.files?.[0]; if (file) importBgFile(file); event.target.value = '' }} />
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
