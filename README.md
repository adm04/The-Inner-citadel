# The Inner Citadel

    npm install
    npm run dev            # local preview
    npm run build          # dist/ : upload this folder to any static host
    npm run build:single   # dist-single/index.html : everything in one file

- `src/days.json`: the 366 entries shown on the page. `k` is quote or story, `t` title, `q` text, `w` who, `s` source, `r` reflection.
- `src/assets/bust.glb`: the bust. To use another scan, replace this file (meshopt compressed, about 1 unit tall, facing +z) and adjust `PIVOT` and `POSE` in `src/main.js`.
- `src/main.js`: `TL` holds the scroll timeline, `POSE` the camera framing.
- `src/tree.js`: the tree that explains Stoicism. The text beside it is in `index.html` (`#learn`).
- `src/life.js`: the life of Marcus (`#life` in `index.html`). The two halftone pictures are `src/assets/rider.png` and `bread.png`.
- `src/timeline.js`: the year dial after the closing frame, and the shutter that covers jumps between days.
- `src/colosseum.js`: the Colosseum, built from code. It is used in the loader and near the end of the scroll.
- The loader is the `intro` block in `src/main.js`: timing, flash and reveal. A click or key press skips it, and there is no flash for visitors who ask for reduced motion.
- `src/style.css`: colours are at the top.
- `content/` and `tools/`: how days.json, the bust and the temple collapse were made. The inputs (source texts, scan) are not included.

Fonts: Host Grotesk and Geist Mono, both SIL Open Font License.
Bust: sculpted over a scan from the Three D Scans project.
