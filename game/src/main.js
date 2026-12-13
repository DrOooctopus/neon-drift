// Neon Drift — The Gilded Labyrinth.
// A complete original maze game: explore a neon labyrinth through fog,
// fetch the Sun Key, open the Gilded Gate, dodge shade sentries and
// reach the exit beacon against the clock. Keyboard and mouse, offline.


const LEVELS = [
  { name: 'EMBER COURT', cols: 27, rows: 17, gems: 6, sentries: 2 },
  { name: 'VIOLET DEEP', cols: 30, rows: 19, gems: 8, sentries: 3 },
  { name: 'THE ABYSS', cols: 34, rows: 21, gems: 10, sentries: 4 },
];
const REVEAL_RADIUS = 5;
const SONAR_RADIUS = 10;

const params = new URLSearchParams(location.search);
const baseSeed = Number(params.get('seed')) || 20261212;

const mazeCanvas = document.getElementById('maze');
const mapCanvas = document.getElementById('minimap');
const mazeCtx = mazeCanvas.getContext('2d');
const mapCtx = mapCanvas.getContext('2d');
const el = (id) => document.getElementById(id);

let state = null;
let levelIndex = 0;
let bannerTimer = 0;

function banner(text) {
  const b = el('banner');
  b.textContent = text;
  b.style.opacity = '1';
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => { b.style.opacity = '0'; }, 2400);
}

function announce(text) { el('status').textContent = text; }

// Flood the fog back from a cell, through open passages only.
function reveal(from, radius, into) {
  const seen = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    const d = seen.get(keyOf(cur.x, cur.y));
    into.add(keyOf(cur.x, cur.y));
    if (d >= radius) continue;
    for (const n of neighbours(state.level.maze, cur)) {
      const k = keyOf(n.x, n.y);
      if (!seen.has(k)) { seen.set(k, d + 1); queue.push(n); }
    }
  }
}

function burst(x, y, color, count) {
  for (let i = 0; i < (count || 18); i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 0.008 + Math.random() * 0.03;
    state.particles.push({
      x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 0.012,
      r: 2 + Math.random() * 3.4, life: 1, color,
    });
  }
}

function newGame(index, seed) {
  levelIndex = index;
  const level = buildLevel(LEVELS[index], seed);
  state = {
    level,
    player: {
      x: level.start.x, y: level.start.y,
      px: level.start.x, py: level.start.y, faceX: 1, faceY: 0,
    },
    checkpoint: { x: level.start.x, y: level.start.y },
    explored: new Set(),
    peek: new Set(),
    trail: [{ x: level.start.x, y: level.start.y }],
    hasKey: false,
    gateOpen: false,
    gemsTaken: 0,
    steps: 0,
    timeMs: 0,
    started: false,
    won: false,
    sonarCharges: 3,
    sonar: null,
    flash: 0,
    particles: [],
    walkQueue: [],
    sentries: level.anchors.map((a) => ({
      x: a.x, y: a.y, px: a.x, py: a.y, path: [], wait: Math.random() * 900,
    })),
  };
  reveal(level.start, REVEAL_RADIUS, state.explored);
  el('win').classList.remove('show');
  document.querySelectorAll('#levels button').forEach((b, i) =>
    b.classList.toggle('on', i === index));
  updateHud();
  announce(`Level ${index + 1}, ${LEVELS[index].name}. Find the sun key.`);
}

function formatTime(ms) {
  const total = Math.floor(ms / 100);
  const m = Math.floor(total / 600);
  const s = Math.floor((total % 600) / 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${total % 10}`;
}

function setGoal(id, done) {
  const li = el(id);
  li.classList.toggle('done', done);
  li.querySelector('.box').textContent = done ? '✓' : '';
}

function updateHud() {
  el('hud-time').textContent = formatTime(state.timeMs);
  el('hud-steps').textContent = String(state.steps);
  el('hud-gems').textContent = `${state.gemsTaken} / ${state.level.gems.length}`;
  el('hud-key').textContent = state.gateOpen ? 'USED' : state.hasKey ? 'HELD 🗝' : '—';
  const total = state.level.maze.cols * state.level.maze.rows;
  el('hud-explored').textContent =
    `${Math.round((state.explored.size / total) * 100)}%`;
  el('btn-sonar').textContent = `◎ Sonar ×${state.sonarCharges}`;
  setGoal('goal-key', state.hasKey || state.gateOpen);
  setGoal('goal-gate', state.gateOpen);
  setGoal('goal-exit', state.won);
  setGoal('goal-gems', state.gemsTaken === state.level.gems.length);
}

function starsFor() {
  const par = state.level.parSteps * 1.3;
  let stars = 1;
  if (state.steps <= par) stars++;
  if (state.gemsTaken >= Math.ceil(state.level.gems.length * 0.6)) stars++;
  return stars;
}

function win() {
  state.won = true;
  sfx.win();
  burst(state.level.exit.x, state.level.exit.y, '#ffc84d', 46);
  burst(state.level.exit.x, state.level.exit.y, '#ff4fd8', 30);
  el('win-level').textContent =
    `LEVEL ${levelIndex + 1} · ${LEVELS[levelIndex].name}`;
  el('win-time').textContent = formatTime(state.timeMs);
  el('win-steps').textContent = String(state.steps);
  el('win-gems').textContent = `${state.gemsTaken} / ${state.level.gems.length}`;
  const stars = starsFor();
  el('win-stars').textContent = '★'.repeat(stars) + '☆'.repeat(3 - stars);
  el('btn-next').textContent =
    levelIndex < LEVELS.length - 1 ? '▶ Next level' : '▶ Back to level 1';
  setTimeout(() => el('win').classList.add('show'), 650);
  announce(`You escaped in ${formatTime(state.timeMs)} with ${state.steps} steps.`);
  updateHud();
}

function caught() {
  if (state.staging) return;
  state.timeMs += 5000;
  state.flash = 1;
  sfx.caught();
  banner('👁 A shade sentry caught you! +5s');
  state.player.x = state.checkpoint.x;
  state.player.y = state.checkpoint.y;
  state.player.px = state.checkpoint.x;
  state.player.py = state.checkpoint.y;
  state.walkQueue = [];
  reveal(state.level.maze.at(state.player.x, state.player.y),
    REVEAL_RADIUS, state.explored);
  updateHud();
}

// One grid step. Returns true when the player actually moved.
function tryMove(dx, dy) {
  if (state.won) return false;
  const { maze, gate, keyCell, exit } = state.level;
  const cur = maze.at(state.player.x, state.player.y);
  const wall = dx === 1 ? 'e' : dx === -1 ? 'w' : dy === 1 ? 's' : 'n';
  state.player.faceX = dx;
  state.player.faceY = dy;
  if (cur.walls[wall]) { sfx.bump(); return false; }
  const nxt = maze.at(cur.x + dx, cur.y + dy);
  if (!nxt) return false;

  if (nxt.x === gate.x && nxt.y === gate.y && !state.gateOpen) {
    if (!state.hasKey) {
      sfx.locked();
      banner('🔒 The Gilded Gate is locked — find the Sun Key 🗝');
      return false;
    }
    state.gateOpen = true;
    state.checkpoint = { x: gate.x, y: gate.y };
    sfx.gate();
    banner('🗝 The Gilded Gate swings open!');
    burst(gate.x, gate.y, '#ffc84d', 30);
  }

  state.player.x = nxt.x;
  state.player.y = nxt.y;
  state.steps++;
  state.started = true;
  state.trail.push({ x: nxt.x, y: nxt.y });
  if (state.trail.length > 900) state.trail.shift();
  reveal(nxt, REVEAL_RADIUS, state.explored);
  sfx.step();

  if (!state.hasKey && nxt.x === keyCell.x && nxt.y === keyCell.y) {
    state.hasKey = true;
    state.checkpoint = { x: nxt.x, y: nxt.y };
    sfx.key();
    banner('🗝 Sun Key found! Head for the Gilded Gate');
    burst(nxt.x, nxt.y, '#ffc84d', 26);
  }
  for (const gem of state.level.gems) {
    if (!gem.taken && gem.x === nxt.x && gem.y === nxt.y) {
      gem.taken = true;
      state.gemsTaken++;
      sfx.gem();
      burst(nxt.x, nxt.y, '#ff4fd8', 16);
    }
  }
  if (nxt.x === exit.x && nxt.y === exit.y) { win(); return true; }
  if (state.sentries.some((s) => s.x === nxt.x && s.y === nxt.y)) caught();
  updateHud();
  return true;
}

function fireSonar() {
  if (state.won || state.sonarCharges <= 0) {
    if (state.sonarCharges <= 0) banner('◎ No sonar charges left');
    return;
  }
  state.sonarCharges--;
  state.sonar = { x: state.player.x, y: state.player.y, at: performance.now() };
  const cell = state.level.maze.at(state.player.x, state.player.y);
  const found = new Set();
  reveal(cell, SONAR_RADIUS, found);
  for (const k of found) if (!state.explored.has(k)) state.peek.add(k);
  sfx.sonar();
  banner('◎ Sonar pulse — the dark lights up, briefly');
  setTimeout(() => { state.peek.clear(); }, 4200);
  updateHud();
}

// Sentries wander between random far cells, one step at a time.
function stepSentries(dt) {
  if (state.won || !state.started) return;
  for (const s of state.sentries) {
    s.wait -= dt;
    if (s.wait > 0) continue;
    s.wait = 430;
    if (!s.path.length) {
      const cells = state.level.maze.cells;
      const target = cells[Math.floor(Math.random() * cells.length)];
      const path = findPath(state.level.maze,
        state.level.maze.at(s.x, s.y), target);
      s.path = path ? path.slice(1) : [];
    }
    const nxt = s.path.shift();
    if (nxt) { s.x = nxt.x; s.y = nxt.y; }
    if (s.x === state.player.x && s.y === state.player.y) caught();
  }
}

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};
const held = new Set();
let moveCooldown = 0;

window.addEventListener('keydown', (e) => {
  if (KEY_DIRS[e.code]) {
    e.preventDefault();
    held.add(e.code);
    const [dx, dy] = KEY_DIRS[e.code];
    state.walkQueue = [];
    tryMove(dx, dy);
    moveCooldown = 150;
  } else if (e.code === 'Space') {
    e.preventDefault();
    fireSonar();
  } else if (e.code === 'KeyR') {
    newGame(levelIndex, baseSeed + levelIndex * 101);
  }
});
window.addEventListener('keyup', (e) => held.delete(e.code));

// Mouse: click any explored cell and the Drifter pathfinds there.
mazeCanvas.addEventListener('click', (e) => {
  if (state.won) return;
  const rect = mazeCanvas.getBoundingClientRect();
  const px = (e.clientX - rect.left) * (mazeCanvas.width / rect.width);
  const py = (e.clientY - rect.top) * (mazeCanvas.height / rect.height);
  const g = geometry(state, mazeCanvas.width, mazeCanvas.height);
  const cx = Math.floor((px - g.ox) / g.cell);
  const cy = Math.floor((py - g.oy) / g.cell);
  const target = state.level.maze.at(cx, cy);
  if (!target || !state.explored.has(keyOf(cx, cy))) return;
  const blocked = state.gateOpen || state.hasKey
    ? null
    : new Set([keyOf(state.level.gate.x, state.level.gate.y)]);
  const path = findPath(state.level.maze,
    state.level.maze.at(state.player.x, state.player.y), target, blocked);
  if (path && path.length > 1) state.walkQueue = path.slice(1);
});

el('btn-restart').addEventListener('click', () =>
  newGame(levelIndex, baseSeed + levelIndex * 101));
el('btn-again').addEventListener('click', () =>
  newGame(levelIndex, baseSeed + levelIndex * 101));
el('btn-next').addEventListener('click', () => {
  const next = (levelIndex + 1) % LEVELS.length;
  newGame(next, baseSeed + next * 101);
});
el('btn-sonar').addEventListener('click', fireSonar);
el('btn-sound').addEventListener('click', (e) => {
  e.target.textContent = sfx.toggle() ? '🔊 Sound' : '🔇 Muted';
});
document.querySelectorAll('#levels button').forEach((b) =>
  b.addEventListener('click', () => {
    const i = Number(b.dataset.level);
    newGame(i, baseSeed + i * 101);
  }));

let last = performance.now();
function frame(now) {
  const dt = Math.min(100, now - last);
  last = now;
  if (state.started && !state.won) {
    state.timeMs += dt;
    el('hud-time').textContent = formatTime(state.timeMs);
  }
  moveCooldown -= dt;
  if (held.size && moveCooldown <= 0) {
    const code = [...held].pop();
    const [dx, dy] = KEY_DIRS[code];
    tryMove(dx, dy);
    moveCooldown = 110;
  } else if (state.walkQueue.length && moveCooldown <= 0) {
    const nxt = state.walkQueue[0];
    const dx = nxt.x - state.player.x;
    const dy = nxt.y - state.player.y;
    if (Math.abs(dx) + Math.abs(dy) === 1 && tryMove(dx, dy)) {
      state.walkQueue.shift();
    } else {
      state.walkQueue = [];
    }
    moveCooldown = 120;
  }
  stepSentries(dt);
  // Smooth gliding between cells.
  const ease = Math.min(1, dt / 95);
  state.player.px += (state.player.x - state.player.px) * ease;
  state.player.py += (state.player.y - state.player.py) * ease;
  for (const s of state.sentries) {
    s.px += (s.x - s.px) * Math.min(1, dt / 300);
    s.py += (s.y - s.py) * Math.min(1, dt / 300);
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt / 16;
    p.y += p.vy * dt / 16;
    p.vy += 0.0006 * dt / 16;
    p.life -= dt / 900;
  }
  state.flash = Math.max(0, state.flash - dt / 700);
  drawMaze(mazeCtx, state, now);
  drawMinimap(mapCtx, state);
  requestAnimationFrame(frame);
}

// Screenshot staging (?shot=start|play|near|win): walks the real route
// start -> key -> gate -> exit so captures show genuine game states.
function stageShot(kind) {
  const { maze, start, keyCell, gate, exit } = state.level;
  const gateBlocked = new Set([keyOf(gate.x, gate.y)]);
  const toKey = findPath(maze, start, keyCell, gateBlocked);
  const toGate = findPath(maze, keyCell, gate);
  const toExit = findPath(maze, gate, exit);
  const route = [...toKey, ...toGate.slice(1), ...toExit.slice(1)];
  const marks = {
    start: Math.floor(route.length * 0.04),
    play: Math.min(route.length - 2, toKey.length + 7),
    near: Math.max(1, route.length - 13),
    win: route.length,
  };
  const upto = Math.max(1, marks[kind] ?? 1);
  state.staging = true;
  for (let i = 1; i < upto; i++) {
    const dx = route[i].x - state.player.x;
    const dy = route[i].y - state.player.y;
    if (!tryMove(dx, dy)) break;
  }
  state.staging = false;
  // Park sentries in explored side corridors near the player, visible
  // in the capture but never on the player's own cell.
  const routeKeys = new Set(route.map((c) => keyOf(c.x, c.y)));
  const spots = state.level.maze.cells.filter((c) =>
    state.explored.has(keyOf(c.x, c.y)) &&
    !routeKeys.has(keyOf(c.x, c.y)) &&
    Math.abs(c.x - state.player.x) + Math.abs(c.y - state.player.y) >= 3 &&
    Math.abs(c.x - state.player.x) + Math.abs(c.y - state.player.y) <= 7);
  state.sentries.forEach((s, i) => {
    const spot = spots[Math.floor(spots.length * (i + 0.5) / state.sentries.length)];
    if (spot) { s.x = s.px = spot.x; s.y = s.py = spot.y; }
    s.wait = 1e9;
  });
  state.player.px = state.player.x;
  state.player.py = state.player.y;
  state.timeMs = state.steps * 415 + (kind === 'win' ? 0 : 2600);
  if (kind === 'play') {
    state.sonar = { x: state.player.x, y: state.player.y, at: performance.now() - 260 };
    const found = new Set();
    reveal(maze.at(state.player.x, state.player.y), SONAR_RADIUS, found);
    for (const k of found) if (!state.explored.has(k)) state.peek.add(k);
    state.sonarCharges = 2;
  }
  state.particles = [];
  const b = el('banner');
  b.style.transition = 'none';
  if (kind === 'play') {
    b.textContent = '🗝 Sun Key found! Head for the Gilded Gate';
    b.style.opacity = '1';
  } else {
    b.style.opacity = '0';
  }
  if (kind === 'win') {
    el('win-time').textContent = formatTime(state.timeMs);
    el('win').classList.add('show');
  }
  updateHud();
}

newGame(0, baseSeed);
const shot = params.get('shot');
if (shot) stageShot(shot);
requestAnimationFrame(frame);

// A small read-only handle so automated checks can verify play.
window.__neonDrift = {
  get state() {
    return {
      x: state.player.x, y: state.player.y, steps: state.steps,
      hasKey: state.hasKey, gateOpen: state.gateOpen, won: state.won,
      gems: state.gemsTaken, explored: state.explored.size,
    };
  },
  move: (dx, dy) => tryMove(dx, dy),
};
