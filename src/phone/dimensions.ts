/** Approximate iPhone 16/17 Pro proportions in meters-ish scene units. */
export const PHONE = {
  width: 0.715,
  height: 1.496,
  depth: 0.078,
  cornerRadius: 0.092,
  screenInset: 0.014,
  screenRadius: 0.078,
  bezel: 0.011,
  /** Active display area relative to outer shell */
  get screenWidth() {
    return this.width - this.screenInset * 2
  },
  get screenHeight() {
    return this.height - this.screenInset * 2
  },
  get screenAspect() {
    return this.screenHeight / this.screenWidth
  },
} as const

export type PhoneFinish = 'white' | 'black' | 'natural'

export const FINISHES: Record<
  PhoneFinish,
  {
    label: string
    frame: string
    back: string
    backRoughness: number
    button: string
  }
> = {
  white: {
    label: 'White',
    frame: '#D8DCE2',
    back: '#F2F3F5',
    backRoughness: 0.55,
    button: '#C8CCD4',
  },
  black: {
    label: 'Black',
    frame: '#2A2C30',
    back: '#1A1B1E',
    backRoughness: 0.5,
    button: '#3A3C40',
  },
  natural: {
    label: 'Natural',
    frame: '#A89F91',
    back: '#C4B8A8',
    backRoughness: 0.48,
    button: '#968C7E',
  },
}
