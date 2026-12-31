<div align="center">

<a href="https://the-inner-citadel.vercel.app"><img src="src/assets/citadel.svg" width="130" alt="The Inner Citadel emblem: Marcus Aurelius standing in a castle gate"></a>

# The Inner Citadel

**Stoicism, daily.** One short quote or story for every day of the year,<br>told by a marble emperor who crumbles into dust as you scroll.

**[Visit the site →](https://the-inner-citadel.vercel.app)**<br>
366 days · 3D in the browser with three.js · © 2026 ADM

<a href="https://the-inner-citadel.vercel.app"><img src="docs/demo.gif" width="100%" alt="Scrolling through the site: the bust turns, breaks into dust, becomes a temple that collapses, then the Colosseum, then a tree losing its leaves"></a>

<img src="docs/sticker-home.png" width="18%" alt="Sticker: Marcus Aurelius">
<img src="docs/sticker-temple.png" width="18%" alt="Sticker: a Roman temple">
<img src="docs/sticker-colosseum.png" width="18%" alt="Sticker: the Colosseum">
<img src="docs/sticker-tree.png" width="18%" alt="Sticker: the tree of Stoicism">
<img src="docs/sticker-life.png" width="18%" alt="Sticker: Marcus on horseback">

</div>

## 🏛️ The scroll

| | Scene | What happens |
|---|---|---|
| 🗿 | **Today** | The bust turns to profile and today's words appear beside him |
| 🌪️ | **175 to 180 AD** | He breaks into dust, and the dust builds a temple |
| 💥 | **476 AD** | Rome falls, one stone block at a time |
| 🏟️ | **Still standing** | The rubble becomes the Colosseum as it looks now |
| 🌳 | **What is Stoicism?** | A tree explains it: roots, trunk, weather, branches, leaves |
| 🐎 | **Marcus** | His life in eleven short chapters |
| 📅 | **Timeline** | Spin the whole year like a camera dial |

## 📸 A look inside

| | |
|---|---|
| <img src="docs/quote.png" alt="The quote of the day beside the bust in profile"> | <img src="docs/colosseum.png" alt="The Colosseum with the words: Some walls still stand"> |
| <img src="docs/virtues.png" alt="The four virtues labelled on the tree"> | <img src="docs/life.png" alt="The life of Marcus Aurelius"> |
| <img src="docs/timeline.png" alt="The year as a dial"> | <img src="docs/calendar.png" alt="The calendar of all days"> |

<div align="center"><img src="docs/phone.png" width="90%" alt="The site on a phone"></div>

## 📜 What's in the year

**341 quotes and 25 stories.** Marcus Aurelius has 187 of the quotes, Epictetus 105 and Seneca 49. Each entry comes with a short note on what it means. The page follows the visitor's own date and changes at midnight.

> “Depart then satisfied, for he also who releases thee is satisfied.”<br>
> Marcus Aurelius, *Meditations* 12.36, the entry for 31 December

## ⚒️ Run it

```bash
npm install
npm run dev
```

| Command | Result |
|---|---|
| `npm run build` | `dist/`, ready for any static host |
| `npm run build:single` | `dist-single/index.html`, the whole site in one file |

<details>
<summary><b>Where everything lives</b></summary>

- `src/days.json`: the 366 entries. `k` is quote or story, `t` title, `q` text, `w` who, `s` source, `r` reflection.
- `src/main.js`: `TL` holds the scroll timeline, `POSE` the camera framing. The loader is the `intro` block: a click or key press skips it, and there is no flash for visitors who ask for reduced motion.
- `src/day.js`: picks the day and fills in the page.
- `src/timeline.js`: the year dial, and the shutter that covers jumps between days.
- `src/tree.js`: the tree that explains Stoicism. Its text is in `index.html` (`#learn`).
- `src/life.js`: the life of Marcus (`#life` in `index.html`), with `rider.png` and `bread.png`.
- `src/temple.js`, `src/colosseum.js`: the buildings, made from code.
- `src/style.css`: colours are at the top.
- `src/assets/bust.glb`: the bust. To use another scan, replace this file (meshopt compressed, about 1 unit tall, facing +z) and adjust `PIVOT` and `POSE` in `src/main.js`.
- `content/`, `tools/`: how the entries, the bust and the temple collapse were made. The inputs (source texts, scan) are not included.

</details>

## ©️ Copyright

**Copyright © 2026 ADM. All rights reserved.** Design and development by ADM.

You're welcome to visit and share the site. Please ask before copying or reusing the code, design, emblem or original writing. The full notice, including the parts that belong to others, is in [LICENSE](LICENSE).
