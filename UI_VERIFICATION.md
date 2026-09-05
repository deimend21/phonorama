# Content-first UI verification — 2026-08-31

## Scope

Implementation follows the user-approved proposal and the principles in
`/Users/lin/Documents/code/PhotoTidy/DESIGN.md`: one primary content object,
lightweight contextual tools, fewer containers, and separate editor/artwork backgrounds.
No edits were made to PhotoTidy. The gyroscope axis fix was committed first as `cf50184`.

## Automated checks

- TypeScript and production Vite build pass.
- `node --test tests/composition.test.mjs`: 15 passing checks across three presets and five viewport sizes, including extreme drag offsets and reachable outside-frame handle.
- Lint exits successfully, with React/Three.js mutation/ref and existing state-effect warnings; not a warning-free codebase.
- Production build still warns about the large Three.js application chunk.

## Browser observations

The earlier implementation pass was inspected in the Codex in-app browser at
1280×720 and 390×844. Observed: loaded model, no layout overlap, working export
dialog, PNG/video mode selection, actual 16:9 preview, view-dialog entry, and
background/control discoverability. The initial composition clipped the phone;
the default camera distance was subsequently updated to 3.8 (the inspected manual
zoom-out established the needed framing).

Browser console showed Three.js deprecation warnings, with no observed application
error at that stage. This is not a final-version visual signoff.

## Explicit remaining limits

After the user's continuation, the browser session and local preview connection
had to be recovered. Reloading its failed-navigation tab was denied by Browser Use
security policy. No alternate browser or security bypass was attempted. The local
loopback-only static server was restarted with approved permissions.

- Final visual regression after camera/loading/error/handle-boundary changes remains unverified.
- Actual PNG file dimensions/opacity and video output/codec have not been reverified in the browser.
- Saved-view create/restore, input, Escape/focus, upload/replace and final error-state flows require final interaction acceptance.
- Physical-phone permissions, LAN pairing and real gyro motion are not verified by a localhost static preview.
- 390px browser layout is not physical-device acceptance; large text and landscape require follow-up.

Local static UI preview: http://127.0.0.1:43128 (serves the latest `dist`).
Original HTTPS dev setup and networking configuration are unchanged.

## Saved crop follow-up — 2026-09-01

New saved views include the crop offset and output-size preset. Both are restored
with the phone pose; manual size selection still recenters the frame. The former
preset-change effect was replaced with a user-action handler so it cannot erase a
restored offset. Legacy records without crop data leave the current frame alone.

`node --test tests/*.test.mjs` passes 21 tests (15 composition + 6 saved-view tests),
covering snapshot isolation, persistence round trip, legacy records, malformed
optional data, and bounds on smaller viewports. Production build passes; lint
still reports the existing React/Three.js warnings. This follow-up was verified
with code/tests, not a new browser or physical-device acceptance run.
