// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered
// by a simple autopilot for the home side (chase the ball, dribble at goal,
// shoot in range), so every frame is what a real match looks like and the
// same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_GOAL, EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const SAMPLE = STEP;
/** Fake input for the autopilot: move toward the ball, or at goal with it. */
function autopilotInput(world) {
  const s = world.state;
  const controlled = s.players[s.controlled];
  const carrier = s.possession >= 0 ? s.players[s.possession] : null;
  const target = carrier === controlled
    ? world.goalCentre(0)
    : { x: s.ball.x, y: s.ball.y };
  const dx = target.x - controlled.x; const dy = target.y - controlled.y;
  const d = Math.hypot(dx, dy) || 1;
  return {
    direction: () => (d < 12 ? { x: 0, y: 0 } : { x: dx / d, y: dy / d }),
    sprinting: () => d > 200,
  };
}
function autopilotActions(world) {
  const s = world.state;
  const carrier = s.possession >= 0 ? s.players[s.possession] : null;
  if (carrier !== s.players[s.controlled]) return 0;
  const goal = world.goalCentre(0);
  const d = Math.hypot(goal.x - carrier.x, goal.y - carrier.y);
  const elapsed = 120 - s.clock;
  const cooled = elapsed - s.lastShotAt.home > 2.5;
  if (cooled && d < 190) return 4; // shoot
  return 0;
}
function simulate(world, seconds, stopOnGoal, attract) {
  const steps = Math.floor(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const events = world.step(SAMPLE, autopilotInput(world), autopilotActions(world), attract);
    if (stopOnGoal && (events & EVENT_GOAL)) return true;
    if (events & EVENT_OVER) return true;
  }
  return false;
}
/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    simulate(world, 34, false);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    simulate(world, 55, true);
    // If no goal fell in 55 s, keep playing until one does (cap 115 s).
    if (world.state.phase !== 'goal') simulate(world, 60, true);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    // Goal celebrations freeze the clock, so play until full time, not 120 s flat.
    for (let i = 0; i < 220 && world.state.phase !== 'fulltime'; i += 1) simulate(world, 1, false);
    return { screen: SCREEN_OVER, best: Math.max(0, world.state.score.home - world.state.score.away) };
  }
  simulate(world, 4, false, true);
  return { screen: SCREEN_TITLE, best: 0 };
}
