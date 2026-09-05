import { useEffect, useRef, useState } from 'react'
import { fontStack, getFont } from './fonts'
import { clampPosition, type TextItem } from './layer'

type Props = {
  items: TextItem[]
  selectedId: string | null
  /** False while exporting / importing — disables hit-testing and outlines. */
  interactive: boolean
  onSelect: (id: string) => void
  onEdit: (id: string) => void
  onMove: (id: string, x: number, y: number) => void
  /** Reports the overlay box so the editor can show real pixel sizes. */
  onStageSizeChange?: (size: { width: number; height: number }) => void
}

type DragState = {
  id: string
  pointerId: number
  startX: number
  startY: number
  originX: number
  originY: number
}

function translateFor(align: TextItem['align']) {
  if (align === 'center') return 'translateX(-50%)'
  if (align === 'right') return 'translateX(-100%)'
  return 'translateX(0)'
}

export function TextLayer({
  items,
  selectedId,
  interactive,
  onSelect,
  onEdit,
  onMove,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<DragState | null>(null)
  const [size, setSize] = useState({ width: 0, height: 0 })

  useEffect(() => {
    const host = hostRef.current
    if (!host) return
    const measure = () =>
      setSize({ width: host.clientWidth, height: host.clientHeight })
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(host)
    return () => observer.disconnect()
  }, [])

  const height = Math.max(1, size.height)
  const width = Math.max(1, size.width)

  return (
    <div
      className={`text-layer ${interactive ? '' : 'is-inert'}`}
      ref={hostRef}
      aria-hidden={!interactive}
    >
      {items.map((item) => {
        const font = getFont(item.fontId)
        const selected = interactive && selectedId === item.id
        return (
          <div
            key={item.id}
            className={`text-item ${selected ? 'is-selected' : ''}`}
            style={{
              left: `${item.x * 100}%`,
              top: `${item.y * 100}%`,
              transform: translateFor(item.align),
              fontFamily: fontStack(font.family),
              fontWeight: item.weight,
              fontSize: `${item.sizeRatio * height}px`,
              lineHeight: item.lineHeight,
              letterSpacing: `${item.letterSpacing}em`,
              color: item.color,
              textAlign: item.align,
              cursor: interactive ? 'grab' : 'default',
            }}
            onPointerDown={(event) => {
              if (!interactive) return
              event.stopPropagation()
              onSelect(item.id)
              dragRef.current = {
                id: item.id,
                pointerId: event.pointerId,
                startX: event.clientX,
                startY: event.clientY,
                originX: item.x,
                originY: item.y,
              }
              event.currentTarget.setPointerCapture(event.pointerId)
            }}
            onPointerMove={(event) => {
              const drag = dragRef.current
              if (!drag || drag.id !== item.id) return
              const dx = (event.clientX - drag.startX) / width
              const dy = (event.clientY - drag.startY) / height
              const next = clampPosition(drag.originX + dx, drag.originY + dy)
              onMove(item.id, next.x, next.y)
            }}
            onPointerUp={(event) => {
              dragRef.current = null
              try {
                event.currentTarget.releasePointerCapture(event.pointerId)
              } catch {
                /* ignore */
              }
            }}
            onPointerCancel={() => {
              dragRef.current = null
            }}
            onDoubleClick={() => {
              if (interactive) onEdit(item.id)
            }}
          >
            {item.text.split('\n').map((line, index) => (
              <span key={index} className="text-line">
                {line || ' '}
              </span>
            ))}
          </div>
        )
      })}
    </div>
  )
}
