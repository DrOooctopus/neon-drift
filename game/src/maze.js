// Maze generation for Neon Drift: seeded recursive-backtracker labyrinths,
// braided with a few loops, plus BFS pathfinding used by the player,
// the sentries, the sonar and the screenshot staging.

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const keyOf = (x, y) => x + ',' + y;

function generateMaze(cols, rows, seed) {
  const rand = mulberry32(seed);
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
  }
  const at = (x, y) => (x < 0 || y < 0 || x >= cols || y >= rows) ? null : cells[y * cols + x];

  // Carve a perfect maze with an iterative depth-first walk.
  const stack = [at(0, 0)];
  stack[0].seen = true;
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const n = at(cur.x + d.dx, cur.y + d.dy);
      return n && !n.seen;
    });
    if (!options.length) { stack.pop(); continue; }
    const d = options[Math.floor(rand() * options.length)];
    const nxt = at(cur.x + d.dx, cur.y + d.dy);
    cur.walls[d.wall] = false;
    nxt.walls[d.opposite] = false;
    nxt.seen = true;
    stack.push(nxt);
  }

  // Braid: knock through a few extra walls so wrong turns loop back
  // instead of always dead-ending. Loops make sentry dodging possible.
  const braids = Math.floor(cols * rows * 0.045);
  for (let i = 0; i < braids; i++) {
    const c = cells[Math.floor(rand() * cells.length)];
    const d = DIRS[Math.floor(rand() * DIRS.length)];
    const n = at(c.x + d.dx, c.y + d.dy);
    if (n) { c.walls[d.wall] = false; n.walls[d.opposite] = false; }
  }
  return { cols, rows, cells, at };
}

function neighbours(maze, cell, blocked) {
  const out = [];
  for (const d of DIRS) {
    if (cell.walls[d.wall]) continue;
    const n = maze.at(cell.x + d.dx, cell.y + d.dy);
    if (n && !(blocked && blocked.has(keyOf(n.x, n.y)))) out.push(n);
  }
  return out;
}

// Breadth-first shortest path; returns an array of cells including both ends.
function findPath(maze, from, to, blocked) {
  if (from.x === to.x && from.y === to.y) return [from];
  const prev = new Map([[keyOf(from.x, from.y), null]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(maze, cur, blocked)) {
      const k = keyOf(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === to.x && n.y === to.y) {
        const path = [n];
        let p = cur;
        while (p) { path.unshift(p); p = prev.get(keyOf(p.x, p.y)); }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

function distances(maze, from, blocked) {
  const dist = new Map([[keyOf(from.x, from.y), 0]]);
  const queue = [from];
  while (queue.length) {
    const cur = queue.shift();
    for (const n of neighbours(maze, cur, blocked)) {
      const k = keyOf(n.x, n.y);
      if (!dist.has(k)) { dist.set(k, dist.get(keyOf(cur.x, cur.y)) + 1); queue.push(n); }
    }
  }
  return dist;
}

// Lay out one level: start, exit, a locked gilded gate on the solution
// route, the sun key hidden in a far branch before the gate, gems in
// dead ends and sentry patrol anchors spread across the maze.
function buildLevel(spec, seed) {
  const maze = generateMaze(spec.cols, spec.rows, seed);
  const start = maze.at(0, spec.rows - 1);
  const exit = maze.at(spec.cols - 1, 0);
  const solution = findPath(maze, start, exit);

  const gateIndex = Math.floor(solution.length * 0.68);
  const gate = solution[gateIndex];
  const gateBlocked = new Set([keyOf(gate.x, gate.y)]);

  // The key sits at the reachable cell farthest from the start that is
  // not on the solution route, so fetching it is a real detour.
  const onSolution = new Set(solution.map((c) => keyOf(c.x, c.y)));
  const dist = distances(maze, start, gateBlocked);
  let keyCell = start, best = -1;
  for (const [k, d] of dist) {
    if (onSolution.has(k)) continue;
    const [x, y] = k.split(',').map(Number);
    const score = d + Math.abs(x - gate.x) + Math.abs(y - gate.y);
    if (score > best) { best = score; keyCell = maze.at(x, y); }
  }

  // Gems reward exploring: half hide in dead ends, half glint in side
  // corridors a short detour off the solution route.
  const rand = mulberry32(seed * 7919 + 13);
  const deadEnds = maze.cells.filter((c) =>
    neighbours(maze, c).length === 1 &&
    c !== start && c !== exit && c !== keyCell &&
    (dist.get(keyOf(c.x, c.y)) ?? 99) > 6);
  deadEnds.sort(() => rand() - 0.5);
  const nearRoute = maze.cells.filter((c) =>
    c !== start && c !== exit && c !== keyCell && c !== gate &&
    (onSolution.has(keyOf(c.x, c.y)) ||
     neighbours(maze, c).some((n) => onSolution.has(keyOf(n.x, n.y)))));
  nearRoute.sort(() => rand() - 0.5);
  const gemCells = [];
  const pools = [nearRoute, deadEnds];
  while (gemCells.length < spec.gems && pools.some((p) => p.length)) {
    for (const pool of pools) {
      const c = pool.shift();
      if (c && !gemCells.includes(c) && gemCells.length < spec.gems) {
        gemCells.push(c);
      }
    }
  }
  const gems = gemCells.map((c) => ({ x: c.x, y: c.y, taken: false }));

  // Sentry anchors: spread out, never on the first stretch of the route.
  const anchors = [];
  const shuffled = [...maze.cells].sort(() => rand() - 0.5);
  for (const c of shuffled) {
    if (anchors.length >= spec.sentries) break;
    const d = distances(maze, start).get(keyOf(c.x, c.y)) ?? 0;
    if (d < 12 || c === gate || c === keyCell || c === exit) continue;
    if (anchors.some((a) => Math.abs(a.x - c.x) + Math.abs(a.y - c.y) < 8)) continue;
    anchors.push(c);
  }

  const parSteps =
    (dist.get(keyOf(keyCell.x, keyCell.y)) ?? 0) +
    (findPath(maze, keyCell, gate)?.length ?? 1) - 1 +
    (findPath(maze, gate, exit)?.length ?? 1) - 1;
  return { maze, start, exit, gate, keyCell, gems, anchors, solution, spec, seed, parSteps };
}
