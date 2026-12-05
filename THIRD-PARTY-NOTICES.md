# Third-party notices

The MIT license in [LICENSE](LICENSE) covers the source code of Phonorama.
The assets and services below keep their own terms.

## 3D model

`public/models/iphone.glb` — vendored from
[hs094/iPhone-Website-Clone](https://github.com/hs094/iPhone-Website-Clone)
(`public/models/scene.glb`), originally:

- **Title:** Apple iPhone 15 Pro Max Black
- **Author:** [polyman](https://sketchfab.com/Polyman_3D) on Sketchfab
- **License:** [CC-BY-4.0](http://creativecommons.org/licenses/by/4.0/)
- **Source:** <https://sketchfab.com/3d-models/apple-iphone-15-pro-max-black-df17520841214c1792fb8a44c6783ee7>

CC-BY-4.0 requires attribution: keep the credit above (and in the README) in any
redistribution, and indicate if you modified the mesh.

Apple and iPhone are trademarks of Apple Inc. This project is not affiliated
with, endorsed by, or sponsored by Apple. The model is a third-party fan-made
asset provided for mockup rendering.

## Fonts

Web fonts are requested at runtime from Google Fonts (`fonts.googleapis.com`,
falling back to `fonts.googleapis.cn`). Each family stays under its own Open Font
License or Apache License; see the family page on Google Fonts for the exact terms.
Nothing is redistributed in this repository.

## Sample screenshot

`public/sample-screen.png` is a synthetic dashboard UI created for this project
and is covered by the same MIT license as the code.

## PeerJS broker

The optional phone-remote feature uses the public PeerJS signaling broker. Its
availability and terms are outside this project's control.

## Excluded assets

App Store marketing screenshots used for local demos (`public/kivoo/`) and
generated export artifacts (`artifacts/`) are intentionally not part of this
repository. Any screenshot you import remains yours; the app processes it
locally in the browser and never uploads it.
