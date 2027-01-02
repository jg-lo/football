// How the game itself feels, from a rough park pitch (0) to the World league (1). The quick cup sits in the middle, at .5.
let LIFT = .5;
const mixF = (a, m, b) => LIFT < .5 ? a + (m - a) * LIFT * 2 : m + (b - m) * (LIFT * 2 - 1);
let F = {};
function setLift(v) {
  LIFT = v;
  F = {
    touch: mixF(3.8, 2.4, .8),   // how far each dribble touch rolls
    far: mixF(1, 0, -.8),        // where the ball sits
    follow: mixF(16, 22, 36),    // how tightly it follows your feet
    time: mixF(1.15, .9, .84),    // how long a pass takes to arrive
    cap: mixF(370, 465, 540),    // fastest pass
    shot: mixF(.86, 1, 1.1),
    accel: mixF(14, 18, 22),     // how sharply players turn
    run: 1,       // your team only
    rough: mixF(1, 0, 0),        // bobbles
    flair: mixF(0, .5, 1),       // sparks, rings, confetti
  };
  document.body.dataset.lift = v < .25 ? 'park' : v > .75 ? 'world' : '';
  if (typeof liftSound === 'function') liftSound();
}
setLift(.5);
