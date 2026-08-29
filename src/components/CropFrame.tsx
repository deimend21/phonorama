import { useEffect, useState, type RefObject } from 'react'
import { computeCropRect, type CropRect } from '../export/cropFrame'

type Props = {
  viewportRef: RefObject<HTMLElement | null>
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
 * Camera-viewfinder style crop overlay. pointer-events: none so orbit/zoom
 * keep working. Marks the 16:9 region that 导出图片 will capture.
 */
export function CropFrame({ viewportRef, hidden = false }: Props) {
  const [rect, setRect] = useState<CropRect | null>(null)

  useEffect(() => {
    const el = viewportRef.current
    if (!el) return

    const update = () => {
      const { clientWidth: w, clientHeight: h } = el
      setRect(computeCropRect(w, h, cropOptionsForWidth(w)))
    }

    update()
    const ro = new ResizeObserver(update)
    ro.observe(el)
    window.addEventListener('resize', update)
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', update)
    }
  }, [viewportRef])

  if (!rect || hidden) return null

  const { x, y, width, height } = rect

  return (
    <div className="crop-overlay" aria-hidden>
      <div
        className="crop-frame"
        style={{
          left: x,
          top: y,
          width,
          height,
        }}
      >
        <span className="crop-label">导出范围</span>
        <span className="crop-tick crop-tick--tl" />
        <span className="crop-tick crop-tick--tr" />
        <span className="crop-tick crop-tick--bl" />
        <span className="crop-tick crop-tick--br" />
      </div>
    </div>
  )
}
