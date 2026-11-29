// Everything drawn on top of the stage: the fighters, the HUD and the
// round banners. Fighters are vector-drawn from their pose: each state
// (idle, walk, jump, crouch, block, punch, kick, hit, KO, win) picks limb
// angles, so the two read differently at a glance — Ember is broad with a
// flame plume, Frost is lean with an ice shard on her back.
import { FLOOR_Y, FIGHTER, VIEW } from './config.js';
import { STATE } from './fighter.js';

/** A thick line between two points: the limb primitive. */
function limb(ctx, x1, y1, x2, y2, width, colour) {
  ctx.strokeStyle = colour;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

/** Pose angles for a fighter's limbs, by state and animation time. */
function pose(fighter) {
  const t = fighter.animT;
  const bob = Math.sin(t * 3.2) * 3;
  const walk = Math.sin(t * 11);
  const p = {
    bob,
    hipY: -92, shoulderY: -138, headY: -158,
    armFront: { a: 0.5, b: 0.4 }, armBack: { a: -0.4, b: -0.5 },
    legFront: { a: 0.15, b: -0.1 }, legBack: { a: -0.15, b: 0.1 },
    lean: 0,
  };
  switch (fighter.state) {
    case STATE.WALK:
      p.legFront = { a: walk * 0.55, b: -walk * 0.4 };
      p.legBack = { a: -walk * 0.55, b: walk * 0.4 };
      p.armFront = { a: -walk * 0.4, b: 0.3 };
      p.armBack = { a: walk * 0.4, b: 0.3 };
      p.lean = 0.08;
      break;
    case STATE.JUMP:
      p.legFront = { a: 0.7, b: -1.1 };
      p.legBack = { a: -0.4, b: -0.9 };
      p.armFront = { a: -1.2, b: -0.4 };
      p.armBack = { a: -1.6, b: -0.3 };
      break;
    case STATE.CROUCH:
    case STATE.BLOCK:
      p.hipY = -62; p.shoulderY = -104; p.headY = -122;
      p.legFront = { a: 0.9, b: -1.2 };
      p.legBack = { a: -0.7, b: -1.1 };
      if (fighter.state === STATE.BLOCK) {
        p.armFront = { a: 1.5, b: 0.2 };
        p.armBack = { a: 1.2, b: 0.6 };
      } else {
        p.armFront = { a: 0.9, b: 0.5 };
        p.armBack = { a: 0.6, b: 0.7 };
      }
      break;
    case STATE.ATTACK: {
      const phase = fighter.movePhase();
      const m = fighter.move;
      const extend = phase === 'active' ? 1 : phase === 'startup' ? 0.3 : 0.5;
      if (m === null) break;
      if (m.name === 'Ember Jab' || m.name === 'Fireball') {
        p.armFront = { a: 1.55 * extend, b: 0.05 };
        p.armBack = { a: -0.6, b: -0.4 };
        p.lean = 0.18 * extend;
      } else if (m.name === 'Heavy Kick') {
        p.legFront = { a: 1.5 * extend, b: 0.05 };
        p.legBack = { a: -0.5, b: 0.3 };
        p.armFront = { a: -0.8, b: -0.3 };
        p.armBack = { a: -1.4, b: -0.2 };
        p.lean = -0.12 * extend;
      } else { // Low Sweep
        p.hipY = -66; p.shoulderY = -108; p.headY = -126;
        p.legFront = { a: 1.35 * extend, b: 0.05 };
        p.legBack = { a: -0.8, b: -0.9 };
      }
      break;
    }
    case STATE.HITSTUN:
      p.lean = -0.28;
      p.armFront = { a: -1.1, b: -0.5 };
      p.armBack = { a: -1.3, b: -0.4 };
      p.headY -= 4;
      break;
    case STATE.BLOCKSTUN:
      p.lean = -0.12;
      p.armFront = { a: 1.4, b: 0.2 };
      break;
    case STATE.KO:
      p.hipY = -30; p.shoulderY = -38; p.headY = -44;
      p.legFront = { a: 1.5, b: 0.1 };
      p.legBack = { a: 1.3, b: -0.2 };
      p.armFront = { a: 1.2, b: 0.2 };
      p.armBack = { a: 0.9, b: 0.4 };
      break;
    case STATE.WIN:
      p.armFront = { a: -2.6, b: -0.2 };
      p.armBack = { a: -2.2, b: -0.4 };
      p.bob = Math.abs(Math.sin(t * 5)) * -8;
      break;
    default:
      p.armFront = { a: 0.5, b: 0.5 };
      p.armBack = { a: -0.3, b: -0.6 };
  }
  return p;
}

/** Draw one fighter at its position, facing its direction. */
export function drawFighter(ctx, fighter) {
  const pal = fighter.palette;
  const p = pose(fighter);
  const dir = fighter.facing;
  const ko = fighter.state === STATE.KO;
  ctx.save();
  ctx.translate(fighter.x, fighter.y + (ko ? 40 : 0) + p.bob * (ko ? 0 : 0.4));
  ctx.scale(dir, 1);
  if (ko) ctx.rotate(0.06 * dir);

  // Shadow.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.3)';
  ctx.beginPath();
  ctx.ellipse(0, FLOOR_Y - fighter.y + (ko ? -40 : 0), 44, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  const hip = { x: 0, y: p.hipY };
  const shoulder = { x: p.lean * 40, y: p.shoulderY };
  const head = { x: p.lean * 46, y: p.headY };

  // Back leg, back arm (darker).
  const legLen = 52;
  const backKnee = { x: hip.x + Math.sin(p.legBack.a) * legLen * 0.6, y: hip.y + Math.cos(p.legBack.a) * legLen * 0.6 };
  const backFoot = { x: backKnee.x + Math.sin(p.legBack.a + p.legBack.b) * legLen * 0.55, y: backKnee.y + Math.cos(p.legBack.a + p.legBack.b) * legLen * 0.55 };
  limb(ctx, hip.x, hip.y, backKnee.x, backKnee.y, 13, pal.dark);
  limb(ctx, backKnee.x, backKnee.y, backFoot.x, backFoot.y, 11, pal.dark);
  const armLen = 40;
  const backElbow = { x: shoulder.x + Math.sin(p.armBack.a) * armLen * 0.6, y: shoulder.y + Math.cos(p.armBack.a) * armLen * 0.6 };
  const backHand = { x: backElbow.x + Math.sin(p.armBack.a + p.armBack.b) * armLen * 0.55, y: backElbow.y + Math.cos(p.armBack.a + p.armBack.b) * armLen * 0.55 };
  limb(ctx, shoulder.x, shoulder.y, backElbow.x, backElbow.y, 11, pal.dark);
  limb(ctx, backElbow.x, backElbow.y, backHand.x, backHand.y, 9, pal.dark);

  // Torso: a broad chest plate for Ember, a lean sash for Frost.
  ctx.fillStyle = pal.main;
  ctx.beginPath();
  ctx.moveTo(hip.x - 20, hip.y + 6);
  ctx.quadraticCurveTo(hip.x - 26, (hip.y + shoulder.y) / 2, shoulder.x - 22, shoulder.y);
  ctx.lineTo(shoulder.x + 22, shoulder.y);
  ctx.quadraticCurveTo(hip.x + 26, (hip.y + shoulder.y) / 2, hip.x + 20, hip.y + 6);
  ctx.closePath();
  ctx.fill();
  // Belt.
  ctx.fillStyle = pal.dark;
  ctx.fillRect(hip.x - 21, hip.y - 2, 42, 8);
  ctx.fillStyle = pal.light;
  ctx.fillRect(hip.x - 5, hip.y - 2, 10, 8);

  // Front leg.
  const frontKnee = { x: hip.x + Math.sin(p.legFront.a) * legLen * 0.6, y: hip.y + Math.cos(p.legFront.a) * legLen * 0.6 };
  const frontFoot = { x: frontKnee.x + Math.sin(p.legFront.a + p.legFront.b) * legLen * 0.55, y: frontKnee.y + Math.cos(p.legFront.a + p.legFront.b) * legLen * 0.55 };
  limb(ctx, hip.x, hip.y, frontKnee.x, frontKnee.y, 14, pal.main);
  limb(ctx, frontKnee.x, frontKnee.y, frontFoot.x, frontFoot.y, 12, pal.main);

  // Head with a band: Ember's flame plume, Frost's ice crest.
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.arc(head.x, head.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.dark;
  ctx.beginPath();
  ctx.arc(head.x, head.y - 2, 17, Math.PI, 0);
  ctx.fill();
  if (fighter.id === 'ember') {
    // Flame plume.
    const fl = Math.sin(fighter.animT * 8) * 3;
    ctx.fillStyle = pal.glow;
    ctx.beginPath();
    ctx.moveTo(head.x - 8, head.y - 12);
    ctx.quadraticCurveTo(head.x - 4, head.y - 34 + fl, head.x + 4, head.y - 28);
    ctx.quadraticCurveTo(head.x + 12, head.y - 16, head.x + 8, head.y - 10);
    ctx.closePath();
    ctx.fill();
  } else {
    // Ice crest shard.
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.moveTo(head.x - 6, head.y - 12);
    ctx.lineTo(head.x + 2, head.y - 34);
    ctx.lineTo(head.x + 10, head.y - 10);
    ctx.closePath();
    ctx.fill();
  }
  // Eye.
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath();
  ctx.arc(head.x + 8, head.y - 2, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Front arm.
  const frontElbow = { x: shoulder.x + Math.sin(p.armFront.a) * armLen * 0.6, y: shoulder.y + Math.cos(p.armFront.a) * armLen * 0.6 };
  const frontHand = { x: frontElbow.x + Math.sin(p.armFront.a + p.armFront.b) * armLen * 0.55, y: frontElbow.y + Math.cos(p.armFront.a + p.armFront.b) * armLen * 0.55 };
  limb(ctx, shoulder.x, shoulder.y, frontElbow.x, frontElbow.y, 12, pal.main);
  limb(ctx, frontElbow.x, frontElbow.y, frontHand.x, frontHand.y, 10, pal.light);

  // Frost carries an ice shard on her back; Ember a flame sword hilt.
  if (fighter.id === 'frost') {
    ctx.fillStyle = pal.light;
    ctx.beginPath();
    ctx.moveTo(shoulder.x - 16, shoulder.y + 8);
    ctx.lineTo(shoulder.x - 30, shoulder.y - 46);
    ctx.lineTo(shoulder.x - 18, shoulder.y - 40);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = pal.dark;
    ctx.fillRect(shoulder.x - 26, shoulder.y - 6, 8, 26);
  }

  // Block shimmer.
  if (fighter.state === STATE.BLOCK || fighter.state === STATE.BLOCKSTUN) {
    ctx.strokeStyle = 'rgba(190, 240, 255, 0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, -100, 46, -1.2, 1.2);
    ctx.stroke();
  }
  ctx.restore();
}

/** Health bar with a draining red ghost bar, name, round pips, meter. */
function healthBar(ctx, fighter, x, y, w, flip) {
  const h = 22;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(x - 3, y - 3, w + 6, h + 6);
  const frac = Math.max(0, fighter.health / FIGHTER.maxHealth);
  const ghost = Math.max(0, fighter.displayHealth / FIGHTER.maxHealth);
  const drawBar = (from, to, colour) => {
    const bx = flip ? x + w - to * w : x + from * w;
    const bw = (to - from) * w;
    ctx.fillStyle = colour;
    ctx.fillRect(bx, y, bw, h);
  };
  ctx.fillStyle = '#3a0d0d';
  ctx.fillRect(x, y, w, h);
  drawBar(0, ghost, '#e8b13c');
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  if (flip) { grad.addColorStop(0, '#ff5a3c'); grad.addColorStop(1, '#ffb347'); }
  else { grad.addColorStop(0, '#ffb347'); grad.addColorStop(1, '#ff5a3c'); }
  ctx.fillStyle = grad;
  if (flip) ctx.fillRect(x + w - frac * w, y, frac * w, h);
  else ctx.fillRect(x, y, frac * w, h);
  // Meter bar underneath.
  const mw = w * 0.8;
  const mx = flip ? x + w - mw : x;
  const my = y + h + 6;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.fillRect(mx - 2, my - 2, mw + 4, 10);
  ctx.fillStyle = '#12283a';
  ctx.fillRect(mx, my, mw, 6);
  const meterFrac = fighter.meter / FIGHTER.maxMeter;
  ctx.fillStyle = fighter.meter >= FIGHTER.specialCost ? '#6fe3ff' : '#2f7fb0';
  ctx.fillRect(mx, my, mw * meterFrac, 6);
  if (fighter.meter >= FIGHTER.specialCost) {
    ctx.fillStyle = '#bfefff';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = flip ? 'right' : 'left';
    ctx.fillText('SPECIAL READY', flip ? mx + mw : mx, my + 34);
  }
}

function roundPips(ctx, wins, x, y, flip) {
  for (let i = 0; i < 2; i += 1) {
    const px = flip ? x - i * 26 : x + i * 26;
    ctx.beginPath();
    ctx.arc(px, y, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < wins ? '#ffd98a' : 'rgba(0, 0, 0, 0.5)';
    ctx.fill();
    ctx.strokeStyle = '#ffd98a';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

/** The HUD: names, health, timer, round pips, meters. */
export function drawHUD(ctx, game) {
  const a = game.ember;
  const b = game.frost;
  ctx.textBaseline = 'alphabetic';
  // Names.
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffb347';
  ctx.fillText('EMBER  ·  P1', 40, 66);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#6fe3ff';
  ctx.fillText('P2  ·  FROST', 1240, 66);
  healthBar(ctx, a, 40, 78, 480, false);
  healthBar(ctx, b, 760, 78, 480, true);
  roundPips(ctx, a.wins, 40, 132, false);
  roundPips(ctx, b.wins, 1240, 132, true);
  // Timer.
  const t = Math.max(0, Math.ceil(game.timeLeft));
  ctx.fillStyle = 'rgba(0, 0, 0, 0.55)';
  ctx.beginPath();
  ctx.arc(640, 92, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffd98a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = t <= 10 ? '#ff5a3c' : '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(t), 640, 103);
  // Round label.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`ROUND ${game.round}`, 640, 152);
}

/** Big centre banner text with a shadow, used for ROUND / FIGHT / K.O. */
export function drawBanner(ctx, text, sub, colour) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.7)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = colour;
  ctx.font = '900 84px system-ui, sans-serif';
  ctx.fillText(text, 640, 330);
  if (sub) {
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillStyle = '#fff';
    ctx.fillText(sub, 640, 380);
  }
  ctx.restore();
}

/** The title screen: game name, the two fighters posing, controls. */
export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(20, 8, 32, 0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd98a';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText('EMBER CLASH', 640, 210);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText('A TWO-PLAYER FIGHTING GAME', 640, 258);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('First to win 2 rounds takes the match. Best of 3. 60 seconds a round.', 640, 300);

  // The two fighters face off behind the text.
  drawFighter(ctx, game.ember);
  drawFighter(ctx, game.frost);

  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffb347';
  ctx.textAlign = 'left';
  ctx.fillText('P1 EMBER — A/D move · W jump · S block', 120, 560);
  ctx.fillText('F jab · G heavy kick · H fireball (50 meter)', 120, 590);
  ctx.fillStyle = '#6fe3ff';
  ctx.textAlign = 'right';
  ctx.fillText('P2 FROST — ←/→ move · ↑ jump · ↓ block', 1160, 560);
  ctx.fillText(', jab · . heavy kick · / ice shard (50 meter)', 1160, 590);

  const pulse = 0.6 + Math.sin(game.time * 4) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER TO FIGHT', 640, 660);
  ctx.globalAlpha = 1;
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.fillText('Double-tap a direction to dash · P pause · M mute', 640, 692);
}

/** The winner screen after the match. */
export function drawWinner(ctx, game) {
  ctx.fillStyle = 'rgba(10, 4, 20, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const winner = game.winner;
  ctx.textAlign = 'center';
  ctx.fillStyle = winner.id === 'ember' ? '#ffb347' : '#6fe3ff';
  ctx.font = '900 88px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
  ctx.shadowBlur = 24;
  ctx.fillText(`${winner.name.toUpperCase()} WINS!`, 640, 300);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillText(`${game.ember.wins} — ${game.frost.wins}  ·  ${game.roundsPlayed} round${game.roundsPlayed === 1 ? '' : 's'} played`, 640, 352);
  const pulse = 0.6 + Math.sin(game.time * 4) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('PRESS R FOR A REMATCH', 640, 420);
  ctx.globalAlpha = 1;
}
