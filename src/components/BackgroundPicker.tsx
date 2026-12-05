import { useMemo, useState } from 'react'
import {
  ALL_BACKGROUND_PRESETS,
  BACKGROUND_CATEGORIES,
  type BackgroundPreset,
} from '../backgrounds/presets'
import { EditorDialog } from './EditorDialog'
import './BackgroundPicker.css'

interface Props {
  open: boolean
  onClose: () => void
  currentPresetId?: string
  currentMode: 'source-blur' | 'solid' | 'gradient' | 'image' | 'custom'
  onSelectPreset: (preset: BackgroundPreset) => void
  onSelectSourceBlur: () => void
  onUploadCustom: () => void
}

export function BackgroundPicker({
  open,
  onClose,
  currentPresetId,
  currentMode,
  onSelectPreset,
  onSelectSourceBlur,
  onUploadCustom,
}: Props) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  const filteredPresets = useMemo(() => {
    let list = ALL_BACKGROUND_PRESETS
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category === selectedCategory)
    }
    const q = searchQuery.trim().toLowerCase()
    if (q) {
      list = list.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.id.toLowerCase().includes(q),
      )
    }
    return list
  }, [selectedCategory, searchQuery])

  if (!open) return null

  return (
    <EditorDialog onClose={onClose} title="背景图库 (学习自 Shots.so)">
      <div className="bg-picker-container">
        {/* Search & Quick Actions */}
        <div className="bg-picker-topbar">
          <input
            type="search"
            className="text-input bg-search-input"
            placeholder="搜索背景（如：日落、磨砂、宇宙、灰、蓝…）"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="搜索背景"
          />
          <div className="bg-picker-quick-buttons">
            <button
              type="button"
              className={`button bg-quick-btn ${currentMode === 'source-blur' ? 'is-active' : ''}`}
              onClick={() => {
                onSelectSourceBlur()
                onClose()
              }}
              title="使用截图高斯模糊作为背景"
            >
              <span className="swatch-icon">◌</span>
              <span>截图模糊</span>
            </button>
            <button
              type="button"
              className={`button bg-quick-btn ${currentMode === 'custom' ? 'is-active' : ''}`}
              onClick={() => {
                onUploadCustom()
                onClose()
              }}
              title="上传本地图片作为背景"
            >
              <span className="swatch-icon">＋</span>
              <span>上传图片</span>
            </button>
          </div>
        </div>

        {/* Category Filter Pills */}
        <div className="bg-category-pills" role="tablist" aria-label="背景分类">
          {BACKGROUND_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCategory === cat.id}
              className={`bg-category-pill ${selectedCategory === cat.id ? 'is-selected' : ''}`}
              onClick={() => setSelectedCategory(cat.id)}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {/* Presets Grid */}
        <div className="bg-presets-grid" role="listbox" aria-label="背景预设列表">
          {filteredPresets.map((preset) => {
            const isSelected =
              (currentMode === preset.type || (currentMode === 'solid' && preset.type === 'solid')) &&
              currentPresetId === preset.id

            return (
              <button
                key={preset.id}
                type="button"
                className={`bg-preset-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  onSelectPreset(preset)
                  onClose()
                }}
                title={`应用背景「${preset.name}」`}
              >
                <div className="bg-preset-swatch">
                  {preset.type === 'solid' ? (
                    <div className="bg-swatch-fill" style={{ backgroundColor: preset.value }} />
                  ) : preset.type === 'gradient' ? (
                    <div className="bg-swatch-fill" style={{ background: preset.value }} />
                  ) : (
                    <img
                      className="bg-swatch-img"
                      src={preset.preview || preset.value}
                      alt={preset.name}
                      loading="lazy"
                    />
                  )}
                  {isSelected && (
                    <div className="bg-preset-badge">
                      <svg viewBox="0 0 20 20" fill="currentColor" width="14" height="14">
                        <path
                          fillRule="evenodd"
                          d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                          clipRule="evenodd"
                        />
                      </svg>
                    </div>
                  )}
                </div>
                <span className="bg-preset-name">{preset.name}</span>
              </button>
            )
          })}
        </div>

        {filteredPresets.length === 0 && (
          <div className="bg-presets-empty">
            <p>没有找到与「{searchQuery}」匹配的背景</p>
          </div>
        )}
      </div>
    </EditorDialog>
  )
}
