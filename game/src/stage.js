// The stage: a dojo rooftop at sunset. A gradient sky, a low sun, two
// ridges of mountains, a pagoda silhouette, a wooden floor and two torches
// whose flames flicker. Drawn every frame from code; nothing is loaded.
import { FLOOR_Y, PALETTE, VIEW } from './config.js';

const C = PALETTE.stage;

/** A ridge line of mountain peaks across the width, seeded once. */
function ridge(seed, baseY, amp) {
  const peaks = [];
  let x = -40;
  let s = seed;
  while (x < VIEW.width + 80) {
    s = (s * 16807) % 2147483647;
    const w = 160 + (s % 180);
    s = (s * 16807) % 2147483647;
    const h = 40 + (s % amp);
    peaks.push({ x, w, h });
    x += w;
  }
  return { peaks, baseY };
}

const FAR = ridge(12345, 470, 120);
const NEAR = ridge(987, 540, 90);

/** Draw the sky, sun, mountains and pagoda behind the fighters. */
export function drawBackdrop(ctx, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, C.skyTop);
  sky.addColorStop(0.55, C.skyMid);
  sky.addColorStop(1, C.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, FLOOR_Y + 2);

  // Low sun with a soft halo.
  const sunX = 640;
  const sunY = 330;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 190);
  halo.addColorStop(0, 'rgba(255, 217, 138, 0.9)');
  halo.addColorStop(0.4, 'rgba(255, 158, 94, 0.35)');
  halo.addColorStop(1, 'rgba(255, 158, 94, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
  ctx.fillStyle = C.sun;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 54, 0, Math.PI * 2);
  ctx.fill();

  drawRidge(ctx, FAR, C.mountainFar);
  drawRidge(ctx, NEAR, C.mountainNear);

  // Pagoda silhouette on the left ridge.
  ctx.fillStyle = C.pagoda;
  const px = 150;
  const py = 470;
  ctx.fillRect(px - 26, py - 150, 52, 150);
  for (let i = 0; i < 3; i += 1) {
    const y = py - 150 + i * 52;
    const w = 96 - i * 16;
    ctx.beginPath();
    ctx.moveTo(px - w / 2, y);
    ctx.lineTo(px + w / 2, y);
    ctx.lineTo(px + w / 2 - 12, y - 18);
    ctx.lineTo(px - w / 2 + 12, y - 18);
    ctx.closePath();
    ctx.fill();
  }

  // Distant birds, drifting slowly.
  ctx.strokeStyle = 'rgba(30, 16, 40, 0.8)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i += 1) {
    const bx = ((time * 12 + i * 420) % 1400) - 60;
    const by = 120 + i * 46 + Math.sin(time * 2 + i) * 6;
    ctx.beginPath();
    ctx.moveTo(bx - 10, by);
    ctx.quadraticCurveTo(bx - 3, by - 7, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 7, bx + 10, by);
    ctx.stroke();
  }
}

function drawRidge(ctx, ridgeData, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(-40, ridgeData.baseY);
  for (const p of ridgeData.peaks) {
    ctx.lineTo(p.x + p.w / 2, ridgeData.baseY - p.h);
    ctx.lineTo(p.x + p.w, ridgeData.baseY);
  }
  ctx.lineTo(VIEW.width + 80, ridgeData.baseY);
  ctx.lineTo(VIEW.width + 80, FLOOR_Y + 2);
  ctx.lineTo(-40, FLOOR_Y + 2);
  ctx.closePath();
  ctx.fill();
}

/** Draw the wooden floor, the centre emblem and the two torches. */
export function drawFloor(ctx, time, particles) {
  const floor = ctx.createLinearGradient(0, FLOOR_Y, 0, VIEW.height);
  floor.addColorStop(0, C.floor);
  floor.addColorStop(1, C.floorDark);
  ctx.fillStyle = floor;
  ctx.fillRect(0, FLOOR_Y, VIEW.width, VIEW.height - FLOOR_Y);

  ctx.strokeStyle = C.floorLine;
  ctx.lineWidth = 2;
  for (let y = FLOOR_Y + 18; y < VIEW.height; y += 26) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.width, y);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 6);

  // Centre emblem: a painted circle where the fighters meet.
  ctx.strokeStyle = 'rgba(255, 217, 138, 0.5)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(640, FLOOR_Y + 52, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(640, FLOOR_Y + 52, 56, 0, Math.PI * 2);
  ctx.stroke();

  drawTorch(ctx, 84, FLOOR_Y - 4, time, particles);
  drawTorch(ctx, VIEW.width - 84, FLOOR_Y - 4, time, particles);
}

function drawTorch(ctx, x, y, time, particles) {
  // Pole and bowl.
  ctx.fillStyle = '#3a2418';
  ctx.fillRect(x - 4, y - 96, 8, 96);
  ctx.fillStyle = '#6b4423';
  ctx.beginPath();
  ctx.moveTo(x - 16, y - 96);
  ctx.lineTo(x + 16, y - 96);
  ctx.lineTo(x + 10, y - 78);
  ctx.lineTo(x - 10, y - 78);
  ctx.closePath();
  ctx.fill();
  // Flame: three layered teardrops that wobble with time.
  const wob = Math.sin(time * 9 + x) * 3;
  const flick = 1 + Math.sin(time * 13 + x * 2) * 0.12;
  flame(ctx, x + wob, y - 96, 26 * flick, '#ff7a3c');
  flame(ctx, x + wob * 0.6, y - 94, 16 * flick, '#ffb347');
  flame(ctx, x, y - 92, 8 * flick, '#ffe9a8');
  // A warm glow on the floor.
  const glow = ctx.createRadialGradient(x, y - 90, 4, x, y - 90, 90);
  glow.addColorStop(0, 'rgba(255, 150, 60, 0.25)');
  glow.addColorStop(1, 'rgba(255, 150, 60, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(x - 90, y - 180, 180, 180);
  if (particles && Math.random() < 0.06) particles.ember(x, y - 110);
}

function flame(ctx, x, y, h, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - h);
  ctx.quadraticCurveTo(x + h * 0.45, y - h * 0.4, x + h * 0.28, y);
  ctx.quadraticCurveTo(x, y + h * 0.18, x - h * 0.28, y);
  ctx.quadraticCurveTo(x - h * 0.45, y - h * 0.4, x, y - h);
  ctx.fill();
}
