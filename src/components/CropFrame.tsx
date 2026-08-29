import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type RefObject,
} from 'react'
import {
  computeCropRect,
  getPreset,
  resolveCropRect,
  type AppStorePresetId,
  type CropRect,
} from '../export/cropFrame'

type Props = {
  viewportRef: RefObject<HTMLElement | null>
  presetId: AppStorePresetId
  rect: CropRect | null
  onRectChange: (rect: CropRect) => void
  offset: { x: number; y: number }
  onOffsetChange: (offset: { x: number; y: number }) => void
  hidden?: boolean
}

export function cropOptionsForWidth(
  viewportWidth: number,
  aspect: number,
) {
  const narrow = viewportWidth < 720
  return {
    pad: narrow ? 16 : 24,
    padRight: narrow ? 24 : 292,
    aspect,
    // Leave headroom so the tall App Store frame can still move up/down
    maxFill: 0.72,
  }
}

/**
 * App Store portrait viewfinder. Canvas orbit still works; only the drag
 * handle captures pointer events so the user can move the export frame.
 */
export function CropFrame({
  viewportRef,
  presetId,
  rect,
  onRectChange,
  offset,
  onOffsetChange,
  hidden = false,
}: Props) {
  const preset = getPreset(presetId)
  const aspect = preset.width / preset.height

  const dragRef = useRef<{
    pointerId: number
    startX: number
    startY: number
    originOffsetX: number
    originOffsetY: number
  } | null>(null)
  const [dragging, setDragging] = useState(false)

  const syncRect = useCallback(() => {
    const el = viewportRef.current
    if (!el) return
    const { clientWidth: w, clientHeight: h } = el
    onRectChange(
      resolveCropRect(w, h, offset, cropOptionsForWidth(w, aspect)),
    )
  }, [viewportRef, offset, onRectChange, aspect])

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return

    syncRect()
    const ro = new ResizeObserver(() => syncRect())
    ro.observe(el)
    window.addEventListener('resize', syncRect)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', syncRect)
    }
  }, [viewportRef, syncRect])

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    e.preventDefault()
    e.stopPropagation()
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originOffsetX: offset.x,
      originOffsetY: offset.y,
    }
    setDragging(true)
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    const el = viewportRef.current
    if (!el) return

    const dx = e.clientX - drag.startX
    const dy = e.clientY - drag.startY
    const next = {
      x: drag.originOffsetX + dx,
      y: drag.originOffsetY + dy,
    }
    onOffsetChange(next)
    const { clientWidth: w, clientHeight: h } = el
    onRectChange(
      resolveCropRect(w, h, next, cropOptionsForWidth(w, aspect)),
    )
  }

  const endDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = dragRef.current
    if (!drag || drag.pointerId !== e.pointerId) return
    dragRef.current = null
    setDragging(false)
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      /* ignore */
    }
  }

  const resetPosition = () => {
    onOffsetChange({ x: 0, y: 0 })
    const el = viewportRef.current
    if (!el) return
    const { clientWidth: w, clientHeight: h } = el
    onRectChange(computeCropRect(w, h, cropOptionsForWidth(w, aspect)))
  }

  if (!rect || hidden) return null

  const { x, y, width, height } = rect

  return (
    <div className="crop-overlay">
      <div
        className={`crop-frame ${dragging ? 'crop-frame--dragging' : ''}`}
        style={{
          left: x,
          top: y,
          width,
          height,
        }}
      >
        <span className="crop-label">
          App Store · {preset.shortLabel}
        </span>
        <span className="crop-tick crop-tick--tl" />
        <span className="crop-tick crop-tick--tr" />
        <span className="crop-tick crop-tick--bl" />
        <span className="crop-tick crop-tick--br" />

        <button
          type="button"
          className="crop-drag-handle"
          aria-label="拖动导出范围框"
          title="拖动调整导出位置（双击复位）"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onDoubleClick={(e) => {
            e.preventDefault()
            resetPosition()
          }}
        >
          <span className="crop-drag-icon" aria-hidden>
            <span />
            <span />
            <span />
          </span>
          拖动
        </button>
      </div>
    </div>
  )
}
