/** Approximate iPhone display aspect (15/16/17 Pro class ≈ 19.5:9). */
export const DISPLAY_ASPECT = 9 / 19.5 // width / height

/** Used for contact shadow / ground placement under the normalized phone. */
export const PHONE = {
  height: 1.5,
  width: 1.5 * DISPLAY_ASPECT,
  depth: 0.08,
} as const
