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
  resolveCropRect,
  type CropRect,
} from '../export/cropFrame'

type Props = {
  viewportRef: RefObject<HTMLElement | null>
  /** Current crop rect (shared with export). */
  rect: CropRect | null
  onRectChange: (rect: CropRect) => void
  /** Drag offset from the default centered position. */
  offset: { x: number; y: number }
  onOffsetChange: (offset: { x: number; y: number }) => void
  /** Hide during capture so it never appears in exports. */
  hidden?: boolean
}

export function cropOptionsForWidth(viewportWidth: number) {
  const narrow = viewportWidth < 720
  return {
    pad: narrow ? 20 : 28,
    padRight: narrow ? 28 : 292,
  }
}

/**
 * 16:9 viewfinder overlay. Canvas orbit still works; only the drag handle
 * captures pointer events so the user can move the export frame.
 */
export function CropFrame({
  viewportRef,
  rect,
  onRectChange,
  offset,
  onOffsetChange,
  hidden = false,
}: Props) {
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
    onRectChange(resolveCropRect(w, h, offset, cropOptionsForWidth(w)))
  }, [viewportRef, offset, onRectChange])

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
    onRectChange(resolveCropRect(w, h, next, cropOptionsForWidth(w)))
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
    onRectChange(computeCropRect(w, h, cropOptionsForWidth(w)))
  }

  if (!rect || hidden) return null

  const { x, y, width, height } = rect

  return (
    <div className="crop-overlay" aria-hidden={false}>
      <div
        className={`crop-frame ${dragging ? 'crop-frame--dragging' : ''}`}
        style={{
          left: x,
          top: y,
          width,
          height,
        }}
      >
        <span className="crop-label">导出范围 · 16:9</span>
        <span className="crop-tick crop-tick--tl" />
        <span className="crop-tick crop-tick--tr" />
        <span className="crop-tick crop-tick--bl" />
        <span className="crop-tick crop-tick--br" />

        <button
          type="button"
          className="crop-drag-handle"
          aria-label="拖动导出范围框"
          title="拖动调整导出位置"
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
