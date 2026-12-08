// Everything on screen: the striped sunset pitch, goals and nets, the two
// teams with shirt numbers, the ball and its shadow, the scoreboard and
// clock, and the title / paused / goal / full-time screens. Canvas 2D only,
// no images: every mark is drawn, so the screenshots are the game's own art.
import { FIELD, GOAL, PALETTE, PITCH, TEAM_AWAY, TEAM_HOME } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function fmtClock(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const particles = [];
  function spawnGoalBurst(x, y, colour) {
    for (let i = 0; i < 90; i += 1) {
      const angle = Math.random() * Math.PI * 2; const speed = 80 + Math.random() * 260;
      particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 60, life: 0.9 + Math.random() * 0.7, colour: Math.random() < 0.5 ? colour : '#ffd166' });
    }
  }
  function drawPitch() {
    ctx.fillStyle = PALETTE.backdrop; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Sunset glow above the pitch.
    const glow = ctx.createLinearGradient(0, 0, 0, PITCH.y);
    glow.addColorStop(0, '#2b1a3a'); glow.addColorStop(1, '#101820');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, FIELD.width, PITCH.y);
    ctx.fillStyle = '#ff9a3d'; ctx.beginPath(); ctx.arc(FIELD.width / 2, 58, 26, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,154,61,0.25)'; ctx.beginPath(); ctx.arc(FIELD.width / 2, 58, 44, 0, Math.PI * 2); ctx.fill();
    // Mowing stripes.
    for (let i = 0; i < 10; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.x + (i * PITCH.width) / 10, PITCH.y, PITCH.width / 10, PITCH.height);
    }
    ctx.strokeStyle = PALETTE.line; ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    ctx.beginPath(); ctx.moveTo(PITCH.x + PITCH.width / 2, PITCH.y); ctx.lineTo(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height); ctx.stroke();
    ctx.beginPath(); ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 78, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = PALETTE.line; ctx.beginPath(); ctx.arc(PITCH.x + PITCH.width / 2, PITCH.y + PITCH.height / 2, 5, 0, Math.PI * 2); ctx.fill();
    // Penalty boxes and six-yard boxes.
    for (const side of [0, 1]) {
      const x = side === 0 ? PITCH.x : PITCH.x + PITCH.width;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x, x + dir * 150), PITCH.y + 115, 150, PITCH.height - 230);
      ctx.strokeRect(Math.min(x, x + dir * 62), PITCH.y + 195, 62, PITCH.height - 390);
      ctx.beginPath(); ctx.arc(x + dir * 108, PITCH.y + PITCH.height / 2, 4, 0, Math.PI * 2); ctx.fill();
    }
    // Goals with nets, left (home) and right (away).
    for (const side of [0, 1]) {
      const midY = PITCH.y + PITCH.height / 2;
      const gx = side === 0 ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(gx, midY - GOAL.height / 2, GOAL.depth, GOAL.height);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.strokeRect(gx, midY - GOAL.height / 2, GOAL.depth, GOAL.height);
      ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = 1;
      for (let i = 1; i < 5; i += 1) {
        ctx.beginPath(); ctx.moveTo(gx, midY - GOAL.height / 2 + (i * GOAL.height) / 5); ctx.lineTo(gx + GOAL.depth, midY - GOAL.height / 2 + (i * GOAL.height) / 5); ctx.stroke();
      }
    }
    // Corner arcs.
    ctx.lineWidth = 3; ctx.strokeStyle = PALETTE.line;
    for (const [cx, cy, a0] of [[PITCH.x, PITCH.y, 0], [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2], [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2], [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI]]) {
      ctx.beginPath(); ctx.arc(cx, cy, 18, a0, a0 + Math.PI / 2); ctx.stroke();
    }
  }
  function drawPlayer(player, controlled, isCarrier) {
    const team = player.team === 0 ? TEAM_HOME : TEAM_AWAY;
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath(); ctx.ellipse(player.x + 3, player.y + 12, 15, 6, 0, 0, Math.PI * 2); ctx.fill();
    if (player === controlled) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(player.x, player.y, 23, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.moveTo(player.x, player.y - 34); ctx.lineTo(player.x - 7, player.y - 44); ctx.lineTo(player.x + 7, player.y - 44); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = player.role === 'GK' ? team.keeper : team.kit;
    ctx.strokeStyle = '#101820'; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(player.x, player.y, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#101820'; ctx.font = 'bold 13px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(player.number), player.x, player.y + 0.5);
    if (isCarrier) {
      ctx.strokeStyle = 'rgba(255,209,102,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(player.x, player.y, 19, 0, Math.PI * 2); ctx.stroke();
    }
  }
  function drawScoreboard(state) {
    const w = 560; const x = (FIELD.width - w) / 2; const y = 10;
    ctx.fillStyle = 'rgba(10,16,22,0.88)'; roundRect(ctx, x, y, w, 62, 12); ctx.fill();
    ctx.fillStyle = TEAM_HOME.colour; roundRect(ctx, x + 10, y + 10, 34, 42, 8); ctx.fill();
    ctx.fillStyle = TEAM_AWAY.colour; roundRect(ctx, x + w - 44, y + 10, 34, 42, 8); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 15px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(TEAM_HOME.short, x + 27, y + 31); ctx.fillText(TEAM_AWAY.short, x + w - 27, y + 31);
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText(`${state.score.home}  –  ${state.score.away}`, FIELD.width / 2, y + 30);
    ctx.font = 'bold 17px system-ui, sans-serif'; ctx.fillStyle = PALETTE.gold;
    ctx.fillText(fmtClock(state.clock), FIELD.width / 2, y + 52);
    ctx.font = '13px system-ui, sans-serif'; ctx.fillStyle = PALETTE.muted; ctx.textAlign = 'left';
    ctx.fillText(`${TEAM_HOME.name}  vs  ${TEAM_AWAY.name}`, 16, y + 30);
    ctx.textAlign = 'right';
    ctx.fillText(state.phase === 'fulltime' ? 'FULL TIME' : '2:00 match · first whistle to last', FIELD.width - 16, y + 30);
    // Sprint meter.
    ctx.textAlign = 'left'; ctx.fillStyle = PALETTE.muted;
    ctx.fillText('SPRINT', 16, FIELD.height - 46);
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, 16, FIELD.height - 38, 150, 10, 5); ctx.fill();
    ctx.fillStyle = state.sprint > 0.25 ? '#7ee081' : '#e8483f';
    roundRect(ctx, 16, FIELD.height - 38, 150 * state.sprint, 10, 5); ctx.fill();
  }
  function drawFooter(state) {
    ctx.fillStyle = 'rgba(10,16,22,0.8)'; roundRect(ctx, 300, FIELD.height - 34, 680, 26, 8); ctx.fill();
    ctx.fillStyle = PALETTE.text; ctx.font = '14px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('WASD / arrows move · Space shoot · X pass · Shift sprint · P pause · R restart · M mute', FIELD.width / 2, FIELD.height - 21);
  }
  function drawParticles(dt) {
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i]; p.life -= dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 260 * dt;
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life * 1.4); ctx.fillStyle = p.colour;
      ctx.fillRect(p.x - 3, p.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
  }
  function panel(title, lines, footer) {
    ctx.fillStyle = 'rgba(8,14,20,0.45)'; ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 640; const h = 330; const x = (FIELD.width - w) / 2; const y = (FIELD.height - h) / 2;
    ctx.fillStyle = '#16222d'; roundRect(ctx, x, y, w, h, 16); ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,0.5)'; ctx.lineWidth = 2; roundRect(ctx, x, y, w, h, 16); ctx.stroke();
    ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 44px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(title, FIELD.width / 2, y + 62);
    ctx.fillStyle = PALETTE.text; ctx.font = '19px system-ui, sans-serif';
    lines.forEach((line, i) => ctx.fillText(line, FIELD.width / 2, y + 128 + i * 34));
    ctx.fillStyle = PALETTE.muted; ctx.font = '16px system-ui, sans-serif';
    ctx.fillText(footer, FIELD.width / 2, y + h - 36);
  }
  function draw(state, screen, best) {
    canvas.width = FIELD.width; canvas.height = FIELD.height;
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawPitch();
    const carrier = state.possession >= 0 ? state.players[state.possession] : null;
    const controlled = state.players[state.controlled];
    for (const player of state.players) drawPlayer(player, controlled, player === carrier);
    // Ball with shadow.
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath(); ctx.ellipse(state.ball.x + 3, state.ball.y + 6, 10, 4, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff'; ctx.strokeStyle = '#101820'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(state.ball.x, state.ball.y, 9, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#101820'; ctx.beginPath(); ctx.arc(state.ball.x - 2, state.ball.y - 1, 3, 0, Math.PI * 2); ctx.fill();
    drawParticles(1 / 60);
    drawScoreboard(state);
    if (state.phase === 'goal') {
      ctx.fillStyle = 'rgba(8,14,20,0.45)'; ctx.fillRect(0, FIELD.height / 2 - 52, FIELD.width, 104);
      ctx.fillStyle = PALETTE.gold; ctx.font = 'bold 58px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('GOAL!', FIELD.width / 2, FIELD.height / 2 - 12);
      ctx.fillStyle = '#fff'; ctx.font = '22px system-ui, sans-serif';
      ctx.fillText(state.message, FIELD.width / 2, FIELD.height / 2 + 30);
    }
    drawFooter(state);
    if (screen === SCREEN_TITLE) {
      panel('SUNSET STRIKERS', [
        '5-a-side football under the evening sun.',
        'Ember Reds vs Azure Blues — two minutes, most goals wins.',
        'You are the white-ringed Red. Chase the ball, pass, shoot.',
      ], 'Press Space or click to kick off  ·  Best result saved on this browser');
    } else if (screen === SCREEN_PAUSED) {
      panel('PAUSED', ['Take a breath. The clock is stopped.', `Score ${state.score.home} – ${state.score.away} · ${fmtClock(state.clock)} left`], 'P or Space to resume  ·  R to restart the match');
    } else if (screen === SCREEN_OVER) {
      const winner = state.score.home > state.score.away ? TEAM_HOME.name : state.score.away > state.score.home ? TEAM_AWAY.name : null;
      panel(winner ? `${winner.toUpperCase()} WIN!` : 'A DRAW!', [
        `Final score  ${TEAM_HOME.short} ${state.score.home} – ${state.score.away} ${TEAM_AWAY.short}`,
        `Shots  ${state.shots.home} – ${state.shots.away}   ·   Saves  ${state.saves.home} – ${state.saves.away}`,
        best > 0 ? `Best winning margin on this browser: ${best}` : 'Play again to set a best result.',
      ], 'Press Space or click to play again');
    }
  }
  return { draw, spawnGoalBurst };
}
