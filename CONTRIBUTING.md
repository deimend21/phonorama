# Contributing

Thanks for taking a look. This is a small, single-purpose browser tool; the
guidelines are correspondingly short.

## Getting set up

```bash
npm install
npm run dev     # HTTPS dev server on https://127.0.0.1:43127
npm test        # layout + saved-view regression tests
npm run lint
npm run build
```

Node 22.18+ is required — the regression tests import TypeScript directly via
Node's built-in type stripping. The dev server is HTTPS with a self-signed
certificate on purpose — motion sensors and `canvas.captureStream` need a secure
context.

## Before opening a PR

- `npm run build`, `npm test` and `npm run lint` must all pass. Lint currently
  reports warnings but zero errors; please do not add errors.
- Keep layout-critical numbers in config (for example `src/kivoo/storyConfig.ts`),
  not scattered through components.
- Screenshots or exported artwork of a product you do not own should not be
  committed. `artifacts/` and `public/kivoo/` are gitignored for this reason.

## Reporting bugs

Please include:

- Browser and version, plus OS
- Whether it reproduces on a fresh session (clear site data)
- What you expected vs. what happened, ideally with a screenshot
- Console errors, especially WebGL, Draco decoding or `MediaRecorder` failures

## Style

- TypeScript strict; prefer small pure helpers in `src/export`, `src/views` and
  `src/phone` so behaviour stays testable without a browser.
- Follow the existing "one 3D scene, many view snapshots" architecture — new
  per-view state belongs on `ViewSlot`.
- Commit messages: short imperative subject, no Conventional Commits prefixes.

## License

By contributing you agree that your contributions are licensed under the
project's [MIT License](LICENSE).
