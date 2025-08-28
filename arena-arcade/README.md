# Arena Arcade

A tiny, fast-paced 2D arena shooter built with HTML5 Canvas and JavaScript.

## Controls
- WASD / Arrow keys: Move
- Mouse: Aim
- Mouse click (or tap): Shoot
- P: Pause

## Power-ups
- Rapid: Increase fire rate
- Shield: Absorb one hit (up to 3)
- Spread: Shoot triple shot

## Run locally
Using Python 3 built-in server:

```bash
cd /workspace/arena-arcade
python3 -m http.server 5173
```

Then open `http://localhost:5173` in your browser.

## Notes
- Score is saved to localStorage.
- The game scales to window size and supports HiDPI displays.