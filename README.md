# Pocket Football

A fast, top-down, four-a-side football game in pixel art. Matches last 90 seconds. Play a quick cup, build a club from the park to the world title, or take on a friend on the same screen.

## Play

Open `index.html` in a browser. There is nothing to install or build. It works with a keyboard, a gamepad or touch.

| Key | Action |
| --- | --- |
| WASD or arrows | Move |
| J or Z | Tap to pass, hold to pass into space. When defending, switch to the player on the side you hold |
| K or X | Hold to shoot, tap to tackle |

For **2 players** on one computer, pick it on the menu. The first gamepad you plug in belongs to player 2, a second one to player 1.

| | Player 1 | Player 2 |
| --- | --- | --- |
| Move | WASD | Arrows |
| Pass or switch | F | K |
| Shoot or tackle | G | L |

While you charge a shot, the target in the goal shows where it is going: move up or down to aim. Let go in the white band for a screamer, then steer to bend it. Press shoot just as a pass arrives to hit it first time. The band shrinks from far out, and grows with every pass in the move.

Menus work with the arrow keys and Enter, or a gamepad.

The club saves by itself in your browser after every match and purchase, with a backup copy. To move it to another device, open **Your save** on the menu and copy the save code.

## Files

- `sim.js`: match rules and AI, with the tuning constants at the top
- `feel.js`: how touch, passes, shots and effects grow from the park to the World league
- `main.js`: input, camera, drawing and menus
- `club.js`: club mode, seasons and cups
- `save.js`: saving, backups and save codes
- `art.js`: pixel art and venues
- `sound.js`: sound effects, all synthesised, and the menu music
- `music/`: the menu tune, "Cumbish" by Kevin MacLeod, public domain, from FreePD
- `index.html`, `style.css`: page and layout
