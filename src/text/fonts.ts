/**
 * Commercially-usable web fonts (SIL Open Font License / Apache-2.0).
 *
 * Served from Google Fonts, with `fonts.googleapis.cn` (Google's China mirror)
 * as an automatic fallback when the primary host is unreachable.
 *
 * Every family below is redistributable and safe to bake into exported
 * screenshots and videos you ship commercially.
 */

export type FontGroup = '中文' | '西文'

export type FontDef = {
  id: string
  /** Display name shown in the picker. */
  label: string
  /** CSS font-family name, exactly as registered by the provider. */
  family: string
  /** Google Fonts css2 query fragment for this family. */
  query: string
  /** Weights the family actually ships — the picker only offers these. */
  weights: number[]
  group: FontGroup
  style: string
  license: string
}

/** Used verbatim by both the DOM preview and the canvas export painter. */
export const FONT_FALLBACK =
  '"PingFang SC", -apple-system, BlinkMacSystemFont, "Microsoft YaHei", sans-serif'

export const FONTS: FontDef[] = [
  {
    id: 'noto-sans-sc',
    label: '思源黑体',
    family: 'Noto Sans SC',
    query: 'Noto+Sans+SC:wght@300..900',
    weights: [300, 400, 500, 700, 900],
    group: '中文',
    style: '现代中性 · 标题正文通用',
    license: 'OFL',
  },
  {
    id: 'noto-serif-sc',
    label: '思源宋体',
    family: 'Noto Serif SC',
    query: 'Noto+Serif+SC:wght@400..900',
    weights: [400, 500, 700, 900],
    group: '中文',
    style: '典雅衬线 · 人文气质',
    license: 'OFL',
  },
  {
    id: 'zcool-qingke-huangyou',
    label: '站酷庆科黄油体',
    family: 'ZCOOL QingKe HuangYou',
    query: 'ZCOOL+QingKe+HuangYou',
    weights: [400],
    group: '中文',
    style: '圆润厚重 · 促销标题',
    license: 'OFL',
  },
  {
    id: 'zcool-kuaile',
    label: '站酷快乐体',
    family: 'ZCOOL KuaiLe',
    query: 'ZCOOL+KuaiLe',
    weights: [400],
    group: '中文',
    style: '活泼手写 · 轻松调性',
    license: 'OFL',
  },
  {
    id: 'ma-shan-zheng',
    label: '马善政毛笔楷书',
    family: 'Ma Shan Zheng',
    query: 'Ma+Shan+Zheng',
    weights: [400],
    group: '中文',
    style: '毛笔行楷 · 国风',
    license: 'OFL',
  },
  {
    id: 'zhi-mang-xing',
    label: '志莽行书',
    family: 'Zhi Mang Xing',
    query: 'Zhi+Mang+Xing',
    weights: [400],
    group: '中文',
    style: '潇洒行书 · 强调短句',
    license: 'OFL',
  },
  {
    id: 'inter',
    label: 'Inter',
    family: 'Inter',
    query: 'Inter:wght@300..900',
    weights: [300, 400, 500, 600, 700, 800, 900],
    group: '西文',
    style: '界面正体 · 数字清晰',
    license: 'OFL',
  },
  {
    id: 'montserrat',
    label: 'Montserrat',
    family: 'Montserrat',
    query: 'Montserrat:wght@400..800',
    weights: [400, 500, 600, 700, 800],
    group: '西文',
    style: '几何无衬线 · 海报感',
    license: 'OFL',
  },
  {
    id: 'poppins',
    label: 'Poppins',
    family: 'Poppins',
    query: 'Poppins:wght@400;500;600;700',
    weights: [400, 500, 600, 700],
    group: '西文',
    style: '圆润几何 · 亲和',
    license: 'OFL',
  },
  {
    id: 'dm-sans',
    label: 'DM Sans',
    family: 'DM Sans',
    query: 'DM+Sans:wght@400..700',
    weights: [400, 500, 700],
    group: '西文',
    style: '克制现代 · 长文易读',
    license: 'OFL',
  },
  {
    id: 'space-grotesk',
    label: 'Space Grotesk',
    family: 'Space Grotesk',
    query: 'Space+Grotesk:wght@400..700',
    weights: [400, 500, 600, 700],
    group: '西文',
    style: '技术感 · 略带怪趣',
    license: 'OFL',
  },
  {
    id: 'playfair-display',
    label: 'Playfair Display',
    family: 'Playfair Display',
    query: 'Playfair+Display:wght@400..900',
    weights: [400, 500, 600, 700, 800, 900],
    group: '西文',
    style: '高对比衬线 · 优雅',
    license: 'OFL',
  },
  {
    id: 'bebas-neue',
    label: 'Bebas Neue',
    family: 'Bebas Neue',
    query: 'Bebas+Neue',
    weights: [400],
    group: '西文',
    style: '窄体大写 · 强冲击',
    license: 'OFL',
  },
  {
    id: 'anton',
    label: 'Anton',
    family: 'Anton',
    query: 'Anton',
    weights: [400],
    group: '西文',
    style: '超粗窄体 · 运动风',
    license: 'OFL',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono',
    family: 'JetBrains Mono',
    query: 'JetBrains+Mono:wght@400..700',
    weights: [400, 500, 700],
    group: '西文',
    style: '等宽 · 代码与数据',
    license: 'OFL',
  },
]

export const DEFAULT_FONT_ID = 'noto-sans-sc'

export function getFont(id: string): FontDef {
  return FONTS.find((f) => f.id === id) ?? FONTS[0]
}

export function fontStack(family: string): string {
  return `"${family}", ${FONT_FALLBACK}`
}

const WEIGHT_LABELS: Record<number, string> = {
  300: '细体 Light',
  400: '常规 Regular',
  500: '中等 Medium',
  600: '半粗 SemiBold',
  700: '粗体 Bold',
  800: '特粗 ExtraBold',
  900: '极粗 Black',
}

export function weightLabel(weight: number): string {
  return WEIGHT_LABELS[weight] ?? `${weight}`
}

/** Google Fonts css2 request for every family above. */
export const FONT_QUERY = FONTS.map((f) => `family=${f.query}`).join('&')

const LINK_ID = 'phonorama-fonts'
const CDN_BASES = ['https://fonts.googleapis.com', 'https://fonts.googleapis.cn']

/**
 * Inject the webfont stylesheet once. If the first host fails (network block),
 * the next mirror is tried automatically.
 */
export function loadFontStylesheet() {
  if (typeof document === 'undefined') return
  if (document.getElementById(LINK_ID)) return

  let index = 0
  const attempt = () => {
    if (index >= CDN_BASES.length) return
    const base = CDN_BASES[index++]
    const link = document.createElement('link')
    link.id = LINK_ID
    link.rel = 'stylesheet'
    link.href = `${base}/css2?${FONT_QUERY}&display=swap`
    link.crossOrigin = 'anonymous'
    link.onerror = () => {
      link.remove()
      attempt()
    }
    document.head.appendChild(link)
  }
  attempt()
}

export function fontSpec(family: string, weight: number, size = 64): string {
  return `${weight} ${size}px "${family}"`
}
