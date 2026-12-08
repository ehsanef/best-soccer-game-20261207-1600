// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and full time.
//
// ?seed=N fixes the match. ?shot=start|play|goal|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_GOAL, EVENT_KICK, EVENT_OVER } from './world.js';
import { ACTION_CONFIRM, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
// Exposed for playtesting only: the live match state, read by the test driver.
window.__world = world;
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage off */ }
}

function runShot(name) {
  const scene = stageShot(name, world);
  if (world.state.phase === 'goal') {
    renderer.spawnGoalBurst(world.state.ball.x, world.state.ball.y, '#e8483f');
  }
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let muted = false;
  let pendingActions = 0;

  function announce(message) { status.textContent = message; }
  function startGame() {
    audio.unlock(); audio.click();
    world.reset(); accumulator = 0; screen = SCREEN_PLAY;
    audio.whistle(false);
    announce('Playing. Ember Reds versus Azure Blues. Two minutes.');
  }
  function endGame() {
    screen = SCREEN_OVER;
    audio.whistle(true);
    const margin = world.state.score.home - world.state.score.away;
    if (margin > 0 && margin > best) { best = margin; saveBest(best); }
    announce(`Full time. Ember Reds ${world.state.score.home}, Azure Blues ${world.state.score.away}.`);
  }
  function handleActions() {
    const actions = input.takeActions();
    // Shoot / pass are kept for the next world step; the rest are screen actions.
    pendingActions |= actions & (ACTION_SHOOT | ACTION_PASS);
    if (actions & ACTION_RESTART && screen !== SCREEN_TITLE) { startGame(); return; }
    // Space starts the game on the title / full-time screens (it shoots in play).
    if (actions & (ACTION_CONFIRM | ACTION_SHOOT) && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) { startGame(); return; }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); return; }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) { screen = SCREEN_PLAY; announce('Playing.'); }
  }
  function step() {
    if (screen === SCREEN_TITLE) { world.step(STEP, null, 0, true); return; }
    const click = input.takeClick();
    let actions = pendingActions; pendingActions = 0;
    if (click && world.state.possession >= 0 && world.state.players[world.state.possession].team === 0) {
      // A click on the pitch shoots at the goal when it is near it, else passes that way.
      const goalX = 1220; const goalY = 360;
      actions |= Math.hypot(click.x - goalX, click.y - goalY) < 240 ? 4 : 8;
    }
    const events = world.step(STEP, input, actions);
    if (events & EVENT_GOAL) {
      audio.goal();
      renderer.spawnGoalBurst(world.state.ball.x, world.state.ball.y, world.state.scorer === 0 ? '#e8483f' : '#2f7fe0');
      announce(world.state.message);
    }
    if (events & EVENT_KICK) audio.kick();
    if (events & EVENT_OVER) endGame();
  }
  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(); accumulator -= STEP;
      }
    } else accumulator = 0;
    renderer.draw(world.state, screen, best);
  }
  window.addEventListener('keydown', (event) => {
    if (event.key === 'm' || event.key === 'M') { muted = audio.toggleMute(); announce(muted ? 'Sound off.' : 'Sound on.'); }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) { screen = SCREEN_PAUSED; announce('Paused.'); }
  });
  announce('Sunset Strikers. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
