/**
 * Preset background library inspired by shots.so and tailored for Phonorama mockups.
 * Includes curated solids, multi-stop mesh-like linear gradients, and atmospheric image wallpapers.
 */

export type BackgroundType = 'solid' | 'gradient' | 'image' | 'source-blur' | 'custom'

export interface BackgroundCategory {
  id: string
  name: string
  icon?: string
}

export interface BackgroundPreset {
  id: string
  name: string
  type: 'solid' | 'gradient' | 'image'
  value: string // hex color, css linear-gradient, or high-res image URL
  preview?: string // thumbnail preview for images
  category: string
  dark?: boolean
  creditLabel?: string
  creditLink?: string
}

export const BACKGROUND_CATEGORIES: BackgroundCategory[] = [
  { id: 'all', name: '全部' },
  { id: 'gradient', name: '潮流渐变' },
  { id: 'solid', name: '经典纯色' },
  { id: 'glass', name: '磨砂玻璃' },
  { id: 'cosmic', name: '宇宙星系' },
  { id: 'mystic', name: '幻彩柔光' },
  { id: 'desktop', name: '系统桌面' },
  { id: 'abstract', name: '三维抽象' },
  { id: 'earth', name: '自然大地' },
  { id: 'texture', name: '极简肌理' },
]

/** Curated Solids (Shots.so inspired modern neutrals, primaries, pastels & macaron tones) */
export const SOLID_PRESETS: BackgroundPreset[] = [
  // Neutrals (App Store standard)
  { id: 'solid-gray', name: '浅灰', type: 'solid', value: '#E8EAED', category: 'solid' },
  { id: 'solid-warm', name: '暖白', type: 'solid', value: '#F7F2EC', category: 'solid' },
  { id: 'solid-pure-white', name: '洁白', type: 'solid', value: '#FFFFFF', category: 'solid' },
  { id: 'solid-snow', name: '雪白', type: 'solid', value: '#F8F9FA', category: 'solid' },
  { id: 'solid-silver', name: '银灰', type: 'solid', value: '#DEE2E6', category: 'solid' },
  { id: 'solid-slate', name: '钛灰', type: 'solid', value: '#ADB5BD', category: 'solid' },
  { id: 'solid-charcoal', name: '深炭灰', type: 'solid', value: '#495057', category: 'solid', dark: true },
  { id: 'solid-black', name: '曜黑', type: 'solid', value: '#151617', category: 'solid', dark: true },
  { id: 'solid-dark', name: '墨黑', type: 'solid', value: '#212529', category: 'solid', dark: true },

  // Vibrant Accents
  { id: 'solid-coral', name: '珊瑚红', type: 'solid', value: '#FF595E', category: 'solid' },
  { id: 'solid-orange', name: '日落橙', type: 'solid', value: '#FF924C', category: 'solid' },
  { id: 'solid-amber', name: '活力黄', type: 'solid', value: '#FFCA3A', category: 'solid' },
  { id: 'solid-lime', name: '青柠绿', type: 'solid', value: '#C5CA30', category: 'solid' },
  { id: 'solid-emerald', name: '嫩草绿', type: 'solid', value: '#8AC926', category: 'solid' },
  { id: 'solid-mint', name: '薄荷绿', type: 'solid', value: '#3FC95D', category: 'solid' },
  { id: 'solid-teal', name: '蓝绿', type: 'solid', value: '#36949D', category: 'solid' },
  { id: 'solid-ocean', name: '明澈蓝', type: 'solid', value: '#1982C4', category: 'solid' },
  { id: 'solid-royal-blue', name: '克莱因蓝', type: 'solid', value: '#4267AC', category: 'solid' },
  { id: 'solid-indigo', name: '暗靛紫', type: 'solid', value: '#565AA0', category: 'solid' },
  { id: 'solid-purple', name: '深郁紫', type: 'solid', value: '#6A4C93', category: 'solid', dark: true },
  { id: 'solid-berry', name: '莓果粉', type: 'solid', value: '#EE4B86', category: 'solid' },

  // Macaron / Soft Pastels
  { id: 'solid-soft-pink', name: '马卡龙粉', type: 'solid', value: '#FFADAD', category: 'solid' },
  { id: 'solid-soft-peach', name: '蜜桃杏', type: 'solid', value: '#FFC2A9', category: 'solid' },
  { id: 'solid-soft-cream', name: '奶油黄', type: 'solid', value: '#FFD6A5', category: 'solid' },
  { id: 'solid-soft-butter', name: '轻黄油', type: 'solid', value: '#FDFFB6', category: 'solid' },
  { id: 'solid-soft-sage', name: '青鼠绿', type: 'solid', value: '#CAFFBF', category: 'solid' },
  { id: 'solid-soft-mint', name: '淡薄荷', type: 'solid', value: '#C3FFD0', category: 'solid' },
  { id: 'solid-soft-sky', name: '云朵蓝', type: 'solid', value: '#A0C4FF', category: 'solid' },
  { id: 'solid-soft-lavender', name: '淡香芋', type: 'solid', value: '#BDB2FF', category: 'solid' },
  { id: 'solid-soft-rose', name: '樱花粉', type: 'solid', value: '#FFC7EC', category: 'solid' },
]

/** Multi-stop modern CSS gradients directly extracted from Shots.so */
export const GRADIENT_PRESETS: BackgroundPreset[] = [
  {
    id: 'gradient-sunset-glow',
    name: '日落霓虹',
    type: 'gradient',
    value: 'linear-gradient(140deg, #ff6432 12.8%, #ff0065 43.52%, #7b2eff 84.34%)',
    category: 'gradient',
  },
  {
    id: 'gradient-cyberpunk',
    name: '赛博夜影',
    type: 'gradient',
    value: 'linear-gradient(140deg, #f4e5f0, #e536ab, #5c03bc, #0e0725)',
    category: 'gradient',
    dark: true,
  },
  {
    id: 'gradient-purple-dream',
    name: '紫韵遐想',
    type: 'gradient',
    value: 'linear-gradient(135deg, #eeddf3, #ee92b1, #6330b4)',
    category: 'gradient',
  },
  {
    id: 'gradient-sky-peach',
    name: '晴空蜜桃',
    type: 'gradient',
    value: 'linear-gradient(113.96deg, #45BEE8 13.54%, #D6A1AC 50%, #E88C5D 85.42%)',
    category: 'gradient',
  },
  {
    id: 'gradient-mint-rose',
    name: '薄荷玫瑰',
    type: 'gradient',
    value: 'linear-gradient(113.96deg, #45E99F 11.98%, #D5A89B 50%, #E84698 85.42%)',
    category: 'gradient',
  },
  {
    id: 'gradient-aquamarine-blush',
    name: '海蓝柔霞',
    type: 'gradient',
    value: 'linear-gradient(113.96deg, #45DFE8 11.98%, #D3AAAF 50%, #E86764 85.42%)',
    category: 'gradient',
  },
  {
    id: 'gradient-spring-bloom',
    name: '早春拂晓',
    type: 'gradient',
    value: 'linear-gradient(293.96deg, #A0E97D 11.46%, #A9CBB1 50%, #C080E8 88.54%)',
    category: 'gradient',
  },
  {
    id: 'gradient-steel-blue',
    name: '钛钢冷雾',
    type: 'gradient',
    value: 'linear-gradient(-45deg, #727a9a, #d8dbe9)',
    category: 'gradient',
  },
  {
    id: 'gradient-midnight',
    name: '极夜星黑',
    type: 'gradient',
    value: 'linear-gradient(135deg, #303030, #101010)',
    category: 'gradient',
    dark: true,
  },
  {
    id: 'gradient-cyan-ocean',
    name: '碧波青蓝',
    type: 'gradient',
    value: 'linear-gradient(135deg, #4facfe, #00f2fe)',
    category: 'gradient',
  },
  {
    id: 'gradient-deep-azure',
    name: '幻光深蓝',
    type: 'gradient',
    value: 'linear-gradient(135deg, #0acffe, #495aff)',
    category: 'gradient',
  },
  {
    id: 'gradient-royal-indigo',
    name: '皇室紫罗兰',
    type: 'gradient',
    value: 'linear-gradient(-45deg, #3D4E81 0%, #5753C9 48%, #6E7FF3 100%)',
    category: 'gradient',
  },
  {
    id: 'gradient-sunrise-sorbet',
    name: '晨光雪葩',
    type: 'gradient',
    value: 'linear-gradient(135deg, #c6ffdd, #fbd786, #f7797d)',
    category: 'gradient',
  },
  {
    id: 'gradient-warm-amber',
    name: '琥珀暮色',
    type: 'gradient',
    value: 'linear-gradient(135deg, #f8d081, #ee8144)',
    category: 'gradient',
  },
  {
    id: 'gradient-fiery-red',
    name: '烈焰极光',
    type: 'gradient',
    value: 'linear-gradient(-45deg, #f83600 0%, #f9d423 100%)',
    category: 'gradient',
  },
  {
    id: 'gradient-fresh-lime',
    name: '清新草露',
    type: 'gradient',
    value: 'linear-gradient(135deg, #d4fc79, #96e6a1)',
    category: 'gradient',
  },
  {
    id: 'gradient-emerald-isle',
    name: '翠绿之屿',
    type: 'gradient',
    value: 'linear-gradient(135deg, #43e97b, #38f9d7)',
    category: 'gradient',
  },
  {
    id: 'gradient-solar-flare',
    name: '荧光金阳',
    type: 'gradient',
    value: 'linear-gradient(135deg, #f9f047, #0fd850)',
    category: 'gradient',
  },
  {
    id: 'gradient-aurora-purple',
    name: '欧若拉紫',
    type: 'gradient',
    value: 'linear-gradient(-225deg, #69EACB 0%, #EACCF8 48%, #6654F1 100%)',
    category: 'gradient',
  },
  {
    id: 'gradient-lavender-mist',
    name: '薰衣草晨雾',
    type: 'gradient',
    value: 'linear-gradient(135deg, #d7ebeb, #f4afe9, #9d7ef3)',
    category: 'gradient',
  },
  {
    id: 'gradient-twilight-slate',
    name: '暮光静谧',
    type: 'gradient',
    value: 'linear-gradient(-45deg, #505285 0%, #585e92 12%, #65689f 25%, #7474b0 37%, #7e7ebb 50%, #8389c7 62%, #9795d4 75%, #a2a1dc 87%, #b5aee4 100%)',
    category: 'gradient',
    dark: true,
  },
]

/** Paper Glass (Frosted Glass) wallpapers from Shots.so */
export const GLASS_PRESETS: BackgroundPreset[] = Array.from({ length: 11 }, (_, i) => {
  const index = i + 1
  return {
    id: `glass-${index}`,
    name: `磨砂玻璃 ${index}`,
    type: 'image' as const,
    value: `https://shots.so/display-assets/backgrounds/paper-glass/original/glass-${index}.jpg`,
    preview: `https://shots.so/display-assets/backgrounds/paper-glass/preview/glass-${index}.jpg`,
    category: 'glass',
    creditLabel: 'Paper',
  }
})

/** Cosmic Gradient series from Shots.so */
export const COSMIC_PRESETS: BackgroundPreset[] = Array.from({ length: 10 }, (_, i) => {
  const index = i + 1
  return {
    id: `cosmic-${index}`,
    name: `宇宙光晕 ${index}`,
    type: 'image' as const,
    value: `https://assets.shots.so/original/cosmic/${index}.jpg`,
    preview: `https://assets.shots.so/preview/cosmic/${index}.jpg`,
    category: 'cosmic',
  }
})

/** Mystic Ambient mesh series from Shots.so */
export const MYSTIC_PRESETS: BackgroundPreset[] = [
  ...Array.from({ length: 6 }, (_, i) => ({
    id: `mystic-${i + 9}`,
    name: `幻彩柔光 ${i + 1}`,
    type: 'image' as const,
    value: `https://assets.shots.so/mystic-gradients/original/${i + 9}.jpg`,
    preview: `https://assets.shots.so/mystic-gradients/preview/${i + 9}.jpg`,
    category: 'mystic',
  })),
  ...Array.from({ length: 8 }, (_, i) => ({
    id: `mystic-${i + 1}`,
    name: `幻彩柔光 ${i + 7}`,
    type: 'image' as const,
    value: `https://assets.shots.so/mystic-gradients/original/${i + 1}.jpg`,
    preview: `https://assets.shots.so/mystic-gradients/preview/${i + 1}.jpg`,
    category: 'mystic',
  })),
]

/** macOS Desktop System Wallpapers */
export const DESKTOP_PRESETS: BackgroundPreset[] = [
  {
    id: 'desktop-tahoe-light',
    name: 'Tahoe 浅色',
    type: 'image',
    value: 'https://shots.so/display-assets/backgrounds/desktop/original/tahoe-light.jpg',
    preview: 'https://shots.so/display-assets/backgrounds/desktop/preview/tahoe-light.jpg',
    category: 'desktop',
  },
  {
    id: 'desktop-tahoe-dark',
    name: 'Tahoe 深色',
    type: 'image',
    value: 'https://shots.so/display-assets/backgrounds/desktop/original/tahoe-dark.jpg',
    preview: 'https://shots.so/display-assets/backgrounds/desktop/preview/tahoe-dark.jpg',
    category: 'desktop',
    dark: true,
  },
  {
    id: 'desktop-tahoe-day',
    name: 'Tahoe 湖泊白天',
    type: 'image',
    value: 'https://shots.so/display-assets/backgrounds/desktop/original/tahoe-landscape-day.jpg',
    preview: 'https://shots.so/display-assets/backgrounds/desktop/preview/tahoe-landscape-day.jpg',
    category: 'desktop',
  },
  {
    id: 'desktop-tahoe-night',
    name: 'Tahoe 湖泊夜晚',
    type: 'image',
    value: 'https://shots.so/display-assets/backgrounds/desktop/original/tahoe-landscape-night.jpg',
    preview: 'https://shots.so/display-assets/backgrounds/desktop/preview/tahoe-landscape-night.jpg',
    category: 'desktop',
    dark: true,
  },
  {
    id: 'desktop-sequoia-light',
    name: 'Sequoia 浅色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/sequoia-light.jpeg',
    preview: 'https://assets.shots.so/preview/desktop/sequoia-light.jpeg',
    category: 'desktop',
  },
  {
    id: 'desktop-sequoia-dark',
    name: 'Sequoia 深色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/sequoia-dark.jpeg',
    preview: 'https://assets.shots.so/preview/desktop/sequoia-dark.jpeg',
    category: 'desktop',
    dark: true,
  },
  {
    id: 'desktop-sonoma-light',
    name: 'Sonoma 浅色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/sonoma-light.jpg',
    preview: 'https://assets.shots.so/preview/desktop/sonoma-light.jpg',
    category: 'desktop',
  },
  {
    id: 'desktop-sonoma-dark',
    name: 'Sonoma 深色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/sonoma-dark.jpg',
    preview: 'https://assets.shots.so/preview/desktop/sonoma-dark.jpg',
    category: 'desktop',
    dark: true,
  },
  {
    id: 'desktop-ventura-light',
    name: 'Ventura 浅色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/ventura-light.jpg',
    preview: 'https://assets.shots.so/preview/desktop/ventura-light.jpg',
    category: 'desktop',
  },
  {
    id: 'desktop-monterey-light',
    name: 'Monterey 浅色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/monterey-light.jpg',
    preview: 'https://assets.shots.so/preview/desktop/monterey-light.jpg',
    category: 'desktop',
  },
  {
    id: 'desktop-bigsur-light',
    name: 'Big Sur 浅色',
    type: 'image',
    value: 'https://assets.shots.so/original/desktop/bigsur-light.jpg',
    preview: 'https://assets.shots.so/preview/desktop/bigsur-light.jpg',
    category: 'desktop',
  },
]

/** Abstract 3D Wallpapers */
export const ABSTRACT_PRESETS: BackgroundPreset[] = [
  {
    id: 'abstract-flow-1',
    name: '流体波浪 1',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1687042277425-89b414406d3a?q=90&w=1800&auto=format&fit=crop',
    preview: 'https://images.unsplash.com/photo-1687042277425-89b414406d3a?q=80&w=160&auto=format&fit=crop',
    category: 'abstract',
  },
  {
    id: 'abstract-flow-2',
    name: '流体波浪 2',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1687042277586-971369d3d241?q=90&w=1800&auto=format&fit=crop',
    preview: 'https://images.unsplash.com/photo-1687042277586-971369d3d241?q=80&w=160&auto=format&fit=crop',
    category: 'abstract',
  },
  {
    id: 'abstract-flow-3',
    name: '炫彩光影',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1620121684840-edffcfc4b878?q=90&w=1800&auto=format&fit=crop',
    preview: 'https://images.unsplash.com/photo-1620121684840-edffcfc4b878?q=80&w=160&auto=format&fit=crop',
    category: 'abstract',
  },
  {
    id: 'abstract-sphere',
    name: '三维幻影',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1687392946855-8e35efa25ad7?q=90&w=1600&auto=format&fit=crop',
    preview: 'https://images.unsplash.com/photo-1687392946855-8e35efa25ad7?q=80&w=160&auto=format&fit=crop',
    category: 'abstract',
  },
  {
    id: 'abstract-wave',
    name: '幻彩流纹',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1620121692029-d088224ddc74?q=90&w=1800&auto=format&fit=crop',
    preview: 'https://images.unsplash.com/photo-1620121692029-d088224ddc74?q=80&w=160&auto=format&fit=crop',
    category: 'abstract',
  },
]

/** Earth & Nature Landscapes */
export const EARTH_PRESETS: BackgroundPreset[] = [
  {
    id: 'earth-dune',
    name: '沙丘光影',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1482976818992-9487ee04f08b?auto=format&fit=crop&w=1800&q=90',
    preview: 'https://images.unsplash.com/photo-1482976818992-9487ee04f08b?auto=format&fit=crop&w=160&q=80',
    category: 'earth',
  },
  {
    id: 'earth-mountain',
    name: '极简雪山',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1554147090-e1221a04a025?auto=format&fit=crop&w=2000&q=80',
    preview: 'https://images.unsplash.com/photo-1554147090-e1221a04a025?auto=format&fit=crop&w=160&q=80',
    category: 'earth',
  },
  {
    id: 'earth-sea',
    name: '静谧蔚蓝',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1499988921418-b7df40ff03f9?auto=format&fit=crop&w=2000&q=90',
    preview: 'https://images.unsplash.com/photo-1499988921418-b7df40ff03f9?auto=format&fit=crop&w=160&q=80',
    category: 'earth',
  },
  {
    id: 'earth-mist',
    name: '晨曦云雾',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1490358930084-2d26f21dc211?auto=format&fit=crop&w=1800&q=90',
    preview: 'https://images.unsplash.com/photo-1490358930084-2d26f21dc211?auto=format&fit=crop&w=160&q=80',
    category: 'earth',
  },
  {
    id: 'earth-lake',
    name: '镜面冰湖',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1511860810434-a92f84c6f01e?auto=format&fit=crop&w=2600&q=100',
    preview: 'https://images.unsplash.com/photo-1511860810434-a92f84c6f01e?auto=format&fit=crop&w=160&q=80',
    category: 'earth',
  },
]

/** Texture / Minimal Architecture */
export const TEXTURE_PRESETS: BackgroundPreset[] = [
  {
    id: 'texture-linen',
    name: '自然亚麻',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1495195129352-aeb325a55b65?auto=format&fit=crop&w=1600&q=80',
    preview: 'https://images.unsplash.com/photo-1495195129352-aeb325a55b65?auto=format&fit=crop&w=160&q=80',
    category: 'texture',
  },
  {
    id: 'texture-concrete',
    name: '极简水泥',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1531824475211-72594993ce2a?auto=format&fit=crop&w=1600&q=80',
    preview: 'https://images.unsplash.com/photo-1531824475211-72594993ce2a?auto=format&fit=crop&w=160&q=80',
    category: 'texture',
  },
  {
    id: 'texture-stone',
    name: '石材肌理',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1506968430777-bf7784a87f23?auto=format&fit=crop&w=1600&q=80',
    preview: 'https://images.unsplash.com/photo-1506968430777-bf7784a87f23?auto=format&fit=crop&w=160&q=80',
    category: 'texture',
  },
  {
    id: 'texture-arch-1',
    name: '光影建筑 1',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1642455487913-1e21f9f6f5a0?auto=format&fit=crop&w=1600&q=80',
    preview: 'https://images.unsplash.com/photo-1642455487913-1e21f9f6f5a0?auto=format&fit=crop&w=160&q=80',
    category: 'texture',
  },
  {
    id: 'texture-arch-2',
    name: '光影建筑 2',
    type: 'image',
    value: 'https://images.unsplash.com/photo-1639430257115-f63af9eab97d?auto=format&fit=crop&w=1600&q=80',
    preview: 'https://images.unsplash.com/photo-1639430257115-f63af9eab97d?auto=format&fit=crop&w=160&q=80',
    category: 'texture',
  },
]

/** Full library of all background presets */
export const ALL_BACKGROUND_PRESETS: BackgroundPreset[] = [
  ...GRADIENT_PRESETS,
  ...SOLID_PRESETS,
  ...GLASS_PRESETS,
  ...COSMIC_PRESETS,
  ...MYSTIC_PRESETS,
  ...DESKTOP_PRESETS,
  ...ABSTRACT_PRESETS,
  ...EARTH_PRESETS,
  ...TEXTURE_PRESETS,
]

/** Quick solid colors kept for backward compatibility with classic presets */
export const CLASSIC_BG_PRESETS = [
  { id: 'gray', label: '浅灰', color: '#E8EAED' },
  { id: 'warm', label: '暖白', color: '#F7F2EC' },
  { id: 'white', label: '白', color: '#F7F7F8' },
  { id: 'black', label: '黑', color: '#1A1B1E' },
] as const

/** Finds preset by ID */
export function findBackgroundPreset(id: string): BackgroundPreset | undefined {
  return ALL_BACKGROUND_PRESETS.find((p) => p.id === id)
}
