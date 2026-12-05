# Phonorama agent guide

## Kivoo App Store screenshots

The machine-readable source of truth is `src/kivoo/storyConfig.ts`.
Do not tune Kivoo layout by scattering magic numbers in `src/App.tsx`.

Each slide records:
- 1242×2688 target canvas / App Store preset
- background token
- source screenshot path
- brand line typography and normalized position
- title typography and normalized position
- phone 3D pose (rotation, distance, pan)
- phone composition offset used only for marketing composition
- safe-area and minimum title→phone gap requirements

Typography is defined by `fontId`, `weight`, `sizeRatio`, `lineHeight`, `letterSpacing`, `color`, `x`, `y`. Fonts themselves are declared in `src/text/fonts.ts`.

For visual changes, edit the config first, then run the automated Kivoo layout report. The report must show no title/phone overlap and no safe-area violations before treating a screenshot as ready. Do not rely on a human screenshot paste when numeric layout evidence is available.

Keep the clean Kivoo export free of CropFrame/editor UI and keep the background flat unless the config explicitly requests otherwise.
