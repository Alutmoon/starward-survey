// Starward Survey — all canvas drawing. The world is drawn through a camera
// centred on the ship; the HUD, the discovery log, the minimap and the
// title / pause / end screens are drawn in screen space on top.
import { VIEW, WORLD, STAR, SHIP, ECONOMY, WIN_DISCOVERIES } from './config.js';
import { planetPos, fmtTime, nearestTarget } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function bar(ctx, x, y, w, h, frac, fill, label, valueText) {
  ctx.fillStyle = 'rgba(8,12,24,0.72)';
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(x, y, w, h);
  ctx.fillStyle = fill;
  ctx.fillRect(x, y, w * Math.max(0, Math.min(1, frac)), h);
  ctx.fillStyle = '#e8eefc';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'left';
  ctx.fillText(label, x + 4, y + h - 4);
  if (valueText) {
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w - 4, y + h - 4);
  }
  ctx.textAlign = 'left';
}

function drawStarfield(ctx, cam, state, t) {
  ctx.fillStyle = '#04060f';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Two parallax layers of the same seeded stars.
  for (const layer of [0.25, 0.55]) {
    for (const st of state.stars) {
      const x = ((st.x * layer - cam.x * layer) % VIEW.width + VIEW.width) % VIEW.width;
      const y = ((st.y * layer - cam.y * layer) % VIEW.height + VIEW.height) % VIEW.height;
      const tw = 0.55 + 0.45 * Math.sin(t * 1.7 + st.tw);
      ctx.globalAlpha = tw * (st.r > 1.6 ? 0.95 : 0.7);
      ctx.fillStyle = st.warm ? '#ffd9a0' : '#cfe0ff';
      ctx.beginPath();
      ctx.arc(x, y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function drawSun(ctx, cam, state) {
  const x = STAR.x - cam.x;
  const y = STAR.y - cam.y;
  const glow = ctx.createRadialGradient(x, y, 10, x, y, STAR.radius * 2.6);
  glow.addColorStop(0, 'rgba(255,214,120,0.85)');
  glow.addColorStop(0.35, 'rgba(255,150,60,0.28)');
  glow.addColorStop(1, 'rgba(255,120,40,0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, STAR.radius * 2.6, 0, Math.PI * 2);
  ctx.fill();
  const core = ctx.createRadialGradient(x - 30, y - 30, 8, x, y, STAR.radius);
  core.addColorStop(0, '#fff6d8');
  core.addColorStop(0.55, '#ffb347');
  core.addColorStop(1, '#e85d1f');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(x, y, STAR.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd98a';
  ctx.font = 'bold 13px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('HELIOS PRIME', x, y + STAR.radius + 20);
  ctx.textAlign = 'left';
}

function drawPlanets(ctx, cam, state) {
  for (const p of state.planets) {
    const pos = planetPos(p);
    const x = pos.x - cam.x;
    const y = pos.y - cam.y;
    if (x < -160 || x > VIEW.width + 160 || y < -160 || y > VIEW.height + 160) continue;
    const r = p.radius * p.size;
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    g.addColorStop(0, lighten(p.color, 70));
    g.addColorStop(0.6, p.color);
    g.addColorStop(1, darken(p.color, 55));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    if (p.name === 'Mirelle') {
      ctx.strokeStyle = 'rgba(220,200,255,0.55)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(x, y, r * 1.7, r * 0.42, -0.35, 0, Math.PI * 2);
      ctx.stroke();
    }
    if (p.name === 'Threnody') {
      ctx.fillStyle = 'rgba(255,90,40,0.8)';
      ctx.beginPath();
      ctx.arc(x - r * 0.3, y + r * 0.2, r * 0.16, 0, Math.PI * 2);
      ctx.arc(x + r * 0.25, y - r * 0.3, r * 0.12, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = p.surveyed ? 'rgba(120,255,170,0.9)' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = p.surveyed ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(x, y, r + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#e8eefc';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(p.surveyed ? `✓ ${p.name}` : p.name, x, y - r - 10);
    ctx.textAlign = 'left';
    if (p.scanT > 0) {
      ctx.strokeStyle = '#7dffaa';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p.scanT);
      ctx.stroke();
    }
  }
}

function drawAnomalies(ctx, cam, state, t) {
  for (const a of state.anomalies) {
    const x = a.x - cam.x;
    const y = a.y - cam.y;
    if (x < -220 || x > VIEW.width + 220 || y < -220 || y > VIEW.height + 220) continue;
    if (a.id === 'maw') {
      const pulse = 1 + 0.06 * Math.sin(t * 2.2);
      const ring = ctx.createRadialGradient(x, y, 20, x, y, 110 * pulse);
      ring.addColorStop(0, '#000000');
      ring.addColorStop(0.55, '#3a2a6e');
      ring.addColorStop(0.8, 'rgba(190,120,255,0.55)');
      ring.addColorStop(1, 'rgba(120,60,255,0)');
      ctx.fillStyle = ring;
      ctx.beginPath();
      ctx.arc(x, y, 110 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#000';
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,140,255,0.9)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 34, 0, Math.PI * 2);
      ctx.stroke();
    } else if (a.id === 'veil') {
      for (let i = 0; i < 5; i += 1) {
        const ox = Math.cos(i * 1.9 + t * 0.1) * 55;
        const oy = Math.sin(i * 2.3 + t * 0.13) * 40;
        const g = ctx.createRadialGradient(x + ox, y + oy, 4, x + ox, y + oy, 70);
        g.addColorStop(0, 'rgba(192,127,208,0.30)');
        g.addColorStop(1, 'rgba(192,127,208,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x + ox, y + oy, 70, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (a.id === 'comet') {
      const cx = x + Math.sin(t * 0.4) * 8;
      const cy = y + Math.cos(t * 0.3) * 8;
      const tail = ctx.createLinearGradient(cx, cy, cx - 130, cy + 60);
      tail.addColorStop(0, 'rgba(159,216,255,0.7)');
      tail.addColorStop(1, 'rgba(159,216,255,0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx - 130, cy + 60);
      ctx.lineTo(cx - 120, cy + 20);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dff2ff';
      ctx.beginPath();
      ctx.arc(cx, cy, 16, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Hollow Ark — derelict station: hull ring + spine + dead lights.
      ctx.strokeStyle = '#8a94a8';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(x, y, 42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x - 70, y);
      ctx.lineTo(x + 70, y);
      ctx.stroke();
      ctx.fillStyle = '#e8c85a';
      ctx.beginPath();
      ctx.arc(x, y, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(232,200,90,0.5)';
      ctx.fillRect(x - 58, y - 3, 10, 6);
      ctx.fillRect(x + 48, y - 3, 10, 6);
    }
    ctx.fillStyle = a.catalogued ? '#7dffaa' : '#e8c85a';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(a.catalogued ? `✓ ${a.name}` : `${a.name}  —  ${a.kind}`, x, y - (a.id === 'maw' ? 122 : 78));
    ctx.textAlign = 'left';
  }
}

function drawRocks(ctx, cam, state) {
  for (const r of state.rocks) {
    const x = r.x - cam.x;
    const y = r.y - cam.y;
    if (x < -60 || x > VIEW.width + 60 || y < -60 || y > VIEW.height + 60) continue;
    ctx.fillStyle = r.alloy > 0 ? '#8d7d68' : '#5d564c';
    ctx.strokeStyle = '#3a342c';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < r.verts.length; i += 1) {
      const a = r.rot + (i / r.verts.length) * Math.PI * 2;
      const rr = r.radius * r.verts[i];
      const px = x + Math.cos(a) * rr;
      const py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    if (r.alloy > 0) {
      ctx.fillStyle = '#ffd76a';
      ctx.beginPath();
      ctx.arc(x, y, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPods(ctx, cam, state, t) {
  for (const pod of state.pods) {
    if (pod.taken) continue;
    const x = pod.x - cam.x;
    const y = pod.y - cam.y + Math.sin(t * 2 + pod.bob) * 4;
    if (x < -40 || x > VIEW.width + 40 || y < -40 || y > VIEW.height + 40) continue;
    ctx.fillStyle = '#37e0a0';
    ctx.fillRect(x - 9, y - 9, 18, 18);
    ctx.fillStyle = '#06281c';
    ctx.font = 'bold 13px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('F', x, y + 5);
    ctx.textAlign = 'left';
    ctx.strokeStyle = 'rgba(55,224,160,0.6)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(x, y, 15 + 3 * Math.sin(t * 3 + pod.bob), 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawShip(ctx, cam, state, t) {
  const s = state.ship;
  const x = s.x - cam.x;
  const y = s.y - cam.y;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(s.angle + Math.PI / 2);
  if (s.thrusting) {
    const fl = 16 + Math.random() * 10;
    const g = ctx.createLinearGradient(0, 10, 0, 10 + fl);
    g.addColorStop(0, 'rgba(255,220,120,0.95)');
    g.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-6, 10);
    ctx.lineTo(0, 10 + fl);
    ctx.lineTo(6, 10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = '#dfe8ff';
  ctx.strokeStyle = '#5a6a8a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(11, 10);
  ctx.lineTo(4, 6);
  ctx.lineTo(-4, 6);
  ctx.lineTo(-11, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#37e0a0';
  ctx.beginPath();
  ctx.arc(0, -4, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  if (state.waypoint) {
    const wx = state.waypoint.x - cam.x;
    const wy = state.waypoint.y - cam.y;
    ctx.strokeStyle = 'rgba(120,220,255,0.8)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(wx, wy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(wx, wy, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawEdgeIndicators(ctx, cam, state) {
  const target = nearestTarget(state);
  if (!target) return;
  const s = state.ship;
  const sx = s.x - cam.x;
  const sy = s.y - cam.y;
  const tx = target.x - cam.x;
  const ty = target.y - cam.y;
  if (tx > 40 && tx < VIEW.width - 40 && ty > 40 && ty < VIEW.height - 40) return;
  const cx = Math.max(90, Math.min(VIEW.width - 90, tx));
  const cy = Math.max(50, Math.min(VIEW.height - 50, ty));
  const a = Math.atan2(ty - sy, tx - sx);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(a);
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.moveTo(14, 0);
  ctx.lineTo(-8, -9);
  ctx.lineTo(-8, 9);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`NEXT: ${target.ref.name}  ${Math.round(target.d)}u`, cx, cy + 26);
  ctx.textAlign = 'left';
}

function drawHud(ctx, state) {
  // Top bar.
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  ctx.fillRect(0, 0, VIEW.width, 64);
  ctx.fillStyle = '#e8eefc';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('STARWARD SURVEY', 16, 24);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`OBJECTIVE  chart ${state.discoveries}/${WIN_DISCOVERIES} sites  ·  ${fmtTime(state.time)}`, 16, 46);
  bar(ctx, 560, 12, 170, 16, state.fuel / 100, state.fuel < 25 ? '#ff5a4e' : '#ffb347', 'FUEL', `${Math.ceil(state.fuel)}`);
  bar(ctx, 560, 36, 170, 16, state.hull / 100, state.hull < 30 ? '#ff5a4e' : '#37e0a0', 'HULL', `${Math.ceil(state.hull)}`);
  ctx.fillStyle = '#e8eefc';
  ctx.font = 'bold 15px monospace';
  ctx.fillText(`⬢ ALLOY ${state.alloy}`, 760, 26);
  ctx.fillText(`◈ DATA ${state.data}`, 900, 26);
  ctx.fillText(`SCORE ${state.score}`, 1050, 26);
  ctx.font = '12px monospace';
  ctx.fillStyle = '#9fb4d8';
  const next = nearestTarget(state);
  ctx.fillText(next ? `NEXT: ${next.ref.name} — ${next.kind === 'planet' ? 'survey (E)' : 'catalogue (E)'}` : 'ALL SITES CHARTED', 760, 48);
  ctx.fillText(state.discoveries >= 3 ? 'DEEP SCAN: anomalies mapped' : 'DEEP SCAN unlocks at 3 sites', 1050, 48);

  // Flare warning.
  const f = state.flare;
  if (f.warnUntil > 0) {
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('⚠ SOLAR FLARE INBOUND — KEEP CLEAR OF THE STAR ⚠', VIEW.width / 2, 92);
    ctx.textAlign = 'left';
  } else if (f.activeUntil > 0) {
    ctx.fillStyle = '#ffb347';
    ctx.font = 'bold 16px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('☀ SOLAR FLARE ACTIVE ☀', VIEW.width / 2, 92);
    ctx.textAlign = 'left';
  }

  // Discovery banner.
  if (state.banner && state.time < state.banner.until) {
    const alpha = Math.min(1, (state.banner.until - state.time) / 0.8);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = 'rgba(4,10,20,0.8)';
    ctx.fillRect(VIEW.width / 2 - 260, 108, 520, 64);
    ctx.strokeStyle = '#7dffaa';
    ctx.lineWidth = 2;
    ctx.strokeRect(VIEW.width / 2 - 260, 108, 520, 64);
    ctx.fillStyle = '#7dffaa';
    ctx.font = 'bold 22px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(state.banner.text, VIEW.width / 2, 136);
    ctx.fillStyle = '#e8eefc';
    ctx.font = '14px monospace';
    ctx.fillText(state.banner.sub, VIEW.width / 2, 160);
    ctx.textAlign = 'left';
    ctx.globalAlpha = 1;
  }

  // Discovery log, right side.
  ctx.fillStyle = 'rgba(4,8,18,0.72)';
  ctx.fillRect(VIEW.width - 348, 84, 332, 218);
  ctx.strokeStyle = 'rgba(159,180,216,0.4)';
  ctx.strokeRect(VIEW.width - 348, 84, 332, 218);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 13px monospace';
  ctx.fillText('▸ SURVEY LOG', VIEW.width - 336, 106);
  ctx.font = '12px monospace';
  const entries = state.log.slice(0, 8);
  entries.forEach((e, i) => {
    ctx.fillStyle = i === 0 ? '#ffffff' : '#b8c6e0';
    const text = `${fmtTime(e.t)}  ${e.text}`;
    ctx.fillText(text.length > 41 ? text.slice(0, 41) + '…' : text, VIEW.width - 336, 128 + i * 20);
  });

  // Controls hint, bottom strip (clear of the minimap).
  ctx.fillStyle = 'rgba(4,8,18,0.6)';
  ctx.fillRect(240, VIEW.height - 30, VIEW.width - 256, 22);
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '12px monospace';
  ctx.fillText('WASD thrust · CLICK autopilot · E scan/harvest · Q repair · SPACE brake · P pause · M mute', 246, VIEW.height - 14);

  // Hit flash.
  if (state.hitFlash > 0) {
    ctx.fillStyle = `rgba(255,60,40,${Math.min(0.28, state.hitFlash * 0.4)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawMinimap(ctx, state) {
  const mw = 210;
  const mh = 146;
  const mx = 16;
  const my = VIEW.height - mh - 16;
  const sx = mw / WORLD.width;
  const sy = mh / WORLD.height;
  ctx.fillStyle = 'rgba(4,8,18,0.78)';
  ctx.fillRect(mx - 4, my - 4, mw + 8, mh + 8);
  ctx.strokeStyle = 'rgba(159,180,216,0.5)';
  ctx.strokeRect(mx - 4, my - 4, mw + 8, mh + 8);
  ctx.fillStyle = '#ffb347';
  ctx.beginPath();
  ctx.arc(mx + STAR.x * sx, my + STAR.y * sy, 4, 0, Math.PI * 2);
  ctx.fill();
  for (const p of state.planets) {
    const pos = planetPos(p);
    ctx.fillStyle = p.surveyed ? '#7dffaa' : p.color;
    ctx.beginPath();
    ctx.arc(mx + pos.x * sx, my + pos.y * sy, p.surveyed ? 3.5 : 3, 0, Math.PI * 2);
    ctx.fill();
  }
  if (state.discoveries >= 3) {
    for (const a of state.anomalies) {
      ctx.fillStyle = a.catalogued ? '#7dffaa' : '#e8c85a';
      ctx.beginPath();
      ctx.arc(mx + a.x * sx, my + a.y * sy, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.fillStyle = '#ffffff';
  const s = state.ship;
  ctx.beginPath();
  ctx.arc(mx + s.x * sx, my + s.y * sy, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#9fb4d8';
  ctx.font = '11px monospace';
  ctx.fillText('STAR CHART', mx, my - 8);
}

function drawTitle(ctx, state, best) {
  ctx.fillStyle = 'rgba(2,4,10,0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('STARWARD SURVEY', VIEW.width / 2, 210);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '20px monospace';
  ctx.fillText('Chart a new star system. Six planets. Four anomalies. One tank of fuel.', VIEW.width / 2, 252);
  ctx.font = '15px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('Survey every world and catalogue every anomaly before your fuel — or your hull — runs out.', VIEW.width / 2, 282);
  ctx.fillStyle = '#37e0a0';
  ctx.font = 'bold 17px monospace';
  ctx.fillText('WASD / ARROWS thrust      CLICK set autopilot      E scan · harvest      Q repair      SPACE brake', VIEW.width / 2, 340);
  ctx.fillText('Asteroids hide alloy. Fuel pods keep you flying. The Maw pulls — do not get close.', VIEW.width / 2, 368);
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('— PRESS ENTER TO LAUNCH —', VIEW.width / 2, 440);
  }
  if (best > 0) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = '15px monospace';
    ctx.fillText(`BEST SCORE  ${best}`, VIEW.width / 2, 480);
  }
  ctx.fillStyle = '#7d8aa5';
  ctx.font = '13px monospace';
  ctx.fillText('An original game — no network, no clones. Plays offline in your browser.', VIEW.width / 2, 660);
  ctx.textAlign = 'left';
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2,4,10,0.66)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px monospace';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', VIEW.width / 2, 340);
  ctx.font = '17px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText('Press P to resume · R to restart the survey', VIEW.width / 2, 380);
  ctx.textAlign = 'left';
}

function drawOver(ctx, state) {
  ctx.fillStyle = 'rgba(2,4,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = state.won ? '#7dffaa' : '#ff5a4e';
  ctx.font = 'bold 52px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(state.won ? 'SURVEY COMPLETE' : 'MISSION LOST', VIEW.width / 2, 200);
  ctx.fillStyle = '#e8eefc';
  ctx.font = '18px monospace';
  ctx.fillText(state.overReason, VIEW.width / 2, 240);
  ctx.font = 'bold 22px monospace';
  ctx.fillText(`FINAL SCORE  ${state.score}`, VIEW.width / 2, 300);
  ctx.font = '16px monospace';
  ctx.fillStyle = '#9fb4d8';
  ctx.fillText(`Sites charted ${state.discoveries}/${WIN_DISCOVERIES}   ·   Data ${state.data}   ·   Alloy ${state.alloy}   ·   Time ${fmtTime(state.time)}`, VIEW.width / 2, 336);
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 15px monospace';
  ctx.fillText('SURVEY LOG — WHAT WAS FOUND', VIEW.width / 2, 390);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#b8c6e0';
  const found = state.log.filter((e) => /Surveyed|Catalogued/.test(e.text)).slice(0, 10);
  found.forEach((e, i) => {
    ctx.fillText(`${fmtTime(e.t)}  ${e.text}`, VIEW.width / 2, 416 + i * 20);
  });
  if (found.length === 0) ctx.fillText('Nothing was found. The stars keep their secrets.', VIEW.width / 2, 416);
  const blink = Math.floor(state.time * 2) % 2 === 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('— PRESS R TO FLY AGAIN —', VIEW.width / 2, 640);
  }
  ctx.textAlign = 'left';
}

function lighten(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, (n >> 16) + amt);
  const g = Math.min(255, ((n >> 8) & 255) + amt);
  const b = Math.min(255, (n & 255) + amt);
  return `rgb(${r},${g},${b})`;
}

function darken(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, (n >> 16) - amt);
  const g = Math.max(0, ((n >> 8) & 255) - amt);
  const b = Math.max(0, (n & 255) - amt);
  return `rgb(${r},${g},${b})`;
}

// Camera centred on the ship, clamped to the world.
export function cameraFor(state) {
  const s = state.ship;
  return {
    x: Math.max(0, Math.min(WORLD.width - VIEW.width, s.x - VIEW.width / 2)),
    y: Math.max(0, Math.min(WORLD.height - VIEW.height, s.y - VIEW.height / 2)),
  };
}

export function render(ctx, state, screen, best) {
  const t = state.time;
  const cam = cameraFor(state);
  drawStarfield(ctx, cam, state, t);
  drawSun(ctx, cam, state);
  drawPlanets(ctx, cam, state);
  drawAnomalies(ctx, cam, state, t);
  drawRocks(ctx, cam, state);
  drawPods(ctx, cam, state, t);
  drawShip(ctx, cam, state, t);
  drawEdgeIndicators(ctx, cam, state);
  if (screen === SCREEN_TITLE) {
    drawTitle(ctx, state, best);
    return;
  }
  drawHud(ctx, state);
  drawMinimap(ctx, state);
  if (screen === SCREEN_PAUSED) drawPaused(ctx);
  if (screen === SCREEN_OVER) drawOver(ctx, state);
}
