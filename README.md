# 🟡 Pac-Man

A faithful recreation of the classic Pac-Man arcade game built with HTML5 Canvas and vanilla JavaScript.

## Play

👉 [Play on GitHub Pages](https://mjwoolley.github.io/pacman/)

## Development

```bash
npm install
npm run dev
```

Open http://localhost:3000/pacman/

## Controls

- **Any key** — Start (browsers only allow sound after a key press)
- **Arrow keys** — Move Pac-Man

## Accuracy

- Speeds, scatter/chase timing, frightened time and fruit follow the arcade's per-level tables (`src/levels.js`)
- Sounds are synthesized by a small model of the arcade's 3-voice sound chip (`src/systems/wsg.js`)
- Sprites are hand-drawn 16x16 pixel art (`src/sprites.js`)

## Tech

- HTML5 Canvas
- Vanilla JavaScript (ES modules)
- Vite (dev server + build)

## License

MIT
