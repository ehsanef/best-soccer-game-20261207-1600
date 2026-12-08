// The match itself: players, ball physics, possession, shooting and passing,
// AI teammates and opponents, goalkeepers, goals, kickoffs and the clock.
// One fixed step (1/60 s) advances everything; the renderer only paints.
import { BALL, FIELD, GOAL, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAM_AWAY, TEAM_HOME } from './config.js';

export const EVENT_GOAL = 1;
export const EVENT_OVER = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;

const FORMATION = [
  { role: 'GK', x: 0.04, y: 0.5 },
  { role: 'DF', x: 0.22, y: 0.28 },
  { role: 'DF', x: 0.22, y: 0.72 },
  { role: 'MF', x: 0.45, y: 0.5 },
  { role: 'FW', x: 0.66, y: 0.5 },
];
const NUMBERS = [1, 2, 3, 8, 9];

function clamp(value, min, max) { return Math.max(min, Math.min(max, value)); }
function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export function createWorld(random) {
  const state = {
    players: [], ball: { x: 0, y: 0, vx: 0, vy: 0 },
    score: { home: 0, away: 0 }, clock: MATCH_SECONDS, phase: 'play',
    phaseTime: 0, scorer: null, controlled: 4, possession: -1,
    sprint: 1, shots: { home: 0, away: 0 }, saves: { home: 0, away: 0 },
    message: '', seed: 0, lastShotAt: { home: -99, away: -99 },
  };

  function homeBase(player) {
    const f = FORMATION[player.slot];
    return { x: PITCH.x + f.x * PITCH.width, y: PITCH.y + f.y * PITCH.height };
  }
  function awayBase(player) {
    const f = FORMATION[player.slot];
    return { x: PITCH.x + (1 - f.x) * PITCH.width, y: PITCH.y + f.y * PITCH.height };
  }
  function baseOf(player) { return player.team === 0 ? homeBase(player) : awayBase(player); }
  function goalCentre(team) {
    // The goal team attacks: home attacks right, away attacks left.
    return team === 0
      ? { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 }
      : { x: PITCH.x, y: PITCH.y + PITCH.height / 2 };
  }
  function ownGoalCentre(team) {
    return team === 0
      ? { x: PITCH.x, y: PITCH.y + PITCH.height / 2 }
      : { x: PITCH.x + PITCH.width, y: PITCH.y + PITCH.height / 2 };
  }

  function makePlayers() {
    state.players = [];
    for (let team = 0; team < 2; team += 1) {
      for (let slot = 0; slot < 5; slot += 1) {
        const player = { team, slot, role: FORMATION[slot].role, number: NUMBERS[slot], x: 0, y: 0, vx: 0, vy: 0, dirX: team === 0 ? 1 : -1, dirY: 0, stamina: 1 };
        const base = baseOf(player); player.x = base.x; player.y = base.y;
        state.players.push(player);
      }
    }
  }

  function resetPositions(kickoffTeam) {
    for (const player of state.players) {
      const base = baseOf(player); player.x = base.x; player.y = base.y; player.vx = 0; player.vy = 0;
    }
    // The kickoff team's striker starts on the ball, so it keeps the kickoff.
    const striker = state.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    if (striker) { striker.x = PITCH.x + PITCH.width / 2 - (kickoffTeam === 0 ? 30 : -30); striker.y = PITCH.y + PITCH.height / 2; }
    state.ball.x = PITCH.x + PITCH.width / 2; state.ball.y = PITCH.y + PITCH.height / 2;
    state.ball.vx = 0; state.ball.vy = 0;
    state.possession = -1; state.phase = 'play'; state.phaseTime = 0;
    state.controlled = kickoffTeam === 0 ? 4 : 9;
  }

  function reset() {
    makePlayers();
    state.score = { home: 0, away: 0 }; state.clock = MATCH_SECONDS;
    state.phase = 'play'; state.phaseTime = 0; state.scorer = null;
    state.shots = { home: 0, away: 0 }; state.saves = { home: 0, away: 0 };
    state.lastShotAt = { home: -99, away: -99 };
    state.message = ''; resetPositions(0);
  }

  function nearestPlayer(team, x, y) {
    let best = null; let bestD = Infinity;
    for (const player of state.players) {
      if (team >= 0 && player.team !== team) continue;
      const d = dist(player.x, player.y, x, y);
      if (d < bestD) { bestD = d; best = player; }
    }
    return best;
  }
  function ballCarrier() {
    if (state.possession < 0) return null;
    return state.players[state.possession] ?? null;
  }
  function moveToward(player, tx, ty, speed, dt) {
    const dx = tx - player.x; const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    if (d < 4) { player.vx *= 0.8; player.vy *= 0.8; return; }
    player.vx += (dx / d) * PLAYER.accel * dt;
    player.vy += (dy / d) * PLAYER.accel * dt;
    const sp = Math.hypot(player.vx, player.vy);
    if (sp > speed) { player.vx = (player.vx / sp) * speed; player.vy = (player.vy / sp) * speed; }
    if (Math.abs(player.vx) > 4 || Math.abs(player.vy) > 4) { player.dirX = player.vx / sp; player.dirY = player.vy / sp; }
  }
  function integrate(player, dt) {
    player.x += player.vx * dt; player.y += player.vy * dt;
    player.vx *= 0.86; player.vy *= 0.86;
    // Outfielders stop short of the goal line, so a goal needs a shot, not a
    // dribble across the line; keepers may work the goalmouth itself.
    const minX = player.role === 'GK' ? PITCH.x - GOAL.depth : PITCH.x + 16;
    const maxX = player.role === 'GK' ? PITCH.x + PITCH.width + GOAL.depth : PITCH.x + PITCH.width - 16;
    player.x = clamp(player.x, minX, maxX);
    player.y = clamp(player.y, PITCH.y - 14, PITCH.y + PITCH.height + 14);
  }

  function shoot(player, events) {
    const goal = goalCentre(player.team);
    // Aim at the far corner, away from the keeper: the spray grows with
    // distance, so close shots are true and long ones can miss the frame.
    const dGoal = Math.hypot(goal.x - player.x, goal.y - player.y);
    const far = player.y >= goal.y ? -1 : 1;
    const aimY = goal.y + far * clamp(Math.abs(player.y - goal.y) * 0.45 + 34, 34, GOAL.height / 2 - 18) + (random.next() - 0.5) * (20 + dGoal * 0.15);
    const dx = goal.x - state.ball.x; const dy = aimY - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    state.ball.vx = (dx / d) * BALL.shootSpeed; state.ball.vy = (dy / d) * BALL.shootSpeed;
    state.possession = -1;
    const elapsed = MATCH_SECONDS - state.clock;
    if (player.team === 0) { state.shots.home += 1; state.lastShotAt.home = elapsed; } else { state.shots.away += 1; state.lastShotAt.away = elapsed; }
    return events | EVENT_KICK;
  }
  function passBall(player, events) {
    let best = null; let bestScore = -Infinity;
    for (const mate of state.players) {
      if (mate.team !== player.team || mate === player) continue;
      const forward = player.team === 0 ? mate.x - player.x : player.x - mate.x;
      const d = dist(mate.x, mate.y, player.x, player.y);
      const score = forward * 1.4 - d * 0.4 + random.next() * 30;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (!best) return events;
    const dx = best.x - state.ball.x; const dy = best.y - state.ball.y;
    const d = Math.hypot(dx, dy) || 1;
    const lead = 0.25;
    state.ball.vx = ((dx / d) * BALL.passSpeed) + best.vx * lead;
    state.ball.vy = ((dy / d) * BALL.passSpeed) + best.vy * lead;
    state.possession = -1;
    return events | EVENT_KICK;
  }

  function goalkeeperAi(player, dt) {
    const goal = ownGoalCentre(player.team);
    const ball = state.ball;
    // Cut off the shot: when the ball is flying at this goal, move to where
    // it will cross the goal line, stepping its real (friction) flight.
    const towardGoal = (player.team === 0 && ball.vx < -80) || (player.team === 1 && ball.vx > 80);
    // Hold the middle of the goal, shading a little toward the ball — not
    // glued to the ball's line, so a far-post shot beats the keeper.
    let ty = clamp(goal.y + (ball.y - goal.y) * 0.3, goal.y - GOAL.height / 2 + 24, goal.y + GOAL.height / 2 - 24);
    if (towardGoal) {
      let bx = ball.x; let by = ball.y; let bvx = ball.vx; let bvy = ball.vy;
      for (let i = 0; i < 90; i += 1) {
        bx += bvx * STEP; by += bvy * STEP; bvx *= BALL.friction; bvy *= BALL.friction;
        if ((player.team === 0 && bx <= goal.x) || (player.team === 1 && bx >= goal.x)) { ty = clamp(by, goal.y - GOAL.height / 2 + 6, goal.y + GOAL.height / 2 - 6); break; }
      }
    }
    const rush = dist(ball.x, ball.y, goal.x, goal.y) < 190;
    const tx = goal.x + (player.team === 0 ? 26 : -26);
    moveToward(player, tx, rush ? ball.y : ty, rush ? PLAYER.speed * 0.8 : PLAYER.speed * 0.55, dt);
  }

  function fieldAi(player, dt, events) {
    const carrier = ballCarrier();
    const ball = state.ball;
    const hasBall = carrier === player;
    if (hasBall) {
      const goal = goalCentre(player.team);
      const dGoal = dist(player.x, player.y, goal.x, goal.y);
      const nearestFoe = nearestPlayer(1 - player.team, player.x, player.y);
      const pressure = nearestFoe ? dist(nearestFoe.x, nearestFoe.y, player.x, player.y) : 999;
      const elapsed = MATCH_SECONDS - state.clock;
      const cooled = elapsed - state.lastShotAt[player.team === 0 ? 'home' : 'away'] > 2.5;
      if (cooled && dGoal < 230 && Math.abs(player.y - goal.y) < 150) return shoot(player, events);
      if (pressure < 55 && random.next() < 0.004) return passBall(player, events);
      // Sprint at goal with the ball, like a player-controlled carrier does.
      moveToward(player, goal.x, goal.y + (player.y - goal.y) * 0.3, PLAYER.sprint * 0.9, dt);
      return events;
    }
    if (carrier && carrier.team === player.team) {
      // Support run: push up into space ahead of the ball.
      const base = baseOf(player);
      const ahead = player.team === 0 ? 90 : -90;
      moveToward(player, base.x + ahead * 0.5 + (ball.x - base.x) * 0.25, base.y + (ball.y - base.y) * 0.35, PLAYER.speed * 0.75, dt);
      return events;
    }
    // Defending or loose ball: the two nearest outfielders press, the rest hold shape.
    const rank = state.players.filter((p) => p.team === player.team && p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, ball.x, ball.y) - dist(b.x, b.y, ball.x, ball.y))
      .indexOf(player);
    if (rank === 0 || rank === 1) {
      moveToward(player, ball.x, ball.y, PLAYER.speed * 0.88, dt);
    } else {
      const base = baseOf(player);
      moveToward(player, base.x + (ball.x - base.x) * 0.3, base.y + (ball.y - base.y) * 0.35, PLAYER.speed * 0.7, dt);
    }
    return events;
  }

  function stepBall(dt) {
    const ball = state.ball;
    ball.x += ball.vx * dt; ball.y += ball.vy * dt;
    ball.vx *= BALL.friction; ball.vy *= BALL.friction;
    const speed = Math.hypot(ball.vx, ball.vy);
    if (speed > BALL.maxSpeed) { ball.vx = (ball.vx / speed) * BALL.maxSpeed; ball.vy = (ball.vy / speed) * BALL.maxSpeed; }
    // Top and bottom touchlines bounce.
    if (ball.y < PITCH.y + BALL.radius) { ball.y = PITCH.y + BALL.radius; ball.vy = Math.abs(ball.vy) * 0.7; }
    if (ball.y > PITCH.y + PITCH.height - BALL.radius) { ball.y = PITCH.y + PITCH.height - BALL.radius; ball.vy = -Math.abs(ball.vy) * 0.7; }
  }

  function checkGoal() {
    const ball = state.ball;
    const midY = PITCH.y + PITCH.height / 2;
    const inMouth = Math.abs(ball.y - midY) < GOAL.height / 2 - BALL.radius;
    if (ball.x < PITCH.x - BALL.radius) {
      if (inMouth) return 1; // away scores (home goal, left)
      ball.x = PITCH.x - BALL.radius; ball.vx = Math.abs(ball.vx) * 0.65;
    }
    if (ball.x > PITCH.x + PITCH.width + BALL.radius) {
      if (inMouth) return 0; // home scores
      ball.x = PITCH.x + PITCH.width + BALL.radius; ball.vx = -Math.abs(ball.vx) * 0.65;
    }
    return -1;
  }

  function tryPossession() {
    if (state.possession >= 0) return;
    const ball = state.ball;
    const speed = Math.hypot(ball.vx, ball.vy);
    // Goalkeeper parry: only a fast ball actually at the goalmouth, flying
    // at the goal, is parried — and it is pushed well clear, not dropped
    // at the shooter's feet for an instant rebound.
    for (const keeper of state.players.filter((p) => p.role === 'GK')) {
      const goal = ownGoalCentre(keeper.team);
      const toward = (keeper.team === 0 && ball.vx < -200) || (keeper.team === 1 && ball.vx > 200);
      const atLine = Math.abs(ball.x - goal.x) < 90;
      if (toward && atLine && speed > 300 && dist(keeper.x, keeper.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 6) {
        ball.vx = (keeper.team === 0 ? 1 : -1) * 520 + (random.next() - 0.5) * 120;
        ball.vy = (random.next() - 0.5) * 760;
        if (keeper.team === 0) state.saves.home += 1; else state.saves.away += 1;
        state.message = 'SAVE!';
        return;
      }
    }
    if (speed > 620) return; // too hot to trap
    const near = nearestPlayer(-1, ball.x, ball.y);
    if (near && dist(near.x, near.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 6) {
      state.possession = state.players.indexOf(near);
      ball.vx = 0; ball.vy = 0;
    }
  }

  function step(dt, input, actions, attract) {
    let events = 0;
    if (state.phase === 'fulltime') return events;
    if (state.phase === 'goal') {
      state.phaseTime += dt;
      stepBall(dt * 0.2);
      if (state.phaseTime > 1.8) resetPositions(state.scorer === 0 ? 1 : 0);
      return events;
    }
    // Attract mode (the title screen) plays the match behind the panel but
    // never runs the clock down: the match starts at 2:00 when you kick off.
    if (!attract) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0; state.phase = 'fulltime'; state.phaseTime = 0;
        return EVENT_OVER;
      }
    }
    // Controlled player: the home outfielder nearest the ball, or the carrier.
    const carrier = ballCarrier();
    if (carrier && carrier.team === 0) state.controlled = state.players.indexOf(carrier);
    else if (!carrier) {
      const near = nearestPlayer(0, state.ball.x, state.ball.y);
      if (near && near.role !== 'GK') state.controlled = state.players.indexOf(near);
    }
    const controlled = state.players[state.controlled];
    // Sprint stamina drains while sprinting, refills otherwise.
    const sprinting = input && input.sprinting && input.sprinting() && (input.direction().x !== 0 || input.direction().y !== 0);
    state.sprint = clamp(state.sprint + (sprinting ? -dt * 0.45 : dt * 0.25), 0, 1);
    const speed = (sprinting && state.sprint > 0.05) ? PLAYER.sprint : PLAYER.speed;

    for (const player of state.players) {
      if (player.role === 'GK') {
        // A keeper who catches the ball distributes it upfield at once.
        if (carrier === player) { events = passBall(player, events); continue; }
        goalkeeperAi(player, dt); continue;
      }
      if (player === controlled && carrier !== player) {
        const dir = input ? input.direction() : { x: 0, y: 0 };
        if (dir.x !== 0 || dir.y !== 0) {
          player.vx += dir.x * PLAYER.accel * dt; player.vy += dir.y * PLAYER.accel * dt;
          const sp = Math.hypot(player.vx, player.vy);
          if (sp > speed) { player.vx = (player.vx / sp) * speed; player.vy = (player.vy / sp) * speed; }
          if (sp > 4) { player.dirX = player.vx / sp; player.dirY = player.vy / sp; }
        }
        continue;
      }
      if (player === controlled && carrier === player) {
        const dir = input ? input.direction() : { x: 0, y: 0 };
        if (dir.x !== 0 || dir.y !== 0) {
          player.vx += dir.x * PLAYER.accel * dt; player.vy += dir.y * PLAYER.accel * dt;
          const sp = Math.hypot(player.vx, player.vy);
          const cap = speed * PLAYER.dribble;
          if (sp > cap) { player.vx = (player.vx / sp) * cap; player.vy = (player.vy / sp) * cap; }
          if (sp > 4) { player.dirX = player.vx / sp; player.dirY = player.vy / sp; }
        }
        continue;
      }
      events = fieldAi(player, dt, events);
    }
    // Controlled player's shoot / pass.
    if (carrier === controlled && actions) {
      if (actions & 4) events = shoot(controlled, events);
      else if (actions & 8) events = passBall(controlled, events);
    }
    // Tackles: a defender close to the carrier knocks the ball loose.
    // The chance is per step, so 0.02 is about one attempt a second in range.
    if (carrier) {
      const foe = nearestPlayer(1 - carrier.team, carrier.x, carrier.y);
      if (foe && dist(foe.x, foe.y, carrier.x, carrier.y) < PLAYER.radius + 4 && random.next() < 0.008) {
        state.ball.vx = (foe.x - carrier.x) * 2.2; state.ball.vy = (foe.y - carrier.y) * 2.2 + (random.next() - 0.5) * 120;
        state.possession = -1;
      }
    }
    for (const player of state.players) integrate(player, dt);
    // Ball follows its carrier; otherwise it rolls free.
    if (ballCarrier()) {
      const c = ballCarrier();
      state.ball.x = c.x + c.dirX * (PLAYER.radius + BALL.radius - 4);
      state.ball.y = c.y + c.dirY * (PLAYER.radius + BALL.radius - 4);
      state.ball.vx = c.vx; state.ball.vy = c.vy;
    } else {
      stepBall(dt);
      tryPossession();
    }
    const scorer = checkGoal();
    if (scorer >= 0) {
      if (scorer === 0) state.score.home += 1; else state.score.away += 1;
      state.scorer = scorer; state.phase = 'goal'; state.phaseTime = 0;
      state.message = scorer === 0 ? 'GOAL! Ember Reds score!' : 'GOAL! Azure Blues score!';
      return events | EVENT_GOAL;
    }
    return events;
  }

  reset();
  return { state, reset, resetPositions, step, shoot, passBall, nearestPlayer, ballCarrier, goalCentre, baseOf };
}
