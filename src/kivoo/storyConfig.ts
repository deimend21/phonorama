import type { AppStorePresetId } from '../export/cropFrame'
import type { SavedViewPose } from '../views/storage'

export type KivooTextStyle = {
  fontId: string
  weight: number
  sizeRatio: number
  lineHeight: number
  letterSpacing: number
  color: string
  x: number
  y: number
}

export type KivooSlideConfig = {
  id: string
  name: string
  source: string
  headline: string
  presetId: AppStorePresetId
  backgroundId: 'warm'
  phonePose: SavedViewPose
  /** Extra world-space composition offset. Negative Y moves the phone down on screen. */
  phoneCompositionOffset: { x: number; y: number }
  brand: KivooTextStyle
  title: KivooTextStyle
}

/**
 * Agent-facing source of truth for the Kivoo App Store story.
 *
 * Coordinates are normalized to the editor stage unless explicitly noted.
 * Keep all design-critical numbers here instead of scattering magic numbers
 * through App.tsx. Automated layout checks consume the same metadata.
 */
export const KIVOO_STORY = {
  canvas: { width: 1242, height: 2688 },
  presetId: 'iphone-1242x2688' as AppStorePresetId,
  background: { id: 'warm' as const, color: '#F7F2EC' },
  safeArea: {
    horizontalRatio: 0.08,
    topRatio: 0.06,
    bottomRatio: 0.05,
    /** Required visible separation between title and phone in exported pixels. */
    minTitlePhoneGapPx: 56,
  },
  brandText: 'KIVOO  ·  PHOTO TIDY',
  slides: [
    {
      id: '01',
      name: '01 核心价值',
      source: '/kivoo/zh-Hans/01.png',
      headline: '不只是清理\n更是找到真正想留下的照片',
      presetId: 'iphone-1242x2688',
      backgroundId: 'warm',
      phonePose: { rotation: { x: -0.08, y: 0.12, z: -0.008 }, distance: 5.46, pan: { x: 0.02, y: -0.10 } },
      phoneCompositionOffset: { x: 0, y: -0.20 },
      brand: { fontId: 'montserrat', weight: 600, sizeRatio: 0.011, lineHeight: 1.2, letterSpacing: 0.18, color: '#B56252', x: 0.5, y: 0.210 },
      title: { fontId: 'noto-sans-sc', weight: 600, sizeRatio: 0.019, lineHeight: 1.20, letterSpacing: 0.005, color: '#302E2B', x: 0.5, y: 0.260 },
    },
    {
      id: '02',
      name: '02 继续上次',
      source: '/kivoo/zh-Hans/02.png',
      headline: '记住上次位置\n不重复整理',
      presetId: 'iphone-1242x2688',
      backgroundId: 'warm',
      phonePose: { rotation: { x: -0.10, y: -0.12, z: 0.008 }, distance: 5.52, pan: { x: -0.015, y: -0.10 } },
      phoneCompositionOffset: { x: 0, y: -0.20 },
      brand: { fontId: 'montserrat', weight: 600, sizeRatio: 0.011, lineHeight: 1.2, letterSpacing: 0.18, color: '#B56252', x: 0.5, y: 0.210 },
      title: { fontId: 'noto-sans-sc', weight: 600, sizeRatio: 0.023, lineHeight: 1.20, letterSpacing: 0.005, color: '#302E2B', x: 0.5, y: 0.260 },
    },
    {
      id: '03',
      name: '03 快速决策',
      source: '/kivoo/zh-Hans/03.png',
      headline: '手势滑动\n高效整理照片',
      presetId: 'iphone-1242x2688',
      backgroundId: 'warm',
      phonePose: { rotation: { x: -0.08, y: 0.10, z: -0.006 }, distance: 5.48, pan: { x: 0.015, y: -0.10 } },
      phoneCompositionOffset: { x: 0, y: -0.20 },
      brand: { fontId: 'montserrat', weight: 600, sizeRatio: 0.011, lineHeight: 1.2, letterSpacing: 0.18, color: '#B56252', x: 0.5, y: 0.210 },
      title: { fontId: 'noto-sans-sc', weight: 600, sizeRatio: 0.023, lineHeight: 1.20, letterSpacing: 0.005, color: '#302E2B', x: 0.5, y: 0.260 },
    },
    {
      id: '04',
      name: '04 继续深入',
      source: '/kivoo/zh-Hans/04.png',
      headline: '从留下的照片里\n再选一次',
      presetId: 'iphone-1242x2688',
      backgroundId: 'warm',
      phonePose: { rotation: { x: -0.10, y: -0.10, z: 0.006 }, distance: 5.56, pan: { x: -0.015, y: -0.10 } },
      phoneCompositionOffset: { x: 0, y: -0.20 },
      brand: { fontId: 'montserrat', weight: 600, sizeRatio: 0.011, lineHeight: 1.2, letterSpacing: 0.18, color: '#B56252', x: 0.5, y: 0.210 },
      title: { fontId: 'noto-sans-sc', weight: 600, sizeRatio: 0.023, lineHeight: 1.20, letterSpacing: 0.005, color: '#302E2B', x: 0.5, y: 0.260 },
    },
    {
      id: '05',
      name: '05 逐层提纯',
      source: '/kivoo/zh-Hans/05.png',
      headline: '越往下，照片越少\n也越重要',
      presetId: 'iphone-1242x2688',
      backgroundId: 'warm',
      phonePose: { rotation: { x: -0.07, y: 0.08, z: -0.005 }, distance: 5.50, pan: { x: 0.012, y: -0.10 } },
      phoneCompositionOffset: { x: 0, y: -0.20 },
      brand: { fontId: 'montserrat', weight: 600, sizeRatio: 0.011, lineHeight: 1.2, letterSpacing: 0.18, color: '#B56252', x: 0.5, y: 0.210 },
      title: { fontId: 'noto-sans-sc', weight: 600, sizeRatio: 0.023, lineHeight: 1.20, letterSpacing: 0.005, color: '#302E2B', x: 0.5, y: 0.260 },
    },
    {
      id: '06',
      name: '06 找到最爱',
      source: '/kivoo/zh-Hans/06.png',
      headline: '最深的一层\n就是你的最爱',
      presetId: 'iphone-1242x2688',
      backgroundId: 'warm',
      phonePose: { rotation: { x: -0.06, y: 0.02, z: 0 }, distance: 5.44, pan: { x: 0, y: -0.10 } },
      phoneCompositionOffset: { x: 0, y: -0.20 },
      brand: { fontId: 'montserrat', weight: 600, sizeRatio: 0.011, lineHeight: 1.2, letterSpacing: 0.18, color: '#B56252', x: 0.5, y: 0.210 },
      title: { fontId: 'noto-sans-sc', weight: 600, sizeRatio: 0.023, lineHeight: 1.20, letterSpacing: 0.005, color: '#302E2B', x: 0.5, y: 0.260 },
    },
  ] satisfies KivooSlideConfig[],
} as const

export type KivooStory = typeof KIVOO_STORY

const englishHeadlines = [
  'Not just cleanup.\nFind the photos worth keeping.',
  'Pick up where you left off.\nNo need to sort twice.',
  'Swipe both ways.\nTidy photos faster.',
  'Go one layer deeper.\nReview what you kept.',
  'Fewer photos down the stack.\nMore of them matter.',
  'At the deepest layer,\nyou’ll find your favorites.',
] as const

const englishTitleSizes = [0.0152, 0.018, 0.020, 0.020, 0.015, 0.019] as const

export const KIVOO_STORY_EN: KivooStory = {
  ...KIVOO_STORY,
  slides: KIVOO_STORY.slides.map((slide, index) => ({
    ...slide,
    name: `${slide.id} EN`,
    source: `/kivoo/en/${slide.id}.PNG`,
    headline: englishHeadlines[index] ?? slide.headline,
    title: {
      ...slide.title,
      fontId: 'montserrat',
      weight: 600,
      sizeRatio: englishTitleSizes[index] ?? 0.018,
      lineHeight: 1.18,
      letterSpacing: -0.01,
    },
  })) as unknown as typeof KIVOO_STORY.slides,
}

export function kivooSlideForIndex(index: number, story: KivooStory = KIVOO_STORY) {
  return story.slides[index] ?? story.slides[0]
}
