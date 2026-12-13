// Rendering for Neon Drift: the neon labyrinth with fog of war, the
// glowing exit beacon, and the live minimap that fills as you explore.


function geometry(state, w, h) {
  const { cols, rows } = state.level.maze;
  const pad = 14;
  const cell = Math.min((w - pad * 2) / cols, (h - pad * 2) / rows);
  return {
    cell,
    ox: (w - cell * cols) / 2,
    oy: (h - cell * rows) / 2,
    cols, rows,
  };
}

const centre = (g, x, y) => [g.ox + (x + 0.5) * g.cell, g.oy + (y + 0.5) * g.cell];

function wallSegments(ctx, g, cell) {
  const x0 = g.ox + cell.x * g.cell, y0 = g.oy + cell.y * g.cell;
  const x1 = x0 + g.cell, y1 = y0 + g.cell;
  ctx.beginPath();
  if (cell.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
  if (cell.walls.s) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
  if (cell.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
  if (cell.walls.e) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
  ctx.stroke();
}

function pill(ctx, x, y, text, fg, bg) {
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  const w = ctx.measureText(text).width + 16;
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - 10, w, 20, 10);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
}

function drawKey(ctx, x, y, s, now) {
  const bob = Math.sin(now / 320) * s * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(-0.6);
  ctx.strokeStyle = '#ffc84d';
  ctx.fillStyle = '#ffc84d';
  ctx.lineWidth = s * 0.16;
  ctx.shadowColor = '#ffc84d';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(-s * 0.28, 0, s * 0.3, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-s * 0.02, 0);
  ctx.lineTo(s * 0.55, 0);
  ctx.stroke();
  ctx.fillRect(s * 0.34, 0, s * 0.13, s * 0.3);
  ctx.fillRect(s * 0.55, 0, s * 0.13, s * 0.38);
  ctx.restore();
}

function drawGem(ctx, x, y, s, now) {
  const bob = Math.sin(now / 280 + x) * s * 0.07;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.shadowColor = '#ff4fd8';
  ctx.shadowBlur = 15;
  const grad = ctx.createLinearGradient(0, -s, 0, s);
  grad.addColorStop(0, '#ffd7f4');
  grad.addColorStop(0.5, '#ff4fd8');
  grad.addColorStop(1, '#a3137f');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, -s);
  ctx.lineTo(s * 0.72, -s * 0.15);
  ctx.lineTo(0, s);
  ctx.lineTo(-s * 0.72, -s * 0.15);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-s * 0.72, -s * 0.15);
  ctx.lineTo(s * 0.72, -s * 0.15);
  ctx.moveTo(0, -s);
  ctx.lineTo(0, s);
  ctx.stroke();
  ctx.restore();
}

function drawExitBeacon(ctx, g, state, now) {
  const { exit } = state.level;
  const [x, y] = centre(g, exit.x, exit.y);
  const s = g.cell;
  // Light beam rising from the beacon, visible through the fog.
  const beam = ctx.createLinearGradient(x, y - s * 3.4, x, y);
  beam.addColorStop(0, 'rgba(255,200,77,0)');
  beam.addColorStop(1, 'rgba(255,200,77,.5)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(x - s * 0.12, y);
  ctx.lineTo(x - s * 0.55, y - s * 3.4);
  ctx.lineTo(x + s * 0.55, y - s * 3.4);
  ctx.lineTo(x + s * 0.12, y);
  ctx.closePath();
  ctx.fill();
  // Pulsing rings.
  for (let i = 0; i < 2; i++) {
    const phase = ((now / 1400) + i * 0.5) % 1;
    ctx.strokeStyle = `rgba(255,200,77,${0.75 * (1 - phase)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, s * (0.32 + phase * 0.85), 0, Math.PI * 2);
    ctx.stroke();
  }
  // Star core.
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(now / 2400);
  ctx.shadowColor = '#ffc84d';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 ? s * 0.2 : s * 0.46;
    const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
    ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const labelY = exit.y === 0 ? y + s * 0.95 : y - s * 0.95;
  pill(ctx, x, labelY, '🚩 EXIT', '#1a1200', '#ffc84d');
}

function drawGate(ctx, g, state) {
  const { gate } = state.level;
  const x0 = g.ox + gate.x * g.cell, y0 = g.oy + gate.y * g.cell;
  const s = g.cell;
  ctx.save();
  if (!state.gateOpen) {
    ctx.fillStyle = 'rgba(255,200,77,.16)';
    ctx.fillRect(x0 + 2, y0 + 2, s - 4, s - 4);
    ctx.strokeStyle = '#ffc84d';
    ctx.lineWidth = Math.max(2.5, s * 0.09);
    ctx.shadowColor = '#ffc84d';
    ctx.shadowBlur = 10;
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.moveTo(x0 + (s * i) / 4, y0 + 3);
      ctx.lineTo(x0 + (s * i) / 4, y0 + s - 3);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    // Padlock drawn as shapes so it renders in every font setup.
    const cx = x0 + s / 2, cy = y0 + s / 2;
    ctx.strokeStyle = '#ffe9a8';
    ctx.lineWidth = Math.max(2.4, s * 0.09);
    ctx.beginPath();
    ctx.arc(cx, cy - s * 0.08, s * 0.17, Math.PI, 0);
    ctx.stroke();
    ctx.fillStyle = '#ffc84d';
    ctx.beginPath();
    ctx.roundRect(cx - s * 0.24, cy - s * 0.08, s * 0.48, s * 0.4, s * 0.08);
    ctx.fill();
    ctx.fillStyle = '#5c4300';
    ctx.beginPath();
    ctx.arc(cx, cy + s * 0.08, s * 0.07, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(cx - s * 0.035, cy + s * 0.08, s * 0.07, s * 0.14);
  } else {
    ctx.strokeStyle = 'rgba(255,200,77,.45)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 2;
    ctx.strokeRect(x0 + 4, y0 + 4, s - 8, s - 8);
    ctx.setLineDash([]);
  }
  ctx.restore();
}

function drawSentry(ctx, x, y, s, now) {
  ctx.save();
  ctx.translate(x, y);
  const pulse = 1 + Math.sin(now / 200 + x * 0.05) * 0.1;
  ctx.scale(pulse, pulse);
  ctx.shadowColor = '#ff5470';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#2a0a18';
  ctx.strokeStyle = '#ff5470';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(0, -s * 0.42);
  ctx.lineTo(s * 0.34, 0);
  ctx.lineTo(0, s * 0.42);
  ctx.lineTo(-s * 0.34, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ff5470';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawMaze(ctx, state, now) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const g = geometry(state, w, h);
  const { maze, start, keyCell, gems } = state.level;

  const bg = ctx.createRadialGradient(w / 2, h / 2, 80, w / 2, h / 2, w * 0.72);
  bg.addColorStop(0, '#12143a');
  bg.addColorStop(1, '#07081c');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Floors: explored cells glow, sonar-peeked cells shimmer, the rest is fog.
  for (const cell of maze.cells) {
    const k = keyOf(cell.x, cell.y);
    const x0 = g.ox + cell.x * g.cell, y0 = g.oy + cell.y * g.cell;
    if (state.explored.has(k)) {
      const checker = (cell.x + cell.y) % 2 === 0;
      ctx.fillStyle = checker ? '#1b1f52' : '#171b47';
      ctx.fillRect(x0, y0, g.cell, g.cell);
    } else if (state.peek.has(k)) {
      ctx.fillStyle = '#101336';
      ctx.fillRect(x0, y0, g.cell, g.cell);
    } else {
      ctx.fillStyle = '#0a0b24';
      ctx.fillRect(x0, y0, g.cell, g.cell);
    }
  }

  // The golden trail of where you have walked: the map filling in.
  if (state.trail.length > 1) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255,200,77,.55)';
    ctx.lineWidth = Math.max(2, g.cell * 0.11);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([0.1, g.cell * 0.34]);
    ctx.beginPath();
    state.trail.forEach((c, i) => {
      const [x, y] = centre(g, c.x, c.y);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    ctx.restore();
  }

  // Walls: faint silhouettes in fog, bright neon where explored.
  ctx.lineCap = 'round';
  for (const cell of maze.cells) {
    const k = keyOf(cell.x, cell.y);
    if (state.explored.has(k) || state.peek.has(k)) continue;
    ctx.strokeStyle = 'rgba(90,105,220,.16)';
    ctx.lineWidth = 2;
    wallSegments(ctx, g, cell);
  }
  ctx.save();
  ctx.shadowColor = '#38e8ff';
  ctx.shadowBlur = 7;
  for (const cell of maze.cells) {
    const k = keyOf(cell.x, cell.y);
    const lit = state.explored.has(k);
    if (!lit && !state.peek.has(k)) continue;
    ctx.strokeStyle = lit ? '#4deaff' : 'rgba(77,234,255,.45)';
    ctx.lineWidth = Math.max(2.6, g.cell * 0.1);
    wallSegments(ctx, g, cell);
  }
  ctx.restore();

  // Start portal.
  {
    const [x, y] = centre(g, start.x, start.y);
    ctx.save();
    ctx.strokeStyle = '#3dffb0';
    ctx.shadowColor = '#3dffb0';
    ctx.shadowBlur = 14;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, g.cell * 0.34, now / 900, now / 900 + Math.PI * 1.55);
    ctx.stroke();
    ctx.restore();
    if (state.explored.has(keyOf(start.x, start.y))) {
      pill(ctx, x, y - g.cell * 0.72, 'START', '#04241a', '#3dffb0');
    }
  }

  drawGate(ctx, g, state);

  if (!state.hasKey && state.explored.has(keyOf(keyCell.x, keyCell.y))) {
    const [x, y] = centre(g, keyCell.x, keyCell.y);
    drawKey(ctx, x, y, g.cell * 0.62, now);
    pill(ctx, x, y - g.cell * 0.78, '🗝 KEY', '#1a1200', '#ffc84d');
  } else if (!state.hasKey && state.peek.has(keyOf(keyCell.x, keyCell.y))) {
    const [x, y] = centre(g, keyCell.x, keyCell.y);
    drawKey(ctx, x, y, g.cell * 0.62, now);
  }

  for (const gem of gems) {
    if (gem.taken) continue;
    const k = keyOf(gem.x, gem.y);
    if (!state.explored.has(k) && !state.peek.has(k)) continue;
    const [x, y] = centre(g, gem.x, gem.y);
    drawGem(ctx, x, y, g.cell * 0.3, now);
  }

  drawExitBeacon(ctx, g, state, now);

  for (const s of state.sentries) {
    const k = keyOf(s.x, s.y);
    if (!state.explored.has(k) && !state.peek.has(k)) continue;
    const [x, y] = centre(g, s.px, s.py);
    drawSentry(ctx, x, y, g.cell, now);
  }

  // Sonar ring.
  if (state.sonar) {
    const age = (now - state.sonar.at) / 900;
    if (age < 1) {
      const [x, y] = centre(g, state.sonar.x, state.sonar.y);
      ctx.strokeStyle = `rgba(56,232,255,${0.8 * (1 - age)})`;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(x, y, age * g.cell * 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Particles (gem sparkles, key burst, win confetti).
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(g.ox + (p.x + 0.5) * g.cell, g.oy + (p.y + 0.5) * g.cell, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The Drifter.
  {
    const [x, y] = centre(g, state.player.px, state.player.py);
    const halo = ctx.createRadialGradient(x, y, 2, x, y, g.cell * 1.9);
    halo.addColorStop(0, 'rgba(56,232,255,.5)');
    halo.addColorStop(1, 'rgba(56,232,255,0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(x, y, g.cell * 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.shadowColor = '#38e8ff';
    ctx.shadowBlur = 22;
    const body = ctx.createRadialGradient(
      x - g.cell * 0.1, y - g.cell * 0.12, 2, x, y, g.cell * 0.36);
    body.addColorStop(0, '#ffffff');
    body.addColorStop(0.55, '#aef4ff');
    body.addColorStop(1, '#1899c2');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(x, y, g.cell * 0.33, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Eyes look toward the last move.
    const ex = state.player.faceX * g.cell * 0.09;
    const ey = state.player.faceY * g.cell * 0.09;
    ctx.fillStyle = '#0a1030';
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + ex + side * g.cell * 0.12, y + ey - g.cell * 0.03,
        g.cell * 0.055, 0, Math.PI * 2);
      ctx.fill();
    }
    if (state.hasKey && !state.gateOpen) {
      drawKey(ctx, x + g.cell * 0.42, y - g.cell * 0.42, g.cell * 0.4, now);
    }
  }

  if (state.flash > 0) {
    ctx.fillStyle = `rgba(255,84,112,${state.flash * 0.28})`;
    ctx.fillRect(0, 0, w, h);
  }
}

function drawMinimap(ctx, state) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  const { maze, exit, gate, keyCell, gems } = state.level;
  const pad = 10;
  const cell = Math.min((w - pad * 2) / maze.cols, (h - pad * 2) / maze.rows);
  const ox = (w - cell * maze.cols) / 2;
  const oy = (h - cell * maze.rows) / 2;
  ctx.fillStyle = '#07081a';
  ctx.fillRect(0, 0, w, h);

  for (const c of maze.cells) {
    const k = keyOf(c.x, c.y);
    const x0 = ox + c.x * cell, y0 = oy + c.y * cell;
    if (state.explored.has(k)) {
      ctx.fillStyle = (c.x + c.y) % 2 ? '#27307a' : '#2e3790';
      ctx.fillRect(x0, y0, cell, cell);
    } else if (state.peek.has(k)) {
      ctx.fillStyle = '#161a45';
      ctx.fillRect(x0, y0, cell, cell);
    }
  }
  ctx.strokeStyle = '#57eaff';
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  for (const c of maze.cells) {
    if (!state.explored.has(keyOf(c.x, c.y))) continue;
    const x0 = ox + c.x * cell, y0 = oy + c.y * cell;
    const x1 = x0 + cell, y1 = y0 + cell;
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x1, y0); }
    if (c.walls.s) { ctx.moveTo(x0, y1); ctx.lineTo(x1, y1); }
    if (c.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y1); }
    if (c.walls.e) { ctx.moveTo(x1, y0); ctx.lineTo(x1, y1); }
    ctx.stroke();
  }

  const dot = (cx, cy, r, color) => {
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.arc(ox + (cx + 0.5) * cell, oy + (cy + 0.5) * cell, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
  };
  for (const gem of gems) {
    if (!gem.taken && state.explored.has(keyOf(gem.x, gem.y))) {
      dot(gem.x, gem.y, cell * 0.2, '#ff4fd8');
    }
  }
  if (!state.hasKey && state.explored.has(keyOf(keyCell.x, keyCell.y))) {
    dot(keyCell.x, keyCell.y, cell * 0.3, '#ffc84d');
  }
  if (!state.gateOpen) dot(gate.x, gate.y, cell * 0.3, '#b8860b');
  for (const s of state.sentries) {
    if (state.explored.has(keyOf(s.x, s.y))) dot(s.x, s.y, cell * 0.26, '#ff5470');
  }
  dot(exit.x, exit.y, cell * 0.42, '#ffc84d');
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffc84d';
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', ox + (exit.x + 0.5) * cell,
    oy + (exit.y + 1) * cell + 16);
  dot(state.player.x, state.player.y, cell * 0.34, '#ffffff');
  ctx.strokeStyle = '#38e8ff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(ox + (state.player.x + 0.5) * cell,
    oy + (state.player.y + 0.5) * cell, cell * 0.52, 0, Math.PI * 2);
  ctx.stroke();
}
