# Pocket Fives

A fast, top-down, five-a-side football game in pixel art. Matches last 90 seconds. Play a quick cup, or build a club from the park to the world title.

## Play

Open `index.html` in a browser. There is nothing to install or build. It works with a keyboard, a gamepad or touch.

| Key | Action |
| --- | --- |
| WASD or arrows | Move |
| J or Z | Pass, switch player |
| K or X | Hold to shoot, tap to tackle |
| Shift or L | Sprint |

Let go of a shot in the white band for a screamer, then steer to bend it.

Club progress is saved in your own browser, so each player and each device has a separate save.

## Files

- `sim.js`: match rules and AI, with the tuning constants at the top
- `main.js`: input, camera, drawing and menus
- `club.js`: club mode, seasons, cups and saves
- `art.js`: pixel art and venues
- `sound.js`: sound effects
- `index.html`, `style.css`: page and layout
