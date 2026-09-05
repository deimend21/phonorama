import { useEffect, useRef, type ReactNode } from 'react'

/** Native modal semantics: focus containment, Escape and trigger focus restoration. */
export function EditorDialog({ title, onClose, children, status }: {
  title: string
  onClose: () => void
  children: ReactNode
  status?: string | null
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const dialog = ref.current
    const trigger = document.activeElement as HTMLElement | null
    dialog?.showModal()
    return () => {
      dialog?.close()
      trigger?.focus()
    }
  }, [])

  return (
    <dialog ref={ref} className="editor-dialog" aria-label={title}
      onCancel={(event) => { event.preventDefault(); onClose() }}>
      <header className="dialog-heading">
        <h2>{title}</h2>
        <button type="button" className="text-button" onClick={onClose} aria-label={`关闭${title}`}>关闭</button>
      </header>
      {children}
      {status && <p className="dialog-status" role="status">{status}</p>}
    </dialog>
  )
}
