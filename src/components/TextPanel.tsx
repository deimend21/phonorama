import { useEffect, useState } from 'react'
import {
  FONTS,
  fontStack,
  getFont,
  weightLabel,
  type FontGroup,
} from '../text/fonts'
import {
  ALIGN_OPTIONS,
  COLOR_PRESETS,
  LINE_HEIGHT_RANGE,
  SIZE_RANGE,
  TRACKING_RANGE,
  ensureTextFonts,
  type TextAlign,
  type TextItem,
} from '../text/layer'
import type { TextPreset } from '../text/presets'

type Props = {
  items: TextItem[]
  selectedId: string | null
  /** Stage height in CSS px, used to show font size in real pixels. */
  stageHeight: number
  disabled: boolean
  presets: TextPreset[]
  onSelect: (id: string) => void
  onChange: (id: string, patch: Partial<TextItem>) => void
  onAdd: () => void
  onDelete: (id: string) => void
  onCenter: (id: string) => void
  onSavePreset: (name: string) => void
  onApplyPreset: (id: string) => void
  onDeletePreset: (id: string) => void
  onDone: () => void
}

const GROUPS: FontGroup[] = ['中文', '西文']

function nearestWeight(weights: number[], current: number) {
  return weights.reduce((best, w) =>
    Math.abs(w - current) < Math.abs(best - current) ? w : best,
  )
}

export function TextPanel({
  items,
  selectedId,
  stageHeight,
  disabled,
  presets,
  onSelect,
  onChange,
  onAdd,
  onDelete,
  onCenter,
  onSavePreset,
  onApplyPreset,
  onDeletePreset,
  onDone,
}: Props) {
  const selected = items.find((i) => i.id === selectedId) ?? null
  const [fontMissing, setFontMissing] = useState(false)
  const [presetName, setPresetName] = useState('')

  const savePreset = () => {
    if (items.length === 0) return
    onSavePreset(presetName)
    setPresetName('')
  }

  useEffect(() => {
    if (!selected) return
    let cancelled = false
    setFontMissing(false)
    void ensureTextFonts([selected]).then((ok) => {
      if (!cancelled) setFontMissing(!ok)
    })
    return () => {
      cancelled = true
    }
  }, [selected?.id, selected?.fontId, selected?.weight, selected?.text, selected])

  if (items.length === 0) {
    return (
      <>
        <p className="dialog-description">
          在作品上叠加标题或卖点文案。文字会合成到导出的图片和视频中，不进入 3D 场景。
        </p>
        <p className="empty-note">还没有文字。添加一个后，可以直接在画面上拖动摆放。</p>
        <div className="dialog-actions">
          <button type="button" className="button button-primary" disabled={disabled} onClick={onAdd}>
            添加文本
          </button>
        </div>
        <PresetSection
          presets={presets}
          presetName={presetName}
          canSave={false}
          disabled={disabled}
          onNameChange={setPresetName}
          onSave={savePreset}
          onApply={onApplyPreset}
          onDelete={onDeletePreset}
        />
      </>
    )
  }

  return (
    <>
      <p className="dialog-description">
        文字以独立图层叠加在画面上，导出时会合成进图片与视频。
      </p>

      <ul className="view-list">
        {items.map((item) => (
          <li key={item.id} className={`view-item ${item.id === selectedId ? 'is-active' : ''}`}>
            <button type="button" className="view-item-name" disabled={disabled}
              onClick={() => onSelect(item.id)} title={item.text}>
              {item.text.split('\n')[0] || '（空）'}
            </button>
            <button type="button" className="text-button delete-button" disabled={disabled}
              aria-label={`删除文字 ${item.text}`} onClick={() => onDelete(item.id)}>删除</button>
          </li>
        ))}
      </ul>

      {selected && (
        <div className="text-editor">
          <label className="field-label" htmlFor="text-content">文字内容</label>
          <textarea id="text-content" className="text-input text-area" rows={3} value={selected.text}
            disabled={disabled} placeholder="换行可以写成多行"
            onChange={(event) => onChange(selected.id, { text: event.target.value })} />

          <label className="setting-row">
            <span>字体</span>
            <select aria-label="字体" value={selected.fontId} disabled={disabled}
              onChange={(event) => {
                const fontId = event.target.value
                const font = getFont(fontId)
                onChange(selected.id, {
                  fontId,
                  weight: font.weights.includes(selected.weight)
                    ? selected.weight
                    : nearestWeight(font.weights, selected.weight),
                })
              }}>
              {GROUPS.map((group) => (
                <optgroup key={group} label={group}>
                  {FONTS.filter((f) => f.group === group).map((f) => (
                    <option key={f.id} value={f.id} style={{ fontFamily: fontStack(f.family) }}>
                      {f.label} · {f.style}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>

          <label className="setting-row">
            <span>粗细</span>
            <select aria-label="粗细" value={selected.weight} disabled={disabled || getFont(selected.fontId).weights.length < 2}
              onChange={(event) => onChange(selected.id, { weight: Number(event.target.value) })}>
              {getFont(selected.fontId).weights.map((w) => (
                <option key={w} value={w}>{weightLabel(w)}</option>
              ))}
            </select>
          </label>

          <div className="setting-row slider-row">
            <span>字号</span>
            <input type="range" aria-label="字号" min={6}
              max={stageHeight > 0 ? Math.round(SIZE_RANGE.max * stageHeight) : 100} step={1}
              value={Math.max(6, Math.round(selected.sizeRatio * stageHeight))} disabled={disabled}
              onChange={(event) => onChange(selected.id, { sizeRatio: Number(event.target.value) / Math.max(1, stageHeight) })} />
            <output>{Math.max(6, Math.round(selected.sizeRatio * stageHeight))} px</output>
          </div>

          <div className="setting-row">
            <span>颜色</span>
            <div className="color-controls">
              {COLOR_PRESETS.map((preset) => (
                <button key={preset.value} type="button" disabled={disabled}
                  className={`color-swatch ${selected.color.toUpperCase() === preset.value ? 'is-selected' : ''}`}
                  style={{ backgroundColor: preset.value }} aria-label={preset.label} title={preset.label}
                  onClick={() => onChange(selected.id, { color: preset.value })} />
              ))}
              <input type="color" aria-label="自定义文字颜色" value={selected.color} disabled={disabled}
                onChange={(event) => onChange(selected.id, { color: event.target.value.toUpperCase() })} />
            </div>
          </div>

          <div className="setting-row">
            <span>对齐</span>
            <div className="segmented compact" role="group" aria-label="对齐方式">
              {ALIGN_OPTIONS.map((option) => (
                <button key={option.value} type="button" disabled={disabled}
                  className={selected.align === option.value ? 'is-selected' : ''}
                  aria-pressed={selected.align === option.value}
                  onClick={() => onChange(selected.id, { align: option.value as TextAlign })}>
                  {option.label}
                </button>
              ))}
            </div>
          </div>

          <div className="setting-row slider-row">
            <span>字距</span>
            <input type="range" aria-label="字距" min={TRACKING_RANGE.min * 100} max={TRACKING_RANGE.max * 100}
              step={TRACKING_RANGE.step * 100} value={Math.round(selected.letterSpacing * 100)} disabled={disabled}
              onChange={(event) => onChange(selected.id, { letterSpacing: Number(event.target.value) / 100 })} />
            <output>{selected.letterSpacing.toFixed(2)} em</output>
          </div>

          <div className="setting-row slider-row">
            <span>行距</span>
            <input type="range" aria-label="行距" min={LINE_HEIGHT_RANGE.min * 100} max={LINE_HEIGHT_RANGE.max * 100}
              step={LINE_HEIGHT_RANGE.step * 100} value={Math.round(selected.lineHeight * 100)} disabled={disabled}
              onChange={(event) => onChange(selected.id, { lineHeight: Number(event.target.value) / 100 })} />
            <output>{selected.lineHeight.toFixed(2)}</output>
          </div>

          <div className="setting-row">
            <span>位置</span>
            <button type="button" className="text-button" disabled={disabled} onClick={() => onCenter(selected.id)}>
              水平居中
            </button>
          </div>

          <p className="small-note">
            关闭此面板即可在画面上直接拖动文字，双击文字重新打开编辑。
          </p>
          {fontMissing && (
            <p className="notice">字体还在加载或网络不可用，导出时会暂时回退到系统字体。</p>
          )}
          <p className="small-note">
            {getFont(selected.fontId).label} · {getFont(selected.fontId).license} 协议，可商用。
          </p>
        </div>
      )}

      <PresetSection
        presets={presets}
        presetName={presetName}
        canSave={items.length > 0}
        disabled={disabled}
        onNameChange={setPresetName}
        onSave={savePreset}
        onApply={onApplyPreset}
        onDelete={onDeletePreset}
      />

      <div className="dialog-actions">
        <button type="button" className="text-button" disabled={disabled} onClick={onAdd}>+ 添加文本</button>
        <button type="button" className="button button-primary" onClick={onDone}>完成</button>
      </div>
    </>
  )
}

function PresetSection({
  presets,
  presetName,
  canSave,
  disabled,
  onNameChange,
  onSave,
  onApply,
  onDelete,
}: {
  presets: TextPreset[]
  presetName: string
  canSave: boolean
  disabled: boolean
  onNameChange: (name: string) => void
  onSave: () => void
  onApply: (id: string) => void
  onDelete: (id: string) => void
}) {
  return (
    <div className="text-presets">
      <div className="setting-row preset-save-row">
        <span>样式预设</span>
        <input type="text" className="text-input preset-name-input" placeholder="样式名称" maxLength={20}
          value={presetName} disabled={disabled || !canSave} aria-label="样式名称"
          onChange={(event) => onNameChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') {
              event.preventDefault()
              onSave()
            }
          }} />
        <button type="button" className="text-button" disabled={disabled || !canSave}
          onClick={onSave} title="保存当前全部文字的字体、字号、粗细、颜色与位置">
          存为样式
        </button>
      </div>

      {presets.length === 0 ? (
        <p className="empty-note">还没有保存的样式。摆好文字后点「存为样式」，下次一键套用。</p>
      ) : (
        <ul className="view-list">
          {presets.map((preset) => (
            <li key={preset.id} className="view-item">
              <button type="button" className="view-item-name" disabled={disabled}
                onClick={() => onApply(preset.id)} title={`应用「${preset.name}」`}>
                {preset.name}
                <span className="count">{preset.items.length}</span>
              </button>
              <button type="button" className="text-button delete-button" disabled={disabled}
                aria-label={`删除样式 ${preset.name}`} onClick={() => onDelete(preset.id)}>删除</button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
