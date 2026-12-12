// 좀비 미로 탈출 — 3D 1인칭 모바일 게임
import * as THREE from './three.module.min.js';

const $ = (id) => document.getElementById(id);
const T = 3;                 // 타일 한 칸 크기
let GW = 15, GH = 39;         // 전체 격자 (미로 0~14행, 보스 구역 15~26행, 공 좀비 방 28~37행)
const MAZE_N = 7;
// 난이도와 진행 수치는 한곳에서 관리한다.
const DIFFICULTIES = { easy: { name: '쉬움', mult: 1 }, normal: { name: '보통', mult: 1.5 }, hard: { name: '어려움', mult: 3 } };
const MINI = { easy: { memory: .4, seconds: 90 }, normal: { memory: .7, seconds: 60 }, hard: { memory: .9, seconds: 40 } };
const E5 = { floors: 12, seconds: 67, mechaHP: 300, maxZombies: 25, radiationRate: .1, radiationExtra: 9, bossInterval: 8 };
let selectedDifficulty = 'easy', difficulty = 'easy', unlocked = 1, storageOK = true;
try {
  const saved = localStorage.getItem('zm.difficulty');
  if (DIFFICULTIES[saved]) selectedDifficulty = saved;
  const value = localStorage.getItem('zm.unlocked');
  if (value !== null) {
    if (!/^[1-5]$/.test(value)) throw new Error('진행 값 오류');
    unlocked = Number(value);
  }
} catch (_) { unlocked = 1; storageOK = false; }
if (new URLSearchParams(location.search).get('unlock') === '5') unlocked = 5;
const enemyHP = (hp) => hp * DIFFICULTIES[difficulty].mult;
function unlockNext() {
  unlocked = Math.max(unlocked, Math.min(5, EP + 1));
  if (storageOK) { try { localStorage.setItem('zm.unlocked', String(unlocked)); } catch (_) { storageOK = false; } }
  refreshTitle();
}
function refreshTitle() {
  for (let ep = 1; ep <= 5; ep++) {
    const b = $(ep === 1 ? 'start' : 'start' + ep);
    b.disabled = ep > unlocked; b.textContent = (ep > unlocked ? '🔒 ' : '') + ep + '화 시작';
  }
}
let EP = 1;                 // 현재 화 (1~5화)
const WALL_H = 3.4, BIG_H = 8;
const tc = (i) => i * T + T / 2;      // 타일 중심 좌표

// ───────────────────────── 난수 / 격자 ─────────────────────────
let seed = Number(new URLSearchParams(location.search).get('seed')) || (Date.now() & 0xffffff);
function rnd() {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const pick = (a) => a[Math.floor(rnd() * a.length)];

let grid = new Uint8Array(GW * GH).fill(1);   // 0 통로, 1 벽, 2 닫힌 문
const gi = (c, r) => r * GW + c;
const solid = (c, r) => c < 0 || r < 0 || c >= GW || r >= GH || grid[gi(c, r)] !== 0;
const solidAt = (x, z) => solid(Math.floor(x / T), Math.floor(z / T));

// r0행부터 N×N칸 미로를 판다 (재귀 백트래킹)
function carveMaze(N, r0, startCx, loops) {
  const seen = new Uint8Array(N * N);
  const stack = [[startCx, 0]];
  seen[startCx] = 1; grid[gi(2 * startCx + 1, r0 + 1)] = 0;
  while (stack.length) {
    const [cx, cy] = stack[stack.length - 1];
    const opts = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => {
      const nx = cx + dx, ny = cy + dy;
      return nx >= 0 && ny >= 0 && nx < N && ny < N && !seen[ny * N + nx];
    });
    if (!opts.length) { stack.pop(); continue; }
    const [dx, dy] = pick(opts);
    const nx = cx + dx, ny = cy + dy;
    seen[ny * N + nx] = 1;
    grid[gi(2 * cx + 1 + dx, r0 + 2 * cy + 1 + dy)] = 0;
    grid[gi(2 * nx + 1, r0 + 2 * ny + 1)] = 0;
    stack.push([nx, ny]);
  }
  // 길을 조금 더 뚫어 순환로를 만든다 (도망갈 길)
  for (let n = 0, tries = 0; n < loops && tries < 400; tries++) {
    const c = 1 + Math.floor(rnd() * (2 * N - 1)), r = 1 + Math.floor(rnd() * (2 * N - 1));
    if ((c + r) % 2 === 1 && grid[gi(c, r0 + r)] === 1) { grid[gi(c, r0 + r)] = 0; n++; }
  }
}
function openRect(c0, c1, r0, r1) { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) grid[gi(c, r)] = 0; }

function buildGrid() {
  if (EP === 1) { GW = 15; GH = 39; } else if (EP === 2) { GW = 23; GH = 50; } else { GW = 23; GH = 46; }
  grid = new Uint8Array(GW * GH).fill(1);
  distMap = new Int16Array(GW * GH);
  explored = new Uint8Array(GW * GH);
  if (EP === 1) {
    carveMaze(MAZE_N, 0, 3, 9);
    grid[gi(7, 14)] = 2;                                   // 미로 출구 문
    openRect(1, 13, 15, 26);                               // 보스 구역
    for (const c of [6, 7, 8]) grid[gi(c, 27)] = 2;        // 큰 문
    openRect(1, 13, 28, 37);                               // 공 좀비 방
  } else if (EP === 2) {
    openRect(1, 21, 1, 10);                                // 2화 보스 구역
    grid[gi(11, 11)] = 2; grid[gi(11, 12)] = 0;            // 문 → 추격전 미로 입구
    carveMaze(11, 12, 5, 26);                              // 더 큰 미로 (12~34행)
    grid[gi(11, 34)] = 2;                                  // 미로 출구 문
    openRect(1, 21, 35, 48);                               // 좀비 떼 구역
  } else if (EP === 5) {
    openRect(4, 18, 3, 5); openRect(16, 18, 3, 10); openRect(4, 18, 8, 10);
    openRect(1, 21, 14, 44);
  } else {
    openRect(1, 21, 1, 12);                                // 3화: 업그레이드된 공 좀비 방
    for (const c of [10, 11, 12]) grid[gi(c, 13)] = 2;     // 큰 문
    openRect(1, 21, 14, 29);                               // 대전투 구역
    for (const c of [10, 11, 12]) grid[gi(c, 30)] = 2;     // 다 없애면 생기는 문
    openRect(1, 21, 31, 44);                               // 엄청 빠른 좀비 방
  }
}

// 원(반지름 rad)을 벽과 충돌시키며 이동
function moveCircle(p, dx, dz, rad) {
  for (const axis of [0, 1]) {
    if (axis === 0) p.x += dx; else p.z += dz;
    const c0 = Math.floor((p.x - rad) / T), c1 = Math.floor((p.x + rad) / T);
    const r0 = Math.floor((p.z - rad) / T), r1 = Math.floor((p.z + rad) / T);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      if (!solid(c, r)) continue;
      const nx = Math.max(c * T, Math.min(p.x, c * T + T));
      const nz = Math.max(r * T, Math.min(p.z, r * T + T));
      const ex = p.x - nx, ez = p.z - nz, d2 = ex * ex + ez * ez;
      if (d2 >= rad * rad) continue;
      if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (rad - d) / d; p.x += ex * k; p.z += ez * k; }
      else if (axis === 0) p.x -= dx; else p.z -= dz;
    }
  }
}

// (ox,oz)에서 (dx,dz) 방향으로 벽까지의 거리(방향 벡터 단위)
function rayWall(ox, oz, dx, dz, max) {
  let c = Math.floor(ox / T), r = Math.floor(oz / T);
  if (solid(c, r)) return 0;
  const sc = dx > 0 ? 1 : -1, sr = dz > 0 ? 1 : -1;
  const tdx = dx !== 0 ? Math.abs(T / dx) : Infinity, tdz = dz !== 0 ? Math.abs(T / dz) : Infinity;
  let tx = dx !== 0 ? ((dx > 0 ? (c + 1) * T - ox : ox - c * T) / Math.abs(dx)) : Infinity;
  let tz = dz !== 0 ? ((dz > 0 ? (r + 1) * T - oz : oz - r * T) / Math.abs(dz)) : Infinity;
  for (let i = 0; i < 80; i++) {
    let t;
    if (tx < tz) { t = tx; tx += tdx; c += sc; } else { t = tz; tz += tdz; r += sr; }
    if (t > max) return max;
    if (solid(c, r)) return t;
  }
  return max;
}
function los(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, d = Math.hypot(dx, dz);
  if (d < 0.01) return true;
  return rayWall(ax, az, dx / d, dz / d, d) >= d - 0.01;
}
function raySphere(o, d, cx, cy, cz, rad) {
  const lx = cx - o.x, ly = cy - o.y, lz = cz - o.z;
  const tca = lx * d.x + ly * d.y + lz * d.z;
  if (tca < 0) return null;
  const d2 = lx * lx + ly * ly + lz * lz - tca * tca;
  if (d2 > rad * rad) return null;
  return tca - Math.sqrt(rad * rad - d2);
}

// ───────────────────────── 렌더러 / 씬 ─────────────────────────
const canvas = $('view');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
const scene = new THREE.Scene();
const SKY = 0x0b0d1c;
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 3, 30);
const camera = new THREE.PerspectiveCamera(72, 1, 0.05, 140);
camera.rotation.order = 'YXZ';
scene.add(camera);

scene.add(new THREE.AmbientLight(0x9aa4c8, 1.5));
const sun = new THREE.DirectionalLight(0xbfc8ff, 1.1);
sun.position.set(0.4, 1, 0.25);
scene.add(sun);
const lamp = new THREE.PointLight(0xffe2b0, 2.4, 16, 1);
camera.add(lamp);

function resize() {
  const w = innerWidth, h = innerHeight;
  const s = Math.min(1, 340 / Math.min(w, h));   // 낮은 해상도로 그려 픽셀풍 + 모바일 성능 확보
  renderer.setPixelRatio(1);
  renderer.setSize(Math.max(2, Math.floor(w * s)), Math.max(2, Math.floor(h * s)), false);
  camera.aspect = w / h;
  camera.fov = w > h ? 72 : 88;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

// 코드로 그리는 픽셀 텍스처
function pixTex(draw, n = 32) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  draw(cv.getContext('2d'), n);
  const t = new THREE.CanvasTexture(cv);
  t.magFilter = t.minFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const noise = (g, n, base, amp) => {
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const v = (Math.random() - 0.5) * amp;
    g.fillStyle = `rgb(${base[0] + v | 0},${base[1] + v | 0},${base[2] + v | 0})`;
    g.fillRect(x, y, 1, 1);
  }
};
const texBrick = pixTex((g, n) => {
  noise(g, n, [96, 110, 104], 26);
  g.fillStyle = '#2c3431';
  for (let y = 0; y < n; y += 8) {
    g.fillRect(0, y, n, 1);
    for (let x = (y / 8) % 2 ? 0 : 8; x < n; x += 16) g.fillRect(x, y, 1, 8);
  }
  g.fillStyle = 'rgba(70,120,60,.5)';
  for (let i = 0; i < 10; i++) g.fillRect(Math.random() * n | 0, Math.random() * n | 0, 2, 1);
});
const texMetal = pixTex((g, n) => {
  noise(g, n, [84, 92, 118], 14);
  g.fillStyle = '#272b3c'; g.fillRect(0, 0, n, 1); g.fillRect(0, 0, 1, n); g.fillRect(0, 16, n, 1);
  g.fillStyle = '#b9c2e0'; for (const [x, y] of [[3, 3], [28, 3], [3, 13], [28, 13], [3, 19], [28, 19], [3, 29], [28, 29]]) g.fillRect(x, y, 1, 1);
  g.fillStyle = '#c9a53a'; g.fillRect(0, 30, n, 2);
});
texMetal.repeat.set(1, 2.4);
texBrick.repeat.set(2, 2);
const texFloor = pixTex((g, n) => {
  noise(g, n, [70, 70, 78], 20);
  g.fillStyle = '#2a2a31'; g.fillRect(0, 0, n, 1); g.fillRect(0, 0, 1, n); g.fillRect(0, 16, n, 1); g.fillRect(16, 0, 1, n);
});
texFloor.repeat.set(GW * 2, GH * 2);
const texWood = pixTex((g, n) => {
  noise(g, n, [122, 78, 40], 18);
  g.fillStyle = '#3d2410'; g.fillRect(0, 0, n, 1); g.fillRect(0, 0, 1, n); g.fillRect(15, 0, 2, n); g.fillRect(n - 1, 0, 1, n);
  g.fillStyle = '#e8c860'; g.fillRect(12, 15, 2, 3); g.fillRect(18, 15, 2, 3);
}, 32);

const mats = {};
const mat = (color) => mats[color] || (mats[color] = new THREE.MeshLambertMaterial({ color }));
const glow = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: opacity < 1, opacity, fog: opacity === 1 });
const unitBox = new THREE.BoxGeometry(1, 1, 1);
function box(parent, w, h, d, x, y, z, material) {
  const m = new THREE.Mesh(unitBox, typeof material === 'number' ? mat(material) : material);
  m.scale.set(w, h, d); m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ───────────────────────── 월드 만들기 ─────────────────────────
const world = new THREE.Group();
scene.add(world);
let exitDoor, gate, finalDoor, mechaModel, doorCover = null;
const keys = [], closets = [];
let MECHA_PARK = { x: 0, z: 0 }, EXIT_TILES = [], GATE_TILES = [], MAZE = { r0: 0, n: 15 };

function makeExitDoor(c, r) {
  const d = new THREE.Group();
  box(d, T, BIG_H, 0.6, 0, BIG_H / 2, 0, 0x8a1f1f);
  box(d, 0.7, 0.9, 0.8, 0, 1.5, 0, 0xe8c040);
  box(d, T, 0.3, 0.7, 0, 3.2, 0, 0x3a0c0c);
  d.position.set(tc(c), 0, tc(r));
  d.userData = { open: false, y: 0 };
  world.add(d);
  return d;
}
function makeGate(c, r, w) {
  const d = new THREE.Group();
  box(d, T * w, BIG_H, 0.8, 0, BIG_H / 2, 0, 0x3b4a78);
  box(d, 0.3, BIG_H, 0.9, 0, BIG_H / 2, 0, 0xc9a53a);
  box(d, T * w, 0.4, 0.9, 0, 2.2, 0, 0xc9a53a);
  d.position.set(tc(c), 0, tc(r));
  d.userData = { open: false, y: 0 };
  world.add(d);
  return d;
}
// 옷장: 타일 (c,r) 안에서 벽에 붙여 배치
function addCloset(c, r) {
  const side = [[0, -1], [1, 0], [0, 1], [-1, 0]].find(([dx, dz]) => grid[gi(c + dx, r + dz)] === 1);
  if (!side) return;
  const w = new THREE.Group();
  const body = new THREE.Mesh(unitBox, new THREE.MeshLambertMaterial({ map: texWood }));
  body.scale.set(1.5, 2.5, 0.7); body.position.y = 1.25; w.add(body);
  box(w, 1.6, 0.12, 0.8, 0, 2.55, 0, 0x4a2c12);
  w.position.set(tc(c) + side[0] * (T / 2 - 0.4), 0, tc(r) + side[1] * (T / 2 - 0.4));
  w.rotation.y = Math.atan2(-side[0], -side[1]);
  w.userData = { c, r, out: { x: tc(c), z: tc(r) }, yaw: Math.atan2(side[0], side[1]) };
  world.add(w); closets.push(w);
}
function makeMecha() {
  const m = new THREE.Group();
  const steel = 0x5f7fb8, dark = 0x2a3350;
  box(m, 0.9, 2.2, 1.0, -0.8, 1.1, 0, dark); box(m, 0.9, 2.2, 1.0, 0.8, 1.1, 0, dark);
  box(m, 1.1, 0.4, 1.5, -0.8, 0.2, 0.15, steel); box(m, 1.1, 0.4, 1.5, 0.8, 0.2, 0.15, steel);
  box(m, 2.8, 2.0, 1.8, 0, 3.2, 0, steel);
  box(m, 1.6, 0.9, 0.3, 0, 3.6, 0.9, glow(0x7fe0ff));
  box(m, 1.2, 0.8, 1.2, 0, 4.6, 0, dark);
  box(m, 0.7, 0.7, 2.4, -1.85, 3.3, 0.6, dark); box(m, 0.3, 0.3, 0.3, -1.85, 3.3, 1.9, glow(0xff3030));
  box(m, 0.7, 2.2, 0.7, 1.85, 2.6, 0, dark); box(m, 0.9, 0.6, 0.9, 1.85, 1.3, 0.1, 0xc9a53a);
  m.rotation.y = Math.PI;
  world.add(m);
  return m;
}

function buildWorld() {
  world.clear(); keys.length = 0; closets.length = 0;
  buildGrid();

  texFloor.repeat.set(GW * 2, GH * 2);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(GW * T, GH * T), new THREE.MeshLambertMaterial({ map: texFloor }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(GW * T / 2, 0, GH * T / 2);
  world.add(floor);

  // 벽 (인스턴스)
  const tall = (r) => (EP === 5 ? r >= 13 : EP === 1 ? r >= 14 : EP === 2 ? r <= 11 || r >= 34 : true);
  const low = [], high = [];
  for (let r = 0; r < GH; r++) for (let c = 0; c < GW; c++) if (grid[gi(c, r)] === 1) (tall(r) ? high : low).push([c, r]);
  const m4 = new THREE.Matrix4();
  for (const [list, h, tex] of [[low, WALL_H, texBrick], [high, BIG_H, texMetal]]) {
    const wallHeight = EP === 5 ? (h === BIG_H ? 1.4 : h) : h;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(T, wallHeight, T), new THREE.MeshLambertMaterial({ map: tex }), list.length);
    list.forEach(([c, r], i) => { m4.makeTranslation(tc(c), wallHeight / 2, tc(r)); im.setMatrixAt(i, m4); });
    world.add(im);
  }

  // 마지막 문 (1화: 공 좀비를 던진 뒤 생긴다)
  finalDoor = new THREE.Group();
  box(finalDoor, 3.0, 4.6, 0.3, 0, 2.3, 0, 0xf2f2ff);
  box(finalDoor, 2.4, 4.0, 0.34, 0, 2.2, 0, glow(0x9fe8ff));
  box(finalDoor, 0.25, 0.25, 0.5, 0.8, 2.1, 0, 0xe8c040);
  finalDoor.position.set(tc(7), 0, 38 * T - 0.2);
  finalDoor.visible = false; finalDoor.userData = { s: 0 };
  world.add(finalDoor);

  mechaModel = makeMecha();

  if (EP === 1) {
    exitDoor = makeExitDoor(7, 14); EXIT_TILES = [[7, 14]];          // 열쇠 4개 필요
    gate = makeGate(7, 27, 3); GATE_TILES = [[6, 27], [7, 27], [8, 27]];
    MAZE = { r0: 0, n: 15 };
    MECHA_PARK = { x: tc(11), z: tc(17) };
    // 열쇠 4개
    for (const [cx, cy] of [[0, 1], [6, 0], [1, 6], [6, 5]]) {
      const k = new THREE.Group();
      const gold = glow(0xffd23c);
      box(k, 0.36, 0.36, 0.1, 0, 0.3, 0, gold); box(k, 0.16, 0.16, 0.12, 0, 0.3, 0, mat(0x6a4a00));
      box(k, 0.1, 0.5, 0.1, 0, -0.1, 0, gold); box(k, 0.22, 0.08, 0.1, 0.1, -0.3, 0, gold); box(k, 0.16, 0.08, 0.1, 0.08, -0.15, 0, gold);
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 9, 6), glow(0xffe680, 0.22));
      beam.position.y = 3.4; k.add(beam);
      k.position.set(tc(2 * cx + 1), 1.1, tc(2 * cy + 1));
      k.userData = { taken: false, c: 2 * cx + 1, r: 2 * cy + 1 };
      world.add(k); keys.push(k);
    }
    for (const [cx, cy] of [[3, 2], [1, 3], [5, 3], [2, 5], [5, 6], [0, 0]]) addCloset(2 * cx + 1, 2 * cy + 1);
  } else if (EP === 2) {
    gate = makeGate(11, 11, 1); GATE_TILES = [[11, 11]];
    exitDoor = makeExitDoor(11, 34); EXIT_TILES = [[11, 34]];
    MAZE = { r0: 12, n: 23 };
    MECHA_PARK = { x: tc(17), z: tc(38) };
    for (const [cx, cy] of [[5, 1], [2, 2], [8, 2], [0, 4], [4, 4], [10, 4], [7, 5], [2, 7], [5, 7], [9, 7], [0, 9], [6, 9], [3, 10], [9, 10]]) addCloset(2 * cx + 1, 12 + 2 * cy + 1);
  } else if (EP === 5) {
    gate = makeGate(5, 13, 1); GATE_TILES = [];
    exitDoor = makeExitDoor(5, 11); EXIT_TILES = [];
    MECHA_PARK = { x: tc(7), z: tc(16) };
    MAZE = { r0: 0, n: 1 }; mechaModel.scale.setScalar(1.4);
    buildStairDecor(); buildHelicopter();
  } else {
    gate = makeGate(11, 13, 3); GATE_TILES = [[10, 13], [11, 13], [12, 13]];
    exitDoor = makeGate(11, 30, 3); EXIT_TILES = [[10, 30], [11, 30], [12, 30]];
    exitDoor.visible = false;                              // 적을 다 없애기 전에는 그냥 벽으로 보인다
    doorCover = new THREE.Group();
    const wallGeo = new THREE.BoxGeometry(T, BIG_H, T), wallMat = new THREE.MeshLambertMaterial({ map: texMetal });
    for (const c of [10, 11, 12]) { const m = new THREE.Mesh(wallGeo, wallMat); m.position.set(tc(c), BIG_H / 2, tc(30)); doorCover.add(m); }
    world.add(doorCover);
    MAZE = { r0: 0, n: 1 };
    MECHA_PARK = { x: tc(16), z: tc(3) };
    mechaModel.scale.setScalar(1.4);                       // 기존 메카보다 더 큰 메카
  }
  mechaModel.position.set(MECHA_PARK.x, 0, MECHA_PARK.z);
}

// 좀비 모델 (공용): +z 방향을 본다
function makeZombie(skin, cloth, eye) {
  const g = new THREE.Group();
  const u = g.userData;
  u.legL = box(g, 0.26, 0.8, 0.28, -0.17, 0.4, 0, cloth);
  u.legR = box(g, 0.26, 0.8, 0.28, 0.17, 0.4, 0, cloth);
  box(g, 0.7, 0.75, 0.4, 0, 1.15, 0, cloth);
  u.armL = box(g, 0.2, 0.2, 0.75, -0.46, 1.35, 0.35, skin);
  u.armR = box(g, 0.2, 0.2, 0.75, 0.46, 1.35, 0.35, skin);
  box(g, 0.5, 0.5, 0.5, 0, 1.8, 0, skin);
  box(g, 0.1, 0.1, 0.05, -0.12, 1.86, 0.26, glow(eye)); box(g, 0.1, 0.1, 0.05, 0.12, 1.86, 0.26, glow(eye));
  box(g, 0.26, 0.06, 0.05, 0, 1.68, 0.26, 0x301010);
  return g;
}
function walkAnim(g, t, amp = 0.5) {
  const u = g.userData, s = Math.sin(t) * amp;
  u.legL.position.z = s * 0.3; u.legR.position.z = -s * 0.3;
  u.armL.position.y = 1.35 + s * 0.06; u.armR.position.y = 1.35 - s * 0.06;
}

// 손에 든 무기 / 메카 팔 (카메라에 부착)
const gun = new THREE.Group();
box(gun, 0.07, 0.1, 0.34, 0, 0, -0.1, 0x30333c); box(gun, 0.07, 0.16, 0.08, 0, -0.1, 0.03, 0x5a3a1c);
const muzzle = box(gun, 0.14, 0.14, 0.06, 0, 0.01, -0.32, glow(0xfff0a0));
muzzle.visible = false;
gun.position.set(0.2, -0.2, -0.45);
camera.add(gun);

const mechArms = new THREE.Group();
const cannon = new THREE.Group();
box(cannon, 0.45, 0.45, 1.7, 0, 0, 0, 0x2a3350); box(cannon, 0.22, 0.22, 0.2, 0, 0, -0.95, glow(0xff3030));
cannon.position.set(-1.0, -0.75, -1.3);
const hand = new THREE.Group();
box(hand, 0.4, 0.4, 1.5, 0, 0, 0, 0x2a3350);
box(hand, 0.14, 0.5, 0.4, -0.2, 0, -0.9, 0xc9a53a); box(hand, 0.14, 0.5, 0.4, 0.2, 0, -0.9, 0xc9a53a);
hand.position.set(1.0, -0.75, -1.3);
mechArms.add(cannon, hand);
mechArms.visible = false;
camera.add(mechArms);

const laser = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6).rotateX(Math.PI / 2), glow(0xff3838));
laser.visible = false; laser.frustumCulled = false;
scene.add(laser);
const laserHit = new THREE.Mesh(new THREE.SphereGeometry(0.35, 6, 5), glow(0xffd0a0));
laserHit.visible = false;
scene.add(laserHit);

// 파티클
const parts = [];
for (let i = 0; i < 48; i++) {
  const m = new THREE.Mesh(unitBox, new THREE.MeshBasicMaterial({ color: 0xffffff }));
  m.visible = false; scene.add(m);
  parts.push({ m, life: 0, vx: 0, vy: 0, vz: 0 });
}
let partI = 0;
function burst(x, y, z, color, n = 8, speed = 4, size = 0.14) {
  for (let i = 0; i < n; i++) {
    const p = parts[partI++ % parts.length];
    p.m.material.color.setHex(color); p.m.visible = true;
    p.m.position.set(x, y, z); p.m.scale.setScalar(size * (0.6 + Math.random()));
    p.vx = (Math.random() - 0.5) * speed; p.vy = Math.random() * speed; p.vz = (Math.random() - 0.5) * speed;
    p.life = 0.5 + Math.random() * 0.4;
  }
}

// ───────────────────────── 소리 ─────────────────────────
let ac = null;
function tone(freq, dur, type = 'square', vol = 0.12, slide = 0) {
  if (!ac) return;
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq + slide), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(ac.destination); o.start(t); o.stop(t + dur);
}
const sfx = {
  shot: () => { tone(520, 0.09, 'square', 0.12, -400); tone(140, 0.12, 'sawtooth', 0.1, -90); },
  die: () => tone(180, 0.3, 'sawtooth', 0.12, -140),
  groan: () => tone(90, 0.5, 'sawtooth', 0.07, -30),
  key: () => { tone(880, 0.1, 'square', 0.1); setTimeout(() => tone(1320, 0.18, 'square', 0.1), 90); },
  hurt: () => tone(160, 0.25, 'square', 0.16, -100),
  door: () => tone(70, 0.8, 'sawtooth', 0.14, 40),
  no: () => tone(140, 0.15, 'square', 0.1),
  laser: () => tone(900 + Math.random() * 80, 0.09, 'sawtooth', 0.045),
  roar: () => { tone(70, 1.2, 'sawtooth', 0.2, -30); tone(55, 1.2, 'square', 0.12, -20); },
  board: () => { tone(220, 0.15, 'square', 0.1); setTimeout(() => tone(330, 0.15, 'square', 0.1), 120); setTimeout(() => tone(440, 0.25, 'square', 0.1), 240); },
  throwS: () => tone(300, 0.7, 'sawtooth', 0.14, 900),
  boom: () => tone(90, 0.7, 'sawtooth', 0.2, -60),
  win: () => [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.3, 'square', 0.12), i * 160)),
};

// ───────────────────────── 게임 상태 ─────────────────────────
const P = { x: 0, z: 0, yaw: Math.PI, pitch: 0, eye: 1.6, hp: 100, max: 100, regen: 0, inv: 0, hideT: 0, keys: 0, hidden: null, inMecha: false, hurtCd: 0, bob: 0 };
const S = { stage: 'title', running: false, time: 0, fireCd: 0, cine: null, msgT: 0, flags: {}, shake: 0, toSpawn: 0, hitCd: 0, bossCd: 0, area: { c0: 1, c1: 21, r0: 36, r1: 48 } };
let zombies = [], bosses = [], boss = null, ballZ = null, balls = [], chaser = null, fz = null, gz = null, cy = null;   // boss = 체력바에 표시 중인 보스
let distMap = new Int16Array(GW * GH);
let explored = new Uint8Array(GW * GH);
let distT = 0;

const OBJ = {
  maze: () => P.keys < 4 ? `열쇠를 찾아라 (${P.keys}/4)` : '출구의 빨간 문으로 가서 탈출하라!',
  boss: () => P.inMecha ? '레이저로 가장 센 좀비를 쓰러뜨려라!' : '메카 로봇에 타라!',
  gate: () => '큰 문을 열어라',
  ball: () => '공 던지는 좀비에게 다가가 잡아 던져라!',
  final: () => '새로 생긴 문으로 들어가라',
  e2boss: () => '레이저에도 버티는 좀비를 쓰러뜨려라!',
  e2gate: () => '문을 열어라',
  chase: () => '쫓아오는 좀비를 피해 미로 출구(초록 표시)로 도망쳐라!',
  horde1: () => (P.inMecha ? '' : '메카에 타라! ') + `좀비 떼를 없애라 (남은 좀비 ${hordeLeft()})`,
  horde2: () => (P.inMecha ? '' : '메카에 타라! ') + `남은 좀비 ${hordeLeft()}마리` + (bosses.some((b) => !b.dead) ? ' + 조금 더 센 좀비' : ''),
  e3ball: () => P.inMecha ? '레이저로 공 던지는 좀비를 없애라!' : '더 큰 메카 로봇에 타라!',
  e3gate: () => '문을 열어라',
  e3war: () => `남은 적: 좀비 ${hordeLeft()} · 센 좀비 ${bosses.filter((b) => !b.dead).length}`,
  e3door: () => '새로 생긴 문을 열어라',
  e3fast: () => !fz ? '' : fz.state === 'dizzy' ? '다가가서 손으로 땅에 꽂아라!' : fz.phase === 1 ? '엄청 빠른 좀비를 레이저로 약하게 만들어라!' : '불가사리를 피하며 레이저로 끝내라!',
  e4gun: () => '레이저로 총 쏘는 좀비를 없애라!',
  e4gate: () => '문 앞에서 그냥 열거나 보상 도전을 골라라',
  e4cy: () => !cy ? '' : cy.state === 'flying' ? '' : '레이저로 공격하고, 가까이 오면 집게로 날려라!',
  e4door: () => '새로 생긴 문을 열어라',
  e5stairs: () => `아파트 ${S.floor || 1}F → ${E5.floors}F · 계단 끝으로 가라`,
  e5roof: () => `옥상 생존 · 남은 시간 ${Math.ceil(S.roofLeft)}초`,
  e5rescue: () => S.landing > 0 ? '구조 헬기가 착륙하는 중…' : '헬기에 타라!',
  e5ending: () => '탈출…?',
  win: () => '',
};
const hordeLeft = () => zombies.filter((z) => !z.dead).length + S.toSpawn;

function say(text, sec = 2.6) {
  const m = $('msg'); m.textContent = text; m.classList.add('show'); S.msgT = sec;
}
function once(flag, text, sec) { if (!S.flags[flag]) { S.flags[flag] = 1; say(text, sec); } }

function hurt(n, bossDamage = true) {
  if (!S.running || S.stage === 'e5rescue' || S.stage === 'e5ending') return;
  if (S.stage === 'win' || S.cine || P.hp <= 0 || P.inv > 0) return;
  if (EP === 5 && S.stage === 'e5roof' && bossDamage) {
    if (S.roofBossCd > 0) return;
    S.roofBossCd = 1;
  }
  n = Math.round(n * DIFFICULTIES[difficulty].mult);
  if (S.stage === 'e2boss' && P.hp - n <= 0 && !S.flags.stand) {
    // 2화 보스전: 딱 한 번, 쓰러지기 직전에 버틴다
    S.flags.stand = 1; P.hp = 1; P.inv = 2.5;
    say('아슬아슬하다! 조금만 더 버텨라!', 2.5);
  } else P.hp = Math.max(0, P.hp - n);
  P.regen = 0;      // 피해를 입으면 회복 시간을 처음부터 다시 센다
  $('hurt').style.opacity = 0.9; S.shake = 0.25;
  sfx.hurt();
  if (navigator.vibrate) navigator.vibrate(60);
  if (P.hp <= 0) {
    S.running = false; fireHeld = false; stick.id = null; stick.x = stick.y = 0;
    $('stickbase').classList.add('hidden');
    $('dead').classList.remove('hidden');
  }
}

function spawnZombie(far = 8) {
  let c, r, tries = 0;
  const pc = Math.floor(P.x / T), pr = Math.floor(P.z / T);
  do {
    c = 2 * Math.floor(rnd() * MAZE_N) + 1; r = 2 * Math.floor(rnd() * MAZE_N) + 1;
  } while (Math.abs(c - pc) + Math.abs(r - pr) < far && ++tries < 60);
  const g = makeZombie(0x7fbf5a, pick([0x3d5a8a, 0x7a4a3a, 0x555566, 0x8a7a3a]), 0xff3020);
  g.position.set(tc(c), 0, tc(r));
  world.add(g);
  return { g, x: tc(c), z: tc(r), tx: tc(c), tz: tc(r), pc: c, pr: r, aware: 0, think: rnd(), atk: 0, dead: 0, ph: rnd() * 6, respawn: 0 };
}
function resetZombies() {
  zombies.forEach((z) => world.remove(z.g));
  zombies = [];
  for (let i = 0; i < 7; i++) zombies.push(spawnZombie(7));
}
function clearBalls() { balls.forEach((b) => scene.remove(b.m)); balls = []; }

function setMecha(on) {
  P.inMecha = on;
  mechaModel.visible = !on;
  mechArms.visible = on; gun.visible = !on;
  $('cockpit').classList.toggle('hidden', !on);
  $('fire').textContent = on ? '레이저' : '발사';
  if (EP >= 3) { P.max = on ? (EP === 5 ? E5.mechaHP : 300) : 100; P.hp = P.max; }      // 3화부터 나오는 더 큰 메카: 탑승 중 체력 300
  mechArms.scale.setScalar(EP >= 3 ? 1.35 : 1);
}

const BOSS = {
  ep1: { name: '가장 센 좀비', skin: 0x6a3a8a, cloth: 0x3a1030, eye: 0xffe000, scale: 3.2, c: 7, r: 24, sp: 3.0, dm: 10, df: 25, lz: 15 },
  armor: { name: '레이저에도 버티는 좀비', skin: 0x9aa3ad, cloth: 0x3c444e, eye: 0xff2020, scale: 3.4, c: 11, r: 9, sp: 5.0, dm: 12, df: 30, lz: 5.4 },
  strong: { name: '조금 더 센 좀비', skin: 0x4a9a8a, cloth: 0x1a3a4a, eye: 0xff8000, scale: 2.3, c: 11, r: 47, sp: 3.2, dm: 8, df: 20, lz: 10 },
};
function clearBosses() { bosses.forEach((b) => world.remove(b.g)); bosses = []; boss = null; }
function focusBoss(b) {
  boss = b;
  $('bossname').textContent = b.k.name;
  $('bossbar').style.width = Math.max(0, b.hp / b.max * 100) + '%';
  $('bosswrap').classList.remove('hidden');
}
function spawnBoss(kind = 'ep1', c, r, add = false) {
  if (!add) clearBosses();
  const k = BOSS[kind];
  const g = makeZombie(k.skin, k.cloth, k.eye);
  box(g, 0.12, 0.3, 0.12, -0.2, 2.2, 0, 0xe8e0c0); box(g, 0.12, 0.3, 0.12, 0.2, 2.2, 0, 0xe8e0c0);
  g.scale.setScalar(k.scale);
  const x = tc(c ?? k.c), z = tc(r ?? k.r);
  g.position.set(x, 0, z);
  world.add(g);
  const b = { g, x, z, hp: enemyHP(100), max: enemyHP(100), atk: 1.5 + rnd(), wind: 0, dead: 0, ph: 0, k, s: k.scale / 3.2 };
  bosses.push(b);
  focusBoss(b);
  return b;
}

// 3화: 엄청 빠른 좀비 (1단계 체력 50 → 땅에 꽂힌 뒤 2페이지 체력 118)
function spawnFz(phase = 1, x = tc(11), z = tc(42)) {
  if (fz) world.remove(fz.g);
  const g = makeZombie(0xf2f2f2, 0xd02020, 0x20ffff);
  g.scale.setScalar(1.8);
  g.position.set(x, 0, z);
  world.add(g);
  const hp = enemyHP(phase === 1 ? 50 : 118);
  fz = { g, x, z, phase, hp, max: hp, state: phase === 1 ? 'run' : 'p2', atk: 1.5, back: 0, ph: 0, cd: 1.6, lz: phase === 1 ? 6 : 8, dir: 1, dirT: 3 };
  boss = null;
  $('bossname').textContent = phase === 1 ? '엄청 빠른 좀비' : '엄청 빠른 좀비 · 2페이지';
  $('bossbar').style.width = '100%';
  $('bosswrap').classList.remove('hidden');
}

// 4화: 총 쏘는 좀비 (더 센 메카의 레이저로 없어진다)
function spawnGunZ() {
  if (gz) world.remove(gz.g);
  const g = makeZombie(0x6f9a4a, 0x2f3a24, 0xff3020);
  box(g, 0.14, 0.2, 0.75, 0.46, 1.45, 0.75, 0x202228);          // 손에 든 총
  box(g, 0.5, 0.14, 0.5, 0, 2.1, 0, 0x2f3a24);                    // 모자
  g.scale.setScalar(1.6);
  g.position.set(tc(11), 0, tc(10));
  world.add(g);
  gz = { g, x: tc(11), z: tc(10), hp: enemyHP(40), max: enemyHP(40), cd: 2, ph: 0, dir: 1, dirT: 2, flash: 0, dead: 0 };
}
const bulletGeo = new THREE.BoxGeometry(0.16, 0.16, 0.5);
function updateGunZ(dt) {
  const e = gz;
  if (!e) return;
  if (e.dead) {
    e.dead += dt;
    const k = Math.min(1, e.dead / 0.4);
    e.g.rotation.x = -k * Math.PI / 2; e.g.position.y = k * 0.4;
    return;
  }
  const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
  e.dirT -= dt;
  if (e.dirT <= 0) { e.dirT = 1.2 + rnd() * 2; e.dir = -e.dir; }
  // 옆으로 움직이며 거리를 둔다
  const radial = d > 16 ? 1 : d < 10 ? -1 : 0;
  moveCircle(e, ((dx / d) * radial * 3 - (dz / d) * 4.5 * e.dir) * dt, ((dz / d) * radial * 3 + (dx / d) * 4.5 * e.dir) * dt, 0.5);
  e.ph += dt * 10; walkAnim(e.g, e.ph);
  e.g.rotation.y = Math.atan2(dx, dz);
  e.g.position.set(e.x, 0, e.z);
  e.cd -= dt;
  if (e.cd <= 0 && los(e.x, e.z, P.x, P.z)) {
    e.cd = 1.5;                                                     // 1.5초마다 한 발, 10 데미지
    const m = new THREE.Mesh(bulletGeo, glow(0xffe060));
    const oy = 2.3, ty = P.eye - 1.0, ddx = P.x - e.x, ddy = ty - oy, ddz = P.z - e.z, dd = Math.hypot(ddx, ddy, ddz) || 1, sp = 24;
    m.position.set(e.x, oy, e.z); m.lookAt(P.x, ty, P.z); scene.add(m);
    balls.push({ m, vx: ddx / dd * sp, vy: ddy / dd * sp, vz: ddz / dd * sp, life: 3, dmg: 10, spin: false });
    burst(e.x + (dx / d) * 1.2, oy, e.z + (dz / d) * 1.2, 0xffe060, 3, 2, 0.1);
    tone(900, 0.07, 'square', 0.07, -600);
  }
}
function killGunZ() {
  gz.hp = 0; gz.dead = 0.001;
  sfx.die(); S.shake = 0.3;
  burst(gz.x, 2, gz.z, 0x6fd04a, 16, 6);
  clearBalls();
  if (EP === 5) return;
  setStage('e4gate');
  say('총 쏘는 좀비를 없앴다! 문을 열자', 3);
}

// 4화: 사이보그 좀비. 가까우면 주먹(20), 멀면 파이어 캐논(35), 죽을 때 폭발(30)
function spawnCyborg() {
  if (cy) world.remove(cy.g);
  const g = makeZombie(0x9aa6b2, 0x3a4250, 0xff2a2a);
  box(g, 0.74, 0.5, 0.44, 0, 1.25, 0.03, 0x606b7a);                // 가슴 장갑
  box(g, 0.2, 0.1, 0.05, 0, 1.3, 0.26, glow(0x40e0ff));
  box(g, 0.3, 0.3, 0.9, -0.5, 1.35, 0.4, 0x2a2f38);                 // 팔에 달린 파이어 캐논
  box(g, 0.2, 0.2, 0.1, -0.5, 1.35, 0.88, glow(0xff7a20));
  box(g, 0.32, 0.32, 0.32, 0.5, 1.35, 0.75, 0x9aa6b2);              // 주먹
  g.scale.setScalar(2.2);
  g.position.set(tc(11), 0, tc(25));
  world.add(g);
  cy = { g, x: tc(11), z: tc(25), y: 0, hp: enemyHP(150) * (EP === 4 && S.flags.memoryReward ? .5 : 1), max: enemyHP(150), state: 'walk', atk: 1.5, wind: 0, cd: 2.5, aim: 0, ph: 0, vx: 0, vy: 0, vz: 0, stun: 0 };
  $('bossname').textContent = '사이보그 좀비';
  $('bossbar').style.width = (cy.hp / cy.max * 100) + '%';
  $('bosswrap').classList.remove('hidden');
}
const fireGeo = new THREE.SphereGeometry(0.55, 8, 6);
function explodeCyborg() {
  const e = cy;
  e.state = 'dead';
  sfx.boom(); tone(50, 1.2, 'sawtooth', 0.22, -20); S.shake = 1;
  burst(e.x, 2.5, e.z, 0xff7a20, 40, 12, 0.35); burst(e.x, 2, e.z, 0xffe060, 20, 8, 0.25);
  world.remove(e.g);
  clearBalls();
  if (Math.hypot(P.x - e.x, P.z - e.z) < 8) hurt(30);              // 폭발에 휘말리면 30
  if (P.hp <= 0) return;
  $('bosswrap').classList.add('hidden');
  if (EP === 5) return;
  setStage('e4door');
  doorCover.visible = false; exitDoor.visible = true; exitDoor.userData.y = -BIG_H;
  sfx.key();
  say(Math.hypot(P.x - e.x, P.z - e.z) < 8 ? '폭발에 휘말렸다! 그래도 쓰러뜨렸다. 문이 생겼다!' : '사이보그 좀비가 폭발했다! 문이 생겼다!', 3.4);
}
function updateCyborg(dt) {
  const e = cy;
  if (!e || e.state === 'dead' || e.state === 'held') return;
  $('bossbar').style.width = Math.max(0, e.hp / e.max * 100) + '%';
  if (e.state === 'flying') {
    // 집게로 날린 뒤: 날아가다 떨어진다
    e.vy -= 22 * dt;
    const nx = e.x + e.vx * dt, nz = e.z + e.vz * dt;
    if (!solidAt(nx, nz)) { e.x = nx; e.z = nz; } else { e.vx *= -0.3; e.vz *= -0.3; }
    e.y += e.vy * dt;
    e.g.rotation.x += dt * 8;
    if (e.y <= 0) {
      e.y = 0; e.g.rotation.set(0, e.g.rotation.y, 0);
      e.hp -= 50;                                                   // 바닥에 떨어지며 큰 피해
      sfx.boom(); S.shake = 0.5;
      burst(e.x, 0.4, e.z, 0x8a8a9a, 20, 7, 0.25);
      if (e.hp <= 0) { e.hp = 0; explodeCyborg(); return; }
      e.state = 'walk'; e.stun = 1.3;
    }
    e.g.position.set(e.x, e.y, e.z);
    return;
  }
  const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
  e.g.rotation.y = Math.atan2(dx, dz);
  e.stun -= dt; e.atk -= dt; e.cd -= dt;
  const u = e.g.userData;
  if (e.stun > 0) {
    e.g.rotation.z = Math.sin(e.stun * 14) * 0.15;
  } else if (e.wind > 0) {
    // 주먹 휘두르기
    e.wind -= dt;
    u.armR.position.z = 0.35 + Math.sin((0.5 - e.wind) * Math.PI * 2) * 0.4;
    if (e.wind <= 0) {
      u.armR.position.z = 0.35;
      S.shake = 0.3; sfx.boom();
      if (d < 7) hurt(20);
    }
  } else if (e.aim > 0) {
    // 파이어 캐논 조준
    e.aim -= dt;
    if (e.aim <= 0) {
      const m = new THREE.Mesh(fireGeo, glow(0xff6a10));
      const oy = 3, ty = P.eye - 1.2, ddx = P.x - e.x, ddy = ty - oy, ddz = P.z - e.z, dd = Math.hypot(ddx, ddy, ddz) || 1, sp = 14;
      m.position.set(e.x, oy, e.z); scene.add(m);
      balls.push({ m, vx: ddx / dd * sp, vy: ddy / dd * sp, vz: ddz / dd * sp, life: 5, dmg: 35, fire: true });
      tone(160, 0.5, 'sawtooth', 0.14, -100);
    }
  } else if (d < 5.5 && e.atk <= 0) {
    e.wind = 0.5; e.atk = 1.6;
  } else if (d > 9 && e.cd <= 0 && los(e.x, e.z, P.x, P.z)) {
    e.aim = 0.5; e.cd = 3.2;
    say('파이어 캐논! 피해라!', 1.2);
  } else if (d > 4.5) {
    moveCircle(e, dx / d * 3.4 * dt, dz / d * 3.4 * dt, 1.0);
    e.ph += dt * 7; walkAnim(e.g, e.ph);
  }
  if (e.stun <= 0) e.g.rotation.z = 0;
  e.g.position.set(e.x, 0, e.z);
}

// 3화: 문을 열면 나타나는 적들
function spawnWar() {
  startHorde(15, { c0: 1, c1: 21, r0: 19, r1: 29 });
  clearBosses();
  spawnBoss('strong', 4, 27, true); spawnBoss('strong', 11, 28, true); spawnBoss('strong', 18, 27, true);
  spawnBoss('armor', 7, 24, true); spawnBoss('ep1', 15, 24, true);
  boss = null; $('bosswrap').classList.add('hidden');
}

// 2화: 추격전에서 쫓아오는 좀비 (총으로 죽지 않는다)
function spawnChaser() {
  if (chaser) world.remove(chaser.g);
  const g = makeZombie(0xb02828, 0x1a1a1a, 0xffff40);
  g.scale.setScalar(1.5);
  g.position.set(tc(11), 0, tc(2));
  g.visible = false;
  world.add(g);
  chaser = { g, x: tc(11), z: tc(2), tx: tc(11), tz: tc(2), pc: 11, pr: 2, delay: 2.5, stun: 0, lost: 0, atk: 0, ph: 0, think: 0 };
}

// 2화: 좀비 떼
function spawnHordeZombie() {
  let x, z, tries = 0;
  const a = S.area;
  do { x = tc(a.c0 + Math.floor(rnd() * (a.c1 - a.c0 + 1))); z = tc(a.r0 + Math.floor(rnd() * (a.r1 - a.r0 + 1))); } while (Math.hypot(x - P.x, z - P.z) < 15 && ++tries < 40);
  const radiation = EP === 5 && S.stage === 'e5roof' && rnd() < E5.radiationRate;
  const g = makeZombie(radiation ? glow(0xb3ff38) : 0x7fbf5a, pick([0x3d5a8a, 0x7a4a3a, 0x555566, 0x8a7a3a]), radiation ? 0x80ff20 : 0xff3020);
  g.position.set(x, 0, z);
  world.add(g);
  zombies.push({ g, x, z, radiation, dead: 0, atk: rnd(), ph: rnd() * 6, respawn: 1e9, sp: 2.3 + rnd() * 1.2, ox: (rnd() - 0.5) * 2.4, oz: (rnd() - 0.5) * 2.4, aware: 0 });
}
const HORDE_MAX = 25;      // 한 번에 화면에 나오는 좀비 수
function startHorde(total, area = { c0: 1, c1: 21, r0: 36, r1: 48 }) {
  S.area = area;
  zombies.forEach((z) => world.remove(z.g));
  zombies = [];
  S.toSpawn = total;
  while (S.toSpawn > 0 && zombies.length < (EP === 5 ? E5.maxZombies : HORDE_MAX)) { spawnHordeZombie(); S.toSpawn--; }
}
function killZombie(z) {
  z.dead = 0.001;
  z.respawn = S.stage === 'maze' ? 22 + rnd() * 10 : 1e9;
  sfx.die(); burst(z.x, 1.3, z.z, 0x6fd04a, 10);
}

function spawnBallZ(up = false) {
  if (ballZ) world.remove(ballZ.g);
  const g = up ? makeZombie(0x9a50e0, 0x30104a, 0xffe040) : makeZombie(0xe0a030, 0x9a3a10, 0x40ffff);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), mat(0xff4040));
  ball.position.set(0.46, 1.45, 0.8); g.add(ball);
  const scale = up ? 2.4 : 1.7, cx = up ? tc(11) : tc(7), z = up ? tc(10) : tc(35);
  g.scale.setScalar(scale);
  g.position.set(cx, 0, z);
  world.add(g);
  // up = 3화의 업그레이드된 공 좀비: 공 데미지 20, 더 센 메카의 레이저로 죽는다
  ballZ = { g, x: cx, z, cx, amp: up ? 16 : 9, s: scale / 1.7, cd: up ? 2.5 : 1.2, ph: 0, state: 'alive', vx: 0, vy: 0, vz: 0, dmg: up ? 20 : 10, hp: up ? enemyHP(60) : null, max: up ? enemyHP(60) : null };
}

function setDoor(door, tiles, open) {
  door.userData.open = open;
  for (const [c, r] of tiles) grid[gi(c, r)] = open ? 0 : 2;
}

function setStage(st) {
  S.stage = st;
  saveProgress();
  const mazeLike = st === 'maze' || st === 'chase';
  scene.fog.far = mazeLike ? 30 : 70;
  scene.fog.near = mazeLike ? 3 : 8;
  $('minimap').classList.toggle('hidden', !mazeLike);
  $('bosswrap').classList.toggle('hidden', !(st === 'boss' || st === 'e2boss' || st === 'horde2' || st === 'e3fast' || st === 'e4cy'));
  $('keys').classList.toggle('hidden', EP !== 1);
}

// 구간 처음 상태로 되돌린다 (체력 0이 됐을 때 / 구간 시작)
function startStage(st) {
  setStage(st);
  P.max = 100; P.hp = 100; P.regen = 0; P.inv = 0; P.hideT = 0; P.hidden = null; P.hurtCd = 1; P.pitch = 0;
  S.cine = null; S.fireCd = 0;
  clearBalls();
  $('closet').classList.add('hidden');
  laser.visible = laserHit.visible = false;
  if (st === 'maze') {
    P.x = tc(7); P.z = tc(1);
    // 시작할 때 뚫린 길 쪽을 바라본다
    P.yaw = !solid(7, 2) ? Math.PI : !solid(8, 1) ? -Math.PI / 2 : Math.PI / 2;
    setMecha(false);
    resetZombies();
  } else if (st === 'boss') {
    P.x = tc(7); P.z = tc(15) + 1; P.yaw = Math.PI;
    setMecha(false);
    mechaModel.position.set(MECHA_PARK.x, 0, MECHA_PARK.z);
    setDoor(exitDoor, EXIT_TILES, false);
    spawnBoss();
  } else if (st === 'ball' || st === 'gate') {
    P.x = tc(7); P.z = tc(25); P.yaw = Math.PI;
    setMecha(true);
    if (st === 'ball') spawnBallZ();
  } else if (st === 'e2boss' || st === 'e2gate') {
    P.x = tc(11); P.z = tc(2); P.yaw = Math.PI;
    setMecha(true);
    setDoor(gate, GATE_TILES, false);
    delete S.flags.stand;
    if (st === 'e2boss') spawnBoss('armor');
  } else if (st === 'chase') {
    P.x = tc(11); P.z = tc(10); P.yaw = Math.PI;
    setMecha(false); mechaModel.visible = false;
    setDoor(gate, GATE_TILES, true); setDoor(exitDoor, EXIT_TILES, false);
    spawnChaser();
  } else if (st === 'horde1' || st === 'horde2') {
    P.x = tc(11); P.z = tc(35) + 1.5; P.yaw = Math.PI;
    setDoor(exitDoor, EXIT_TILES, false);
    mechaModel.position.set(MECHA_PARK.x, 0, MECHA_PARK.z);
    setMecha(st === 'horde2');          // 2차 좀비 떼는 메카에 탄 채로 다시 시작
    startHorde(st === 'horde1' ? 25 : 50);
    if (st === 'horde2') spawnBoss('strong');
  } else if (st === 'e3ball' || st === 'e3gate') {
    P.x = tc(11); P.z = tc(2); P.yaw = Math.PI;
    mechaModel.position.set(MECHA_PARK.x, 0, MECHA_PARK.z);
    setMecha(false);
    setDoor(gate, GATE_TILES, false);
    if (st === 'e3ball') spawnBallZ(true);
  } else if (st === 'e3war' || st === 'e3door') {
    P.x = tc(11); P.z = tc(15); P.yaw = Math.PI;
    setMecha(true);
    setDoor(gate, GATE_TILES, true); setDoor(exitDoor, EXIT_TILES, false);
    exitDoor.visible = false; doorCover.visible = true;
    if (st === 'e3war') spawnWar();
  } else if (st === 'e3fast') {
    P.x = tc(11); P.z = tc(32); P.yaw = Math.PI;
    setMecha(true);
    setDoor(exitDoor, EXIT_TILES, true);
    exitDoor.visible = true; doorCover.visible = false;
    clearBosses(); zombies.forEach((z) => world.remove(z.g)); zombies = [];
    spawnFz(S.flags.fz2 ? 2 : 1);          // 2페이지까지 갔다면 2페이지부터 다시
  } else if (st === 'e4gun' || st === 'e4gate') {
    P.x = tc(11); P.z = tc(2); P.yaw = Math.PI;
    mechaModel.visible = false;
    setMecha(true);
    setDoor(gate, GATE_TILES, false); setDoor(exitDoor, EXIT_TILES, false);
    exitDoor.visible = false; doorCover.visible = true;
    if (st === 'e4gun') spawnGunZ();
  } else if (st === 'e4cy' || st === 'e4door') {
    P.x = tc(11); P.z = tc(11); P.yaw = Math.PI;
    mechaModel.visible = false;
    setMecha(true);
    if (gz) { world.remove(gz.g); gz = null; }
    setDoor(gate, GATE_TILES, true); setDoor(exitDoor, EXIT_TILES, false);
    exitDoor.visible = false; doorCover.visible = true;
    spawnCyborg();
  } else if (st === 'e5stairs' || st === 'e5roof') {
    startEpisode5Stage(st);
  }
}

function newGame(ep = 1, resume = false) {
  if (ep < 1 || ep > unlocked) return;
  EP = ep; difficulty = selectedDifficulty;
  for (const id of ['fire', 'cross', 'topleft', 'stickhint', 'pausebtn']) $(id).classList.remove('hidden');   // 5화 엔딩에서 숨긴 조작 UI 복구
  buildWorld();
  zombies = []; bosses = []; boss = null; ballZ = null; chaser = null; fz = null; gz = null; cy = null;
  closeOverlays();
  S.floor = 1; S.roofLeft = E5.seconds; S.endingBeat = null;
  P.keys = 0; S.time = 0; S.flags = {}; S.toSpawn = 0;
  $('fade').style.background = '#fff'; $('fade').style.opacity = 0;
  startStage(['maze', 'e2boss', 'e3ball', 'e4gun', 'e5stairs'][ep - 1]);
  S.running = true;
  if (!resume) openEpisodeIntro();
  say(['열쇠 4개를 찾아 탈출하라!', '레이저를 맞아도 죽지 않는 좀비가 나타났다!', '공 던지는 좀비가 업그레이드돼서 돌아왔다! 더 큰 메카에 타라!', '총 쏘는 좀비가 나타났다! 더 센 메카의 레이저로 없애라!', '계단을 올라 옥상으로 가라!'][ep - 1], 3.4);
}

// ───────────────────────── 입력 ─────────────────────────
const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
const looks = new Map();
let fireHeld = false, actionFn = null;
const keysDown = {};

function lookBy(dx, dy, k = 0.0052) {
  if (S.stage === 'e5ending' || !S.running) return;
  P.yaw -= dx * k;
  P.pitch = Math.max(-1.2, Math.min(1.2, P.pitch - dy * k));
}
const hud = $('hud');
hud.addEventListener('pointerdown', (e) => {
  if (!S.running) return;
  e.preventDefault();
  if (e.pointerType === 'mouse') {
    if (e.target.id === 'act') return;
    if (document.pointerLockElement !== canvas) canvas.requestPointerLock?.();
    fireHeld = true;
    return;
  }
  if (e.target.id === 'act') return;
  if (e.target.id === 'fire') {
    fireHeld = true; $('fire').classList.add('down');
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY, fire: true });   // 발사 버튼을 누른 채로도 조준 가능
    return;
  }
  if (stick.id === null && e.clientX < innerWidth * 0.45) {
    stick.id = e.pointerId; stick.ox = e.clientX; stick.oy = e.clientY; stick.x = stick.y = 0;
    const b = $('stickbase'); b.classList.remove('hidden'); b.style.left = e.clientX + 'px'; b.style.top = e.clientY + 'px';
    $('stickknob').style.transform = '';
    $('stickhint').classList.add('hidden');
  } else {
    looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
  }
});
addEventListener('pointermove', (e) => {
  if (e.pointerType === 'mouse') {
    if (document.pointerLockElement === canvas) lookBy(e.movementX, e.movementY, 0.0026);
    return;
  }
  if (e.pointerId === stick.id) {
    let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy;
    const d = Math.hypot(dx, dy), R = 50;
    if (d > R) { dx *= R / d; dy *= R / d; }
    stick.x = dx / R; stick.y = dy / R;
    $('stickknob').style.transform = `translate(${dx}px,${dy}px)`;
  } else if (looks.has(e.pointerId)) {
    const l = looks.get(e.pointerId);
    if (S.running) lookBy(e.clientX - l.x, e.clientY - l.y);
    l.x = e.clientX; l.y = e.clientY;
  }
});
function pointerEnd(e) {
  if (e.pointerType === 'mouse') { fireHeld = false; return; }
  if (e.pointerId === stick.id) {
    stick.id = null; stick.x = stick.y = 0; $('stickbase').classList.add('hidden');
  }
  const l = looks.get(e.pointerId);
  if (l) {
    if (l.fire) { fireHeld = false; $('fire').classList.remove('down'); }
    looks.delete(e.pointerId);
  }
}
addEventListener('pointerup', pointerEnd);
addEventListener('pointercancel', pointerEnd);
$('act').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (S.running && actionFn) actionFn(); });
addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('keydown', (e) => {
  keysDown[e.code] = true;
  if ((e.code === 'KeyE' || e.code === 'Space') && S.running && actionFn && !e.repeat) actionFn();
});
addEventListener('keyup', (e) => { keysDown[e.code] = false; });
document.addEventListener('visibilitychange', () => {
  last = performance.now();
  if (document.hidden && S.running && !S.cine && S.stage !== 'win') openPause();
});

function begin() {
  if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) { /* 소리 없이 진행 */ } }
  ac?.resume?.();
  const el = document.documentElement;
  try { el.requestFullscreen?.({ navigationUI: 'hide' })?.then(() => screen.orientation?.lock?.('landscape')?.catch(() => {}))?.catch(() => {}); } catch (_) { /* 전체화면 미지원 */ }
  for (const id of ['title', 'dead', 'win']) $(id).classList.add('hidden');
  $('hud').classList.remove('hidden');
}
$('start').addEventListener('click', () => { begin(); newGame(1); });
$('start2').addEventListener('click', () => { begin(); newGame(2); });
$('start3').addEventListener('click', () => { begin(); newGame(3); });
$('start4').addEventListener('click', () => { begin(); newGame(4); });
$('start5').addEventListener('click', () => { begin(); newGame(5); });
$('difficulty').value = selectedDifficulty;
$('difficulty').addEventListener('change', (e) => {
  selectedDifficulty = e.target.value;
  try { localStorage.setItem('zm.difficulty', selectedDifficulty); } catch (_) { /* 세션 선택 유지 */ }
});
$('home').addEventListener('click', () => {
  closeOverlays(); S.running = false; S.cine = null;
  $('win').classList.add('hidden'); $('hud').classList.add('hidden'); $('title').classList.remove('hidden'); refreshTitle(); refreshContinue();
});
refreshTitle();
$('again').addEventListener('click', () => { begin(); newGame(EP); });
$('next').addEventListener('click', () => { begin(); newGame(EP + 1); });
$('retry').addEventListener('click', () => {
  begin();
  startStage({ gate: 'ball', final: 'ball', e2gate: 'e2boss', e3gate: 'e3ball', e3door: 'e3war', e4gate: 'e4gun', e4door: 'e4cy', e4mem: 'e4gate', e4hidden: 'e4gate', e5rescue: 'e5roof', e5ending: 'e5roof' }[S.stage] || S.stage);
  S.running = true;
});

// ───────────────────────── 행동(파란 버튼) ─────────────────────────
function findAction() {
  if (S.cine) return null;
  if (EP === 5) return findEpisode5Action();
  if (P.hidden) return ['나가기', () => {
    P.x = P.hidden.userData.out.x; P.z = P.hidden.userData.out.z; P.hidden = null;
    $('closet').classList.add('hidden');
  }];
  const near = (x, z, d) => Math.hypot(P.x - x, P.z - z) < d;
  if (S.stage === 'maze' || S.stage === 'chase') {
    for (const w of closets) if (near(w.position.x, w.position.z, 1.9)) return ['옷장에\n숨기', () => {
      P.hidden = w; P.yaw = w.userData.yaw; P.pitch = 0;
      $('closet').classList.remove('hidden');
      zombies.forEach((z) => { z.aware = 0; });
      once('hide', '숨었다! 좀비가 찾지 못한다', 2.2);
    }];
    if (!exitDoor.userData.open && near(exitDoor.position.x, exitDoor.position.z, 3.2)) return ['문 열기', () => {
      if (S.stage === 'maze' && P.keys < 4) { sfx.no(); say(`열쇠가 부족해! (${P.keys}/4)`); return; }
      setDoor(exitDoor, EXIT_TILES, true); sfx.door(); say('문이 열렸다!');
    }];
  }
  if ((S.stage === 'boss' || S.stage === 'horde1' || S.stage === 'horde2' || S.stage === 'e3ball') && !P.inMecha && mechaModel.visible && near(mechaModel.position.x, mechaModel.position.z, 4.2)) return ['메카\n탑승', () => {
    P.x = mechaModel.position.x; P.z = mechaModel.position.z;
    setMecha(true); sfx.board();
    say('메카 탑승! 레이저 버튼으로 공격!', 2.6);
  }];
  if (S.stage === 'e2gate' && near(gate.position.x, gate.position.z, 6.5)) return ['문 열기', () => {
    setDoor(gate, GATE_TILES, true); sfx.door();
    burst(P.x, 2.5, P.z, 0x7fe0ff, 30, 8, 0.3);       // 문을 열면 메카가 사라진다
    setMecha(false); mechaModel.visible = false;
    clearBosses();
    P.hp = P.max;
    setStage('chase'); spawnChaser();
    say('문을 열자 메카가 사라졌다! 더 큰 미로로 도망쳐라!', 3.6);
  }];
  if (S.stage === 'e3gate' && near(gate.position.x, gate.position.z, 7.5)) return ['문 열기', () => {
    setDoor(gate, GATE_TILES, true); sfx.door();
    P.hp = P.max;
    setStage('e3war'); spawnWar();
    sfx.roar(); S.shake = 0.5;
    say('좀비 15마리, 조금 더 센 좀비 3마리, 레이저에 버티는 좀비, 가장 센 좀비가 나타났다!', 4.5);
  }];
  if (S.stage === 'e3door' && near(exitDoor.position.x, exitDoor.position.z, 7.5)) return ['문 열기', () => {
    setDoor(exitDoor, EXIT_TILES, true); sfx.door();
    P.hp = P.max;
    setStage('e3fast'); spawnFz(1);
    sfx.roar(); S.shake = 0.5;
    say('엄청 빠른 좀비가 나타났다!', 3);
  }];
  if (S.stage === 'e3fast' && fz?.state === 'dizzy' && near(fz.x, fz.z, 8)) return ['땅에\n꽂기', () => {
    S.cine = { type: 'slam', t: 0 }; fz.state = 'held';
    clearBalls(); laser.visible = laserHit.visible = false;
  }];
  if (S.stage === 'e4gate' && near(gate.position.x, gate.position.z, 7.5)) return ['문 열기', () => {
    sfx.door();
    openGateChoice();
  }];
  if (S.stage === 'e4cy' && cy && (cy.state === 'walk') && near(cy.x, cy.z, 7.5)) return ['집게로\n날리기', () => {
    S.cine = { type: 'clamp', t: 0 }; cy.state = 'held'; cy.wind = 0; cy.aim = 0;
    clearBalls(); laser.visible = laserHit.visible = false;
  }];
  if (S.stage === 'e4door' && near(exitDoor.position.x, exitDoor.position.z, 7.5)) return ['문 열기', () => {
    setDoor(exitDoor, EXIT_TILES, true); sfx.door();
    finishEpisode();
  }];
  if (S.stage === 'gate' && near(tc(7), tc(27), 6.5)) return ['문 열기', () => {
    setDoor(gate, GATE_TILES, true); sfx.door();
    P.hp = P.max;
    setStage('ball'); spawnBallZ();
    say('공 던지는 좀비가 나타났다! 공에 맞으면 체력이 1/10씩 줄어든다', 3.6);
  }];
  if (S.stage === 'ball' && ballZ?.state === 'alive' && near(ballZ.x, ballZ.z, 6.5)) return ['잡아\n던지기', () => {
    S.cine = { type: 'throw', t: 0 }; ballZ.state = 'grabbed';
    clearBalls(); laser.visible = laserHit.visible = false;
  }];
  if (S.stage === 'final' && near(finalDoor.position.x, finalDoor.position.z, 6)) return ['문으로\n들어가기', () => {
    S.cine = { type: 'end', t: 0 };
    setStage('win');
    $('fade').style.opacity = 1; sfx.win();
  }];
  return null;
}

// ───────────────────────── 전투 ─────────────────────────
const vDir = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
function aimRay() {
  camera.getWorldDirection(vDir);
  vA.copy(camera.position);
  let t = rayWall(vA.x, vA.z, vDir.x, vDir.z, 90);
  if (vDir.y < -0.001) t = Math.min(t, -vA.y / vDir.y);
  return t;
}

function shootPistol() {
  S.fireCd = 0.3;
  sfx.shot();
  muzzle.visible = true; gun.position.z = -0.38; gun.rotation.x = 0.18;
  setTimeout(() => { muzzle.visible = false; }, 60);
  const wallT = aimRay();
  let best = null, bestT = wallT;
  for (const z of zombies) {
    if (z.dead) continue;
    const t = Math.min(raySphere(vA, vDir, z.x, 1.0, z.z, 0.72) ?? 1e9, raySphere(vA, vDir, z.x, 1.75, z.z, 0.48) ?? 1e9);
    if (t < bestT) { bestT = t; best = z; }
  }
  // 총소리를 들은 가까운 좀비들이 몰려온다
  for (const z of zombies) if (!z.dead && !P.hidden && Math.hypot(z.x - P.x, z.z - P.z) < 13) z.aware = Math.max(z.aware, 3);
  if (chaser && chaser.delay <= 0) {
    const t = Math.min(raySphere(vA, vDir, chaser.x, 1.5, chaser.z, 1.0) ?? 1e9, raySphere(vA, vDir, chaser.x, 2.6, chaser.z, 0.7) ?? 1e9);
    if (t < bestT) {
      chaser.stun = 0.7;                       // 죽지는 않고 잠깐 멈칫할 뿐
      burst(chaser.x, 2, chaser.z, 0xb02828, 5, 3);
      once('nokill', '총을 쏴도 죽지 않는다! 도망쳐서 옷장에 숨어라!', 2.6);
      return;
    }
  }
  if (best) { killZombie(best); return; }
  if (bosses.some((b) => !b.dead && raySphere(vA, vDir, b.x, 3 * b.s, b.z, 2.2 * b.s) !== null)) {
    burst(vA.x + vDir.x * 3, vA.y + vDir.y * 3, vA.z + vDir.z * 3, 0xaaaaaa, 3, 2);
    say('권총이 통하지 않는다! 메카 로봇에 타라!', 2.4);
    return;
  }
  vB.copy(vA).addScaledVector(vDir, bestT - 0.05);
  burst(vB.x, vB.y, vB.z, 0xcccccc, 3, 2, 0.08);
}

function fireLaser(dt) {
  let t = aimRay();
  let target = null, bHit = null, zHit = null;
  for (const b of bosses) {
    if (b.dead) continue;
    const tb = Math.min(raySphere(vA, vDir, b.x, 2.6 * b.s, b.z, 2.1 * b.s) ?? 1e9, raySphere(vA, vDir, b.x, 5.2 * b.s, b.z, 1.5 * b.s) ?? 1e9);
    if (tb < t) { t = tb; target = 'boss'; bHit = b; }
  }
  for (const z of zombies) {
    if (z.dead) continue;
    const tz = Math.min(raySphere(vA, vDir, z.x, 1.0, z.z, 0.95) ?? 1e9, raySphere(vA, vDir, z.x, 1.75, z.z, 0.7) ?? 1e9);
    if (tz < t) { t = tz; target = 'zombie'; zHit = z; }
  }
  if (ballZ?.state === 'alive') {
    const tb = raySphere(vA, vDir, ballZ.x, 1.7 * ballZ.s, ballZ.z, 1.6 * ballZ.s);
    if (tb !== null && tb < t) { t = tb; target = 'ball'; }
  }
  if (gz && !gz.dead) {
    const tb = Math.min(raySphere(vA, vDir, gz.x, 1.6, gz.z, 1.2) ?? 1e9, raySphere(vA, vDir, gz.x, 2.9, gz.z, 0.9) ?? 1e9);
    if (tb < t) { t = tb; target = 'gz'; }
  }
  if (cy && (cy.state === 'walk')) {
    const tb = Math.min(raySphere(vA, vDir, cy.x, 2.2, cy.z, 1.7) ?? 1e9, raySphere(vA, vDir, cy.x, 4, cy.z, 1.2) ?? 1e9);
    if (tb < t) { t = tb; target = 'cy'; }
  }
  if (fz && (fz.state === 'run' || fz.state === 'p2' || fz.state === 'dizzy')) {
    const tb = Math.min(raySphere(vA, vDir, fz.x, 1.6, fz.z, 1.5) ?? 1e9, raySphere(vA, vDir, fz.x, 3.1, fz.z, 1.1) ?? 1e9);
    if (tb < t) { t = tb; target = 'fz'; }
  }
  const mult = EP >= 3 ? 3 : 1;          // 3화의 더 센 메카는 레이저도 더 세다
  vB.copy(vA).addScaledVector(vDir, t);
  cannon.getWorldPosition(vA);
  laser.position.copy(vA).lerp(vB, 0.5);
  laser.lookAt(vB);
  const thick = EP >= 3 ? 2.2 : 1;
  laser.scale.set(thick * (1 + Math.random() * 0.5), thick * (1 + Math.random() * 0.5), vA.distanceTo(vB));
  laser.visible = true;
  laserHit.position.copy(vB); laserHit.scale.setScalar(thick * (0.7 + Math.random() * 0.6)); laserHit.visible = true;
  if (Math.random() < 0.5) sfx.laser();
  if (target === 'zombie') killZombie(zHit);
  else if (target === 'boss') {
    bHit.hp -= bHit.k.lz * mult * dt;
    if (boss !== bHit) focusBoss(bHit);
    if (S.stage === 'e2boss') once('armor', '레이저를 맞아도 쓰러지지 않는다! 계속 쏴라!', 2.8);
    if (Math.random() < 0.4) burst(vB.x, vB.y, vB.z, 0xc040ff, 2, 5);
    if (bHit.hp <= 0) killBoss(bHit);
  } else if (target === 'ball') {
    if (Math.random() < 0.4) burst(vB.x, vB.y, vB.z, 0x40ffff, 2, 5);
    if (ballZ.hp === null) once('shield', '레이저가 튕겨 나간다! 가까이 가서 손으로 잡아 던져라!', 3.2);
    else if ((ballZ.hp -= 14 * mult * dt) <= 0) {
      sfx.boom(); S.shake = 0.5;
      burst(ballZ.x, 2.5, ballZ.z, 0x9a50e0, 30, 9, 0.3);
      world.remove(ballZ.g); ballZ = null; clearBalls();
      if (EP !== 5) setStage('e3gate');
      say(EP === 5 ? '공 던지는 좀비를 없앴다! 계속 버텨라!' : '공 던지는 좀비를 없앴다! 문을 열자', 3.2);
    }
  } else if (target === 'gz') {
    gz.hp -= 30 * mult * dt;
    if (Math.random() < 0.4) burst(vB.x, vB.y, vB.z, 0x6fd04a, 2, 5);
    if (gz.hp <= 0) killGunZ();
  } else if (target === 'cy') {
    cy.hp -= 8 * mult * dt;
    if (Math.random() < 0.4) burst(vB.x, vB.y, vB.z, 0x9aa6b2, 2, 5);
    if (cy.hp <= 0) { cy.hp = 0; explodeCyborg(); }
  } else if (target === 'fz' && fz.state !== 'dizzy') {
    fz.hp -= fz.lz * mult * dt;
    if (Math.random() < 0.4) burst(vB.x, vB.y, vB.z, 0x20ffff, 2, 5);
  }
}

function killBoss(b) {
  b.hp = 0; b.dead = 0.001;
  sfx.boom(); S.shake = 0.6;
  burst(b.x, 3 * b.s, b.z, 0xc040ff, 30, 9, 0.3);
  if (S.stage === 'boss') {
    P.hp = P.max;
    setStage('gate');
    say('가장 센 좀비를 쓰러뜨렸다! 큰 문을 열자', 3.5);
  } else if (S.stage === 'e2boss') {
    setStage('e2gate');
    say('겨우 이겼다…! 문을 열자', 3.5);
  } else {
    if (boss === b) { boss = null; $('bosswrap').classList.add('hidden'); }
    say(b.k.name + '를 쓰러뜨렸다!', 2.2);
  }
}

// ───────────────────────── 갱신 ─────────────────────────
function updateDistMap(maxRow = 15) {
  distMap.fill(-1);
  const pc = Math.floor(P.x / T), pr = Math.min(maxRow, Math.floor(P.z / T));
  if (solid(pc, pr)) return;
  const q = [gi(pc, pr)];
  distMap[q[0]] = 0;
  for (let h = 0; h < q.length; h++) {
    const i = q[h], c = i % GW, r = (i / GW) | 0;
    for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nc = c + dc, nr = r + dr;
      if (nr > maxRow || solid(nc, nr)) continue;
      const j = gi(nc, nr);
      if (distMap[j] < 0) { distMap[j] = distMap[i] + 1; q.push(j); }
    }
  }
}

function updateZombies(dt) {
  distT -= dt;
  if (distT <= 0) { distT = 0.3; updateDistMap(); }
  for (const z of zombies) {
    if (z.dead) {
      z.dead += dt;
      z.g.rotation.x = -Math.min(1, z.dead / 0.35) * Math.PI / 2;
      z.g.position.y = Math.min(1, z.dead / 0.35) * 0.25;
      if (z.dead > 1.2) z.g.visible = false;
      if (z.dead > z.respawn) {         // 시간이 지나면 멀리서 새 좀비가 나타난다
        world.remove(z.g);
        Object.assign(z, spawnZombie(9));
      }
      continue;
    }
    const dx = P.x - z.x, dz = P.z - z.z, d = Math.hypot(dx, dz);
    const sees = !P.hidden && d < 16 && los(z.x, z.z, P.x, P.z);
    if (sees) { if (z.aware <= 0) sfx.groan(); z.aware = 5; }
    else z.aware = Math.max(0, z.aware - dt);
    if (P.hidden) z.aware = 0;

    const c = Math.floor(z.x / T), r = Math.floor(z.z / T);
    z.think -= dt;
    const arrived = Math.hypot(z.tx - z.x, z.tz - z.z) < 0.12;
    if (z.aware > 0 && sees && d < 4.5) { z.tx = P.x; z.tz = P.z; }
    else if (arrived || (z.aware > 0 && z.think <= 0)) {
      z.think = 0.45;
      const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => [c + dc, r + dr]).filter(([nc, nr]) => nr <= 15 && !solid(nc, nr));
      let next = null;
      if (z.aware > 0 && distMap[gi(c, r)] > 0) {
        next = nb.reduce((b, n) => (distMap[gi(n[0], n[1])] >= 0 && (!b || distMap[gi(n[0], n[1])] < distMap[gi(b[0], b[1])]) ? n : b), null);
      } else if (arrived) {
        const fwd = nb.filter(([nc, nr]) => nc !== z.pc || nr !== z.pr);
        next = fwd.length ? pick(fwd) : nb[0];
      }
      if (next) { z.pc = c; z.pr = r; z.tx = tc(next[0]); z.tz = tc(next[1]); }
    }
    const mx = z.tx - z.x, mz = z.tz - z.z, md = Math.hypot(mx, mz);
    if (md > 0.05) {
      const sp = (z.aware > 0 ? 3.1 : 1.5) * dt, k = Math.min(1, sp / md);
      moveCircle(z, mx * k, mz * k, 0.35);
      z.g.rotation.y = Math.atan2(mx, mz);
      z.ph += dt * (z.aware > 0 ? 11 : 6);
      walkAnim(z.g, z.ph);
    }
    z.g.position.set(z.x, 0, z.z);
    z.atk -= dt;
    if (!P.hidden && d < 1.15 && z.atk <= 0) { z.atk = 1.1; hurt(4); }
  }
}

function updateChaser(dt) {
  const e = chaser;
  if (!e) return;
  if (e.delay > 0) {
    e.delay -= dt;
    if (e.delay <= 0) { e.g.visible = true; sfx.roar(); say('뒤에서 좀비가 쫓아온다! 도망쳐!', 2.6); }
    return;
  }
  const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz);
  const sees = !P.hidden && d < 18 && los(e.x, e.z, P.x, P.z);
  // 옷장에 숨으면 놓친다. 나온 뒤에도 눈에 띄기 전까지는 헤맨다
  if (P.hidden) { P.hideT += dt; if (P.hideT > 1.2) e.lost = 9; }
  else {
    P.hideT = 0;
    if (e.lost > 0) { e.lost -= dt; if (sees && d < 12) { e.lost = 0; sfx.groan(); } }
  }
  const chasing = !P.hidden && e.lost <= 0;
  distT -= dt;
  if (distT <= 0) { distT = 0.25; updateDistMap(GH); }
  const c = Math.floor(e.x / T), r = Math.floor(e.z / T);
  e.think -= dt;
  const arrived = Math.hypot(e.tx - e.x, e.tz - e.z) < 0.12;
  if (chasing && sees && d < 4.5) { e.tx = P.x; e.tz = P.z; }
  else if (arrived || (chasing && e.think <= 0)) {
    e.think = 0.3;
    const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dc, dr]) => [c + dc, r + dr]).filter(([nc, nr]) => !solid(nc, nr));
    let next = null;
    if (chasing && distMap[gi(c, r)] > 0) {
      next = nb.reduce((b, n) => (distMap[gi(n[0], n[1])] >= 0 && (!b || distMap[gi(n[0], n[1])] < distMap[gi(b[0], b[1])]) ? n : b), null);
    } else if (arrived) {
      const fwd = nb.filter(([nc, nr]) => nc !== e.pc || nr !== e.pr);
      next = fwd.length ? pick(fwd) : nb[0];
    }
    if (next) { e.pc = c; e.pr = r; e.tx = tc(next[0]); e.tz = tc(next[1]); }
  }
  e.stun -= dt;
  const mx = e.tx - e.x, mz = e.tz - e.z, md = Math.hypot(mx, mz);
  if (e.stun <= 0 && md > 0.05) {
    const sp = (chasing ? 4.1 : 2.2) * dt, k = Math.min(1, sp / md);
    moveCircle(e, mx * k, mz * k, 0.45);
    e.g.rotation.y = Math.atan2(mx, mz);
    e.ph += dt * (chasing ? 12 : 6);
    walkAnim(e.g, e.ph);
  }
  e.g.position.set(e.x, 0, e.z);
  e.atk -= dt;
  if (!P.hidden && d < 1.4 && e.atk <= 0) { e.atk = 1.2; hurt(25); }
}

function updateHorde(dt) {
  S.hitCd -= dt;
  let alive = 0;
  for (const z of zombies) {
    if (z.dead) {
      z.dead += dt;
      z.g.rotation.x = -Math.min(1, z.dead / 0.35) * Math.PI / 2;
      z.g.position.y = Math.min(1, z.dead / 0.35) * 0.25;
      if (z.dead > 1) { world.remove(z.g); z.gone = true; }
      continue;
    }
    alive++;
    const dx = P.x + z.ox - z.x, dz = P.z + z.oz - z.z, d = Math.hypot(dx, dz);
    if (d > 0.3) {
      moveCircle(z, dx / d * z.sp * dt, dz / d * z.sp * dt, 0.35);
      z.g.rotation.y = Math.atan2(dx, dz);
      z.ph += dt * 10; walkAnim(z.g, z.ph);
    }
    z.g.position.set(z.x, 0, z.z);
    z.atk -= dt;
    if (Math.hypot(P.x - z.x, P.z - z.z) < (P.inMecha ? 2.2 : 1.2) && z.atk <= 0 && S.hitCd <= 0) { z.atk = 1.1; S.hitCd = EP >= 3 ? 0.5 : 0.25; hurt(z.radiation ? 4 + E5.radiationExtra : 4, false); }
  }
  zombies = zombies.filter((z) => !z.gone);
  while (S.toSpawn > 0 && alive < (EP === 5 ? E5.maxZombies : HORDE_MAX)) { spawnHordeZombie(); S.toSpawn--; alive++; }
  if (alive > 0 || S.toSpawn > 0 || S.cine) return;
  if (S.stage === 'horde1') {
    P.hp = P.max;
    setStage('horde2'); startHorde(50); spawnBoss('strong');
    sfx.roar(); S.shake = 0.5;
    say('좀비 50마리와 조금 더 센 좀비가 나타났다!', 3.6);
  } else if (S.stage === 'horde2' && bosses.every((b) => b.dead)) {
    S.cine = { type: 'end', t: 0 };
    setStage('win');
    $('fade').style.opacity = 1; sfx.win();
  } else if (S.stage === 'e3war' && bosses.every((b) => b.dead)) {
    P.hp = P.max;
    setStage('e3door');
    doorCover.visible = false; exitDoor.visible = true; exitDoor.userData.y = -BIG_H;   // 문이 바닥에서 솟아오른다
    sfx.key(); S.shake = 0.4;
    say('다 없앴다! 문이 생겼다!', 3.2);
  }
}

function updateOneBoss(b, dt) {
  if (!b) return;
  if (b.dead) {
    b.dead += dt;
    const k = Math.min(1, b.dead / 0.9);
    b.g.rotation.x = -k * Math.PI / 2; b.g.position.y = k * 0.8 * b.s;
    return;
  }
  if (b === boss) $('bossbar').style.width = Math.max(0, b.hp / b.max * 100) + '%';
  const dx = P.x - b.x, dz = P.z - b.z, d = Math.hypot(dx, dz);
  const reach = (P.inMecha ? 4.6 : 3.4) * b.s;
  b.atk -= dt;
  if (b.wind > 0) {
    b.wind -= dt;
    b.g.userData.armL.position.y = b.g.userData.armR.position.y = 1.35 + Math.sin((0.5 - b.wind) * Math.PI * 2) * 0.5;
    if (b.wind <= 0) {
      S.shake = 0.3; sfx.boom();
      if (d < reach + 0.8 && S.bossCd <= 0) { S.bossCd = bosses.length > 1 ? 1.0 : 0; hurt(P.inMecha ? b.k.dm : b.k.df); }
    }
  } else if (d < reach && b.atk <= 0) { b.wind = 0.5; b.atk = 1.7; }
  else if (d > reach * 0.7) {
    const sp = b.k.sp * (b.hp < b.max / 2 ? 1.25 : 1) * dt;
    moveCircle(b, dx / d * sp, dz / d * sp, 1.3 * b.s);
    b.ph += dt * 6; walkAnim(b.g, b.ph);
  }
  b.g.rotation.y = Math.atan2(dx, dz);
  b.g.position.set(b.x, 0, b.z);
}
function updateBoss(dt) { S.bossCd -= dt; for (const b of bosses) updateOneBoss(b, dt); }

const ballGeo = new THREE.SphereGeometry(0.42, 8, 6);
function updateBallZ(dt) {
  if (ballZ?.state === 'alive') {
    ballZ.ph += dt;
    ballZ.x = ballZ.cx + Math.sin(ballZ.ph * 0.7) * ballZ.amp;
    const dx = P.x - ballZ.x, dz = P.z - ballZ.z;
    ballZ.g.rotation.y = Math.atan2(dx, dz);
    ballZ.g.position.set(ballZ.x, 0, ballZ.z);
    walkAnim(ballZ.g, ballZ.ph * 6);
    ballZ.cd -= dt;
    ballZ.g.userData.armR.position.y = 1.35 + (ballZ.cd < 0.3 ? 0.4 : 0);
    if (ballZ.cd <= 0) {
      ballZ.cd = 1.5;
      const m = new THREE.Mesh(ballGeo, mat(0xff4040));
      const ox = ballZ.x, oy = 2.6 * ballZ.s, oz = ballZ.z;
      const ty = P.eye - 0.5, ddx = P.x - ox, ddy = ty - oy, ddz = P.z - oz, dd = Math.hypot(ddx, ddy, ddz) || 1, sp = 15;
      m.position.set(ox, oy, oz); scene.add(m);
      balls.push({ m, vx: ddx / dd * sp, vy: ddy / dd * sp, vz: ddz / dd * sp, life: 5, dmg: ballZ.dmg });
      tone(400, 0.12, 'square', 0.06, 200);
    }
  }
  for (let i = balls.length - 1; i >= 0; i--) {
    const b = balls[i], p = b.m.position;
    p.x += b.vx * dt; p.y += b.vy * dt; p.z += b.vz * dt; b.life -= dt;
    if (b.spin !== false) b.m.rotation.x += dt * 9;
    if (b.fire && Math.random() < 0.5) burst(p.x, p.y, p.z, 0xff9a30, 1, 1, 0.18);
    const hitR = P.inMecha ? (EP >= 3 ? 2.2 : 1.7) : 0.7, cy = P.inMecha ? P.eye - 1.2 : P.eye - 0.6;
    const hit = Math.hypot(p.x - P.x, p.z - P.z) < hitR && Math.abs(p.y - cy) < (P.inMecha ? 2.6 : 1.1);
    if (hit) { hurt(b.dmg); burst(p.x, p.y, p.z, b.fire ? 0xff7a20 : 0xff4040, b.fire ? 16 : 8); }    // 1화 공 10, 3화 공 20, 불가사리 15, 총알 10, 파이어 캐논 35
    if (hit || b.life <= 0 || p.y < 0.3 || solidAt(p.x, p.z)) { scene.remove(b.m); balls.splice(i, 1); }
  }
}

// 불가사리 (엄청 빠른 좀비 2페이지의 공격)
const starShape = new THREE.Shape();
for (let i = 0; i < 10; i++) {
  const r = i % 2 ? 0.26 : 0.62, a = i * Math.PI / 5;
  if (i) starShape.lineTo(Math.sin(a) * r, Math.cos(a) * r); else starShape.moveTo(Math.sin(a) * r, Math.cos(a) * r);
}
const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.16, bevelEnabled: false });

function updateFz(dt) {
  const e = fz;
  if (!e || S.cine) return;
  $('bossbar').style.width = Math.max(0, e.hp / e.max * 100) + '%';
  const dx = P.x - e.x, dz = P.z - e.z, d = Math.hypot(dx, dz) || 1;
  const ux = dx / d, uz = dz / d;
  e.dirT -= dt;
  if (e.dirT <= 0) { e.dirT = 1.5 + rnd() * 2.5; e.dir = -e.dir; }
  if (e.state === 'run') {
    // 달려들어 2초마다 15 데미지, 치고 빠진다
    e.atk -= dt;
    let mx = 0, mz = 0;
    if (e.back > 0) { e.back -= dt; mx = -ux * 8; mz = -uz * 8; }
    else if (d > 3.6) { mx = ux * 10; mz = uz * 10; }
    else if (e.atk <= 0) { e.atk = 2; e.back = 0.6; hurt(15); S.shake = 0.3; }
    else { mx = -uz * 7 * e.dir; mz = ux * 7 * e.dir; }
    moveCircle(e, mx * dt, mz * dt, 0.6);
    e.ph += dt * 22; walkAnim(e.g, e.ph);
    e.g.rotation.set(0, Math.atan2(dx, dz), 0);
    if (e.hp <= 0) {
      e.hp = 0; e.state = 'dizzy';
      sfx.die();
      say('비틀거린다! 다가가서 손으로 땅에 꽂아라!', 3.5);
    }
  } else if (e.state === 'dizzy') {
    e.ph += dt * 5;
    e.g.rotation.set(0, e.g.rotation.y + dt * 2, Math.sin(e.ph) * 0.3);
  } else if (e.state === 'p2') {
    // 거리를 두고 빙빙 돌며 손에서 불가사리를 쏜다
    const radial = d > 16 ? 1 : d < 11 ? -1 : 0;
    moveCircle(e, (ux * radial * 4 - uz * 6 * e.dir) * dt, (uz * radial * 4 + ux * 6 * e.dir) * dt, 0.6);
    e.ph += dt * 16; walkAnim(e.g, e.ph);
    e.g.rotation.set(0, Math.atan2(dx, dz), 0);
    e.cd -= dt;
    e.g.userData.armL.position.y = e.g.userData.armR.position.y = 1.35 + (e.cd < 0.3 ? 0.35 : 0);
    if (e.cd <= 0) {
      e.cd = 1.3;
      const m = new THREE.Mesh(starGeo, mat(0xff8a30));
      const oy = 2.6, ty = P.eye - 0.8, ddx = P.x - e.x, ddy = ty - oy, ddz = P.z - e.z, dd = Math.hypot(ddx, ddy, ddz) || 1, sp = 17;
      m.position.set(e.x, oy, e.z); scene.add(m);
      balls.push({ m, vx: ddx / dd * sp, vy: ddy / dd * sp, vz: ddz / dd * sp, life: 5, dmg: 15 });
      tone(700, 0.1, 'square', 0.06, -300);
    }
    if (e.hp <= 0) {
      e.state = 'dead';
      sfx.boom(); S.shake = 0.7;
      burst(e.x, 2, e.z, 0xff8a30, 40, 10, 0.3);
      world.remove(e.g); clearBalls();
      if (EP === 5) return;
      S.cine = { type: 'end', t: 0 };
      setStage('win');
      $('fade').style.opacity = 1; sfx.win();
    }
  }
  if (e.state !== 'dead') e.g.position.set(e.x, 0, e.z);
}

function updateCine(dt) {
  const c = S.cine;
  c.t += dt;
  if (c.type === 'throw') {
    const z = ballZ;
    if (c.t < 0.6) {            // 손을 뻗어 붙잡는다
      const k = c.t / 0.6;
      hand.position.z = -1.3 - k * 0.9;
      hand.getWorldPosition(vA);
      camera.getWorldDirection(vDir);
      z.g.position.lerp(vB.set(vA.x + vDir.x * 1.6, vA.y - 1.4, vA.z + vDir.z * 1.6), Math.min(1, k * 1.3));
    } else if (c.t < 1.0) {     // 뒤로 당겼다가
      const k = (c.t - 0.6) / 0.4;
      hand.position.z = -2.2 + k * 1.3; hand.position.y = -0.75 + k * 0.5;
      hand.getWorldPosition(vA);
      camera.getWorldDirection(vDir);
      z.g.position.set(vA.x + vDir.x * 1.6, vA.y - 1.4, vA.z + vDir.z * 1.6);
      z.g.rotation.z = k * 1.2;
    } else {                    // 멀리 던진다
      if (z.state !== 'thrown') {
        z.state = 'thrown'; sfx.throwS(); S.shake = 0.4;
        camera.getWorldDirection(vDir);
        z.vx = vDir.x * 30; z.vz = vDir.z * 30; z.vy = 19;
      }
      const k = Math.min(1, (c.t - 1.0) / 0.2);
      hand.position.z = -0.9 - k * 1.6; hand.position.y = -0.25 - k * 0.5;
      z.vy -= 9 * dt;
      z.g.position.x += z.vx * dt; z.g.position.y += z.vy * dt; z.g.position.z += z.vz * dt;
      z.g.rotation.x += dt * 14; z.g.rotation.z += dt * 9;
      if (c.t > 2.6) {
        world.remove(z.g); ballZ = null;
        hand.position.set(1.0, -0.75, -1.3);
        S.cine = null;
        setStage('final');
        finalDoor.visible = true; finalDoor.userData.s = 0;
        sfx.key();
        say('공 던지는 좀비가 사라졌다! 문이 생겼다!', 3.5);
      }
    }
  } else if (c.type === 'slam') {
    // 더 센 메카의 손으로 붙잡아 들어 올린 뒤 땅에 꽂는다
    const z = fz;
    const follow = () => {
      hand.getWorldPosition(vA); camera.getWorldDirection(vDir);
      return vB.set(vA.x + vDir.x * 2.2, vA.y - 1.8, vA.z + vDir.z * 2.2);
    };
    if (c.t < 0.5) {
      const k = c.t / 0.5;
      hand.position.z = -1.3 - k * 0.9;
      z.g.position.lerp(follow(), Math.min(1, k * 1.3));
    } else if (c.t < 0.95) {
      const k = (c.t - 0.5) / 0.45;
      hand.position.y = -0.75 + k * 1.1;
      z.g.position.copy(follow());
      z.g.rotation.set(k * Math.PI, z.g.rotation.y, 0);
    } else if (c.t < 1.15) {
      const k = (c.t - 0.95) / 0.2;
      hand.position.y = 0.35 - k * 1.5;
      if (!c.g) { c.g = { x: P.x - Math.sin(P.yaw) * 5, z: P.z - Math.cos(P.yaw) * 5, y: z.g.position.y }; }
      z.g.position.set(c.g.x, c.g.y + (2.3 - c.g.y) * k, c.g.z);      // 머리부터 땅에 박힌다
      z.g.rotation.x = Math.PI;
    } else if (c.t < 2.5) {
      if (!c.hit) {
        c.hit = true;
        sfx.boom(); S.shake = 0.8;
        burst(c.g.x, 0.3, c.g.z, 0x8a6a4a, 30, 8, 0.3);
        say('땅에 꽂아버렸다!', 1.4);
      }
      hand.position.set(1.0, -0.75, -1.3);
      walkAnim(z.g, c.t * 24, 0.8);
    } else if (c.t < 3.4) {
      if (!c.up) { c.up = true; sfx.roar(); say('…다시 일어난다! 2페이지!', 2.6); }
      const k = (c.t - 2.5) / 0.9;
      z.g.position.y = 2.3 * (1 - k);
      z.g.rotation.x = Math.PI * (1 - k);
    } else {
      S.cine = null;
      S.flags.fz2 = 1;
      spawnFz(2, c.g.x, c.g.z);
    }
  } else if (c.type === 'clamp') {
    // 메카 손의 집게로 사이보그를 붙잡아 멀리 날린다
    const z = cy;
    const follow = () => {
      hand.getWorldPosition(vA); camera.getWorldDirection(vDir);
      return vB.set(vA.x + vDir.x * 2.4, Math.max(0, vA.y - 2.4), vA.z + vDir.z * 2.4);
    };
    if (c.t < 0.45) {
      const k = c.t / 0.45;
      hand.position.z = -1.3 - k * 0.9;
      z.g.position.lerp(follow(), Math.min(1, k * 1.4));
      if (!c.snap && k > 0.8) { c.snap = true; tone(1200, 0.08, 'square', 0.08); }
    } else if (c.t < 0.85) {
      const k = (c.t - 0.45) / 0.4;
      hand.position.z = -2.2 + k * 1.2; hand.position.y = -0.75 + k * 0.6;
      z.g.position.copy(follow());
    } else {
      if (z.state === 'held') {
        sfx.throwS(); S.shake = 0.4;
        camera.getWorldDirection(vDir);
        const h = Math.hypot(vDir.x, vDir.z) || 1;
        z.x = z.g.position.x; z.z = z.g.position.z; z.y = z.g.position.y;
        z.vx = vDir.x / h * 20; z.vz = vDir.z / h * 20; z.vy = 11;
        z.state = 'flying';
      }
      const k = Math.min(1, (c.t - 0.85) / 0.2);
      hand.position.z = -1.0 - k * 1.4; hand.position.y = -0.15 - k * 0.6;
      if (c.t > 1.25) { hand.position.set(1.0, -0.75, -1.3); S.cine = null; }
    }
  } else if (c.type === 'end' && c.t > 1.5) {
    showClear();
  }
}

// 미니맵 (지나간 곳만 보인다)
const mmCv = $('minimap'), mm = mmCv.getContext('2d');
function drawMinimap() {
  const { r0, n } = MAZE, r1 = r0 + n - 1;
  if (mmCv.width !== GW * 4 || mmCv.height !== n * 4) { mmCv.width = GW * 4; mmCv.height = n * 4; }
  const pc = Math.floor(P.x / T), pr = Math.floor(P.z / T);
  for (let r = pr - 1; r <= pr + 1; r++) for (let c = pc - 1; c <= pc + 1; c++) if (c >= 0 && r >= r0 && c < GW && r <= r1) explored[gi(c, r)] = 1;
  mm.clearRect(0, 0, mmCv.width, mmCv.height);
  for (let r = r0; r <= r1; r++) for (let c = 0; c < GW; c++) {
    if (!explored[gi(c, r)]) continue;
    const v = grid[gi(c, r)];
    mm.fillStyle = v === 1 ? '#8a9a92' : v === 2 ? '#e33' : '#23262e';
    mm.fillRect(c * 4, (r - r0) * 4, 4, 4);
  }
  mm.fillStyle = '#b87a3a';
  for (const w of closets) if (explored[gi(w.userData.c, w.userData.r)]) mm.fillRect(w.userData.c * 4 + 1, (w.userData.r - r0) * 4 + 1, 2, 2);
  mm.fillStyle = '#ffd23c';
  for (const k of keys) if (!k.userData.taken && explored[gi(k.userData.c, k.userData.r)]) mm.fillRect(k.userData.c * 4 + 1, (k.userData.r - r0) * 4 + 1, 2, 2);
  if (S.stage === 'chase') {
    mm.fillStyle = '#4f6'; mm.fillRect(EXIT_TILES[0][0] * 4, (EXIT_TILES[0][1] - r0) * 4, 4, 4);      // 출구는 항상 보인다
    if (chaser && chaser.delay <= 0) { mm.fillStyle = '#f33'; mm.fillRect(chaser.x / T * 4 - 1.5, (chaser.z / T - r0) * 4 - 1.5, 3, 3); }
  }
  const px = P.x / T * 4, pz = (P.z / T - r0) * 4;
  mm.fillStyle = '#fff'; mm.fillRect(px - 1.5, pz - 1.5, 3, 3);
  mm.fillStyle = '#6cf'; mm.fillRect(px - Math.sin(P.yaw) * 3 - 1, pz - Math.cos(P.yaw) * 3 - 1, 2, 2);
}

let hudT = 0, lastAct = null;
function update(dt) {
  if (!S.running) return;
  S.time += dt;
  if (S.stage === 'e5ending') { updateHelicopterEnding(dt); return; }
  if (S.stage === 'e5rescue') { updateRescue(dt); }
  if (S.stage === 'e5roof') { updateRoof(dt); if (!S.running) return; }

  if (S.msgT > 0 && (S.msgT -= dt) <= 0) $('msg').classList.remove('show');
  const hurtEl = $('hurt');
  if (hurtEl.style.opacity > 0) hurtEl.style.opacity = Math.max(0, hurtEl.style.opacity - dt * 1.6);

  P.inv = Math.max(0, P.inv - dt);
  // 체력 회복: 피해를 입지 않는 동안 10초마다 10씩 계속 회복
  P.regen += dt;
  if (P.regen >= 10) { P.regen -= 10; if (P.hp > 0) P.hp = Math.min(P.max, P.hp + 10); }

  // 이동
  let f = -stick.y, s = stick.x;
  if (keysDown.KeyW || keysDown.ArrowUp) f += 1;
  if (keysDown.KeyS || keysDown.ArrowDown) f -= 1;
  if (keysDown.KeyD) s += 1;
  if (keysDown.KeyA) s -= 1;
  if (keysDown.ArrowLeft) P.yaw += dt * 2.2;
  if (keysDown.ArrowRight) P.yaw -= dt * 2.2;
  const mag = Math.hypot(f, s);
  if (mag > 1) { f /= mag; s /= mag; }
  if (!P.hidden && !S.cine && mag > 0.05) {
    const sp = (P.inMecha ? (EP >= 3 ? 6.5 : 6) : 5) * dt, sn = Math.sin(P.yaw), cs = Math.cos(P.yaw);
    moveCircle(P, (-sn * f + cs * s) * sp, (-cs * f - sn * s) * sp, P.inMecha ? (EP >= 3 ? 1.6 : 1.25) : 0.4);
    const before = Math.sin(P.bob);
    P.bob += dt * (P.inMecha ? 6 : 10) * Math.min(1, mag);
    if (P.inMecha && before > 0 && Math.sin(P.bob) <= 0) { tone(60, 0.12, 'square', 0.08); S.shake = Math.max(S.shake, 0.08); }
  }

  // 열쇠 줍기
  for (const k of keys) {
    if (k.userData.taken) continue;
    k.rotation.y += dt * 2.5;
    k.position.y = 1.1 + Math.sin(S.time * 3 + k.position.x) * 0.12;
    if (!P.hidden && Math.hypot(P.x - k.position.x, P.z - k.position.z) < 1.1) {
      k.userData.taken = true; k.visible = false; P.keys++;
      sfx.key();
      say(P.keys < 4 ? `열쇠 획득! (${P.keys}/4)` : '열쇠 4개를 모두 모았다! 출구로 도망쳐라!', 2.8);
    }
  }

  // 문 애니메이션
  for (const [d, h] of [[exitDoor, BIG_H], [gate, BIG_H]]) {
    const target = d.userData.open ? -h - 0.2 : 0;
    d.userData.y += Math.sign(target - d.userData.y) * Math.min(Math.abs(target - d.userData.y), dt * 6);
    d.position.y = d.userData.y;
  }
  if (finalDoor.visible) {
    finalDoor.userData.s = Math.min(1, finalDoor.userData.s + dt * 1.2);
    finalDoor.scale.set(1, finalDoor.userData.s, 1);
  }

  // 구간 전환: 미로를 빠져나오면 가장 센 좀비 등장
  if (S.stage === 'maze' && P.z > tc(15) + 0.4) {
    zombies.forEach((z) => world.remove(z.g)); zombies = [];
    setDoor(exitDoor, EXIT_TILES, false);
    P.hp = P.max;
    setStage('boss'); spawnBoss();
    sfx.roar(); S.shake = 0.6;
    say('가장 센 좀비가 나타났다! 옆의 메카 로봇에 타라!', 3.6);
  }

  // 2화: 추격전 미로를 빠져나오면 좀비 25마리 등장
  if (S.stage === 'chase' && P.z > tc(35) + 0.4) {
    world.remove(chaser.g); chaser = null;
    setDoor(exitDoor, EXIT_TILES, false);
    P.hp = P.max;
    mechaModel.position.set(MECHA_PARK.x, 0, MECHA_PARK.z); mechaModel.visible = true;
    setStage('horde1'); startHorde(25);
    sfx.roar(); S.shake = 0.5;
    say('좀비 25마리가 나타났다! 메카에 타서 레이저로 없애라!', 3.6);
  }

  // 공격
  S.fireCd -= dt;
  laser.visible = laserHit.visible = false;
  if ((fireHeld || keysDown.KeyF) && !P.hidden && !S.cine) {
    if (P.inMecha) fireLaser(dt);
    else if (S.fireCd <= 0) shootPistol();
  }
  gun.position.z += (-0.45 - gun.position.z) * Math.min(1, dt * 14);
  gun.rotation.x += (0 - gun.rotation.x) * Math.min(1, dt * 14);

  if (S.stage === 'maze') updateZombies(dt);
  if (S.stage === 'chase') updateChaser(dt);
  if (S.stage === 'horde1' || S.stage === 'horde2' || S.stage === 'e3war' || S.stage === 'e5stairs' || S.stage === 'e5roof') updateHorde(dt);
  if (S.stage === 'e3fast' || S.stage === 'e5roof') updateFz(dt);
  if (S.stage === 'e4gun' || S.stage === 'e4gate' || S.stage === 'e5roof') updateGunZ(dt);
  if (S.stage === 'e4cy' || S.stage === 'e5roof') updateCyborg(dt);
  if (S.stage !== 'e5rescue') { updateBoss(dt); updateBallZ(dt); }
  if (S.cine) updateCine(dt);

  for (const p of parts) {
    if (p.life <= 0) continue;
    p.life -= dt; p.vy -= 12 * dt;
    p.m.position.x += p.vx * dt; p.m.position.y += p.vy * dt; p.m.position.z += p.vz * dt;
    if (p.life <= 0) p.m.visible = false;
  }

  // 카메라
  const eyeT = P.hidden ? 1.5 : P.inMecha ? (EP >= 3 ? 5.6 : 4.3) : 1.6;
  P.eye += (eyeT - P.eye) * Math.min(1, dt * 5);
  S.shake = Math.max(0, S.shake - dt);
  const sh = S.shake * 0.25;
  if (P.hidden) camera.position.set(P.hidden.position.x, P.eye, P.hidden.position.z);
  else camera.position.set(P.x + (Math.random() - 0.5) * sh, P.eye + Math.sin(P.bob) * (P.inMecha ? 0.12 : 0.045) + (Math.random() - 0.5) * sh, P.z);
  camera.rotation.set(P.pitch, P.yaw, 0);

  // HUD (가끔만 갱신)
  hudT -= dt;
  if (hudT <= 0) {
    hudT = 0.1;
    $('hpbar').style.width = (P.hp / P.max * 100) + '%';
    $('hptext').textContent = '체력 ' + Math.ceil(P.hp) + (P.max !== 100 ? ' / ' + P.max : '');
    document.querySelectorAll('#keys span').forEach((e, i) => e.classList.toggle('on', i < P.keys));
    $('objective').textContent = OBJ[S.stage]?.() ?? '';
    if (S.stage === 'maze' || S.stage === 'chase') drawMinimap();
    const a = findAction();
    actionFn = a ? a[1] : null;
    const label = a ? a[0] : null;
    if (label !== lastAct) {
      lastAct = label;
      $('act').classList.toggle('hidden', !a);
      if (a) $('act').innerText = label;
    }
    $('fire').classList.toggle('hidden', !!P.hidden);
    $('cross').classList.toggle('hidden', !!P.hidden);
  }
}

// ───────────────────────── 4화 미니게임 ─────────────────────────
function pauseForOverlay(id) {
  looks.clear(); for (const key in keysDown) keysDown[key] = false;
  actionFn = null; lastAct = null; $('act').classList.add('hidden');
  S.running = false; fireHeld = false; stick.id = null; stick.x = stick.y = 0;
  $('stickbase').classList.add('hidden'); $('fire').classList.remove('down');
  document.exitPointerLock?.();
  laser.visible = laserHit.visible = false;
  $('hud').classList.add('hidden');
  $(id).classList.remove('hidden');
}
function resumeFromOverlay(id) {
  $(id).classList.add('hidden');
  $('hud').classList.remove('hidden');
  S.running = true;
}
function closeOverlays() {
  for (const id of ['memory', 'hidden', 'episodeIntro', 'gateChoice', 'miniChoice', 'pause']) $(id).classList.add('hidden');
  clearTimeout(MEM.timer); clearTimeout(HO.timer); HO.on = false; INTRO.left = 0;
}

// 메모리 게임: 16장(8쌍), AI와 번갈아 뒤집고 짝을 더 많이 찾으면 승리
const MEM_SYMS = ['🧟', '🔑', '🤖', '🔫', '💣', '🧠', '🚀', '⚡'];
const MEM = { cards: [], turn: 'me', flips: [], me: 0, ai: 0, lock: true, seen: new Map(), timer: 0, done: false };
let miniDifficulty = 'easy', miniKind = 'memory';
const AI_REMEMBER = () => MINI[miniDifficulty].memory;
function openMemory() {
  pauseForOverlay('memory');
  setStage('e4mem');
  dealMemory();
}
function dealMemory() {
  clearTimeout(MEM.timer);
  const syms = [...MEM_SYMS, ...MEM_SYMS];
  for (let i = syms.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [syms[i], syms[j]] = [syms[j], syms[i]]; }
  MEM.cards = syms.map((sym) => ({ sym, up: false, owner: null }));
  Object.assign(MEM, { turn: 'me', flips: [], me: 0, ai: 0, lock: false, done: false });
  MEM.seen = new Map();
  const grid = $('memgrid');
  grid.innerHTML = '';
  MEM.cards.forEach((c, i) => {
    const b = document.createElement('button');
    b.className = 'mcard'; b.type = 'button'; b.setAttribute('aria-label', '카드 ' + (i + 1));
    b.innerHTML = '<span></span>';
    b.addEventListener('click', () => { if (MEM.turn === 'me' && !MEM.lock) flipMem(i); });
    grid.appendChild(b);
  });
  $('memretry').classList.add('hidden'); $('memgiveup').classList.add('hidden');
  // 화면을 연 손가락이 떨어질 때 생기는 터치가 카드를 뒤집지 않도록 잠깐 막는다
  MEM.lock = true;
  renderMem('네 차례! 카드 두 장을 뒤집어 같은 그림을 찾아라');
  MEM.timer = setTimeout(() => { MEM.lock = false; renderMem(); }, 450);
}
function renderMem(msg) {
  const btns = $('memgrid').children;
  MEM.cards.forEach((c, i) => {
    const b = btns[i];
    b.classList.toggle('up', c.up || !!c.owner);
    b.classList.toggle('mine', c.owner === 'me');
    b.classList.toggle('ais', c.owner === 'ai');
    b.firstChild.textContent = c.up || c.owner ? c.sym : '';
    b.disabled = MEM.turn !== 'me' || MEM.lock || c.up || !!c.owner;
  });
  $('memme').textContent = MEM.me; $('memai').textContent = MEM.ai;
  $('memturn').textContent = MEM.done ? '' : MEM.turn === 'me' ? '내 차례' : 'AI 차례';
  $('memturn').className = MEM.turn === 'me' ? 'me' : 'ai';
  if (msg !== undefined) $('memmsg').textContent = msg;
}
function flipMem(i) {
  const c = MEM.cards[i];
  if (c.up || c.owner || MEM.flips.length >= 2) return;
  c.up = true; MEM.flips.push(i);
  tone(660 + MEM.flips.length * 110, 0.06, 'square', 0.05);
  if (Math.random() < AI_REMEMBER()) MEM.seen.set(i, c.sym);
  renderMem();
  if (MEM.flips.length < 2) return;
  const [a, b] = MEM.flips, who = MEM.turn;
  MEM.lock = true; renderMem();
  if (MEM.cards[a].sym === MEM.cards[b].sym) {
    MEM.timer = setTimeout(() => {
      MEM.cards[a].owner = MEM.cards[b].owner = who; MEM.cards[a].up = MEM.cards[b].up = false;
      MEM.seen.delete(a); MEM.seen.delete(b);
      MEM[who]++; MEM.flips = [];
      sfx.key();
      if (MEM.me + MEM.ai === MEM_SYMS.length) return endMemory();
      MEM.lock = false;
      renderMem(who === 'me' ? '짝을 찾았다! 한 번 더!' : 'AI가 짝을 찾았다. AI가 한 번 더 한다');
      if (who === 'ai') MEM.timer = setTimeout(aiTurn, 700);
    }, 500);
  } else {
    MEM.timer = setTimeout(() => {
      MEM.cards[a].up = MEM.cards[b].up = false; MEM.flips = [];
      MEM.turn = who === 'me' ? 'ai' : 'me'; MEM.lock = false;
      renderMem(MEM.turn === 'me' ? '네 차례!' : 'AI가 고르는 중…');
      if (MEM.turn === 'ai') MEM.timer = setTimeout(aiTurn, 600);
    }, 900);
  }
}
function aiTurn() {
  if (MEM.turn !== 'ai' || MEM.done) return;
  const open = MEM.cards.map((c, i) => i).filter((i) => !MEM.cards[i].owner);
  const known = [...MEM.seen.entries()].filter(([i]) => !MEM.cards[i].owner);
  const pick1 = () => {
    for (let x = 0; x < known.length; x++) for (let y = x + 1; y < known.length; y++) if (known[x][1] === known[y][1]) return [known[x][0], known[y][0]];
    return null;
  };
  const pair = pick1();
  const unknown = open.filter((i) => !MEM.seen.has(i));
  const first = pair ? pair[0] : (unknown.length ? pick(unknown) : pick(open));
  flipMem(first);
  MEM.timer = setTimeout(() => {
    const sym = MEM.cards[first].sym;
    let second = pair ? pair[1] : null;
    if (second === null) { const m = known.find(([i, sy]) => sy === sym && i !== first); if (m) second = m[0]; }
    if (second === null) { const rest = unknown.filter((i) => i !== first); second = rest.length ? pick(rest) : pick(open.filter((i) => i !== first)); }
    flipMem(second);
  }, 750);
}
function endMemory() {
  MEM.done = true; MEM.lock = true;
  if (MEM.me > MEM.ai) {
    renderMem(`이겼다! ${MEM.me} : ${MEM.ai}`);
    sfx.win();
    MEM.timer = setTimeout(() => {
      resumeFromOverlay('memory');
      if (!S.flags.memoryReward) S.flags.memoryReward = true;
      enterCyborg();
    }, 1400);
  } else {
    renderMem(MEM.me === MEM.ai ? `비겼다 ${MEM.me} : ${MEM.ai}. 다시 도전하거나 그냥 문을 열자` : `졌다 ${MEM.me} : ${MEM.ai}. 다시 도전하거나 그냥 문을 열자`);
    sfx.no();
    $('memretry').classList.remove('hidden'); $('memgiveup').classList.remove('hidden');
  }
  renderMem();
}
$('memretry').addEventListener('click', dealMemory);

// 숨은 그림 찾기: 선택한 제한시간 안에 목표 5개를 찾는다
const HO_ITEMS = [['banana', '바나나'], ['laptop', '노트북'], ['car', '스포츠카 장난감'], ['phone', '핸드폰'], ['hat', '모자']];
const HO = { on: false, left: 60, found: new Set(), spots: {}, marks: [], bg: null };
const hoCv = $('hocv'), ho = hoCv.getContext('2d');
const HW = 640, HH = 360;
function openHidden() {
  pauseForOverlay('hidden');
  setStage('e4hidden');
  newHidden();
}
function newHidden() {
  HO.on = true; HO.left = MINI[miniDifficulty].seconds; HO.openAt = performance.now(); HO.found = new Set(); HO.marks = [];
  $('horetry').classList.add('hidden'); $('hogiveup').classList.add('hidden');
  drawHiddenScene();
  renderHO('그림 속에서 다섯 개를 찾아 눌러라!');
}
function renderHO(msg) {
  $('holist').innerHTML = HO_ITEMS.map(([k, n]) => `<li class="${HO.found.has(k) ? 'got' : ''}">${n}</li>`).join('');
  $('hotime').textContent = Math.ceil(HO.left);
  $('hotime').classList.toggle('low', HO.left <= 10);
  if (msg !== undefined) $('homsg').textContent = msg;
}
const R = (a, b) => a + Math.random() * (b - a);
function rr(x, y, w, h, r) { ho.beginPath(); ho.roundRect ? ho.roundRect(x, y, w, h, r) : ho.rect(x, y, w, h); }
const DRAW = {
  banana(s) {
    ho.lineCap = 'round';
    ho.strokeStyle = '#7a5a10'; ho.lineWidth = s * 0.34; ho.beginPath(); ho.arc(0, -s * 0.35, s * 0.55, 0.25 * Math.PI, 0.75 * Math.PI); ho.stroke();
    ho.strokeStyle = '#f5d02a'; ho.lineWidth = s * 0.26; ho.beginPath(); ho.arc(0, -s * 0.35, s * 0.55, 0.27 * Math.PI, 0.73 * Math.PI); ho.stroke();
    ho.fillStyle = '#5a3a10'; ho.fillRect(-s * 0.42, -s * 0.02, s * 0.08, s * 0.08);
  },
  laptop(s) {
    ho.fillStyle = '#5c6470'; rr(-s * 0.45, -s * 0.5, s * 0.9, s * 0.56, 3); ho.fill();
    ho.fillStyle = '#5fb4ff'; ho.fillRect(-s * 0.38, -s * 0.44, s * 0.76, s * 0.44);
    ho.fillStyle = '#aab3bf'; rr(-s * 0.55, s * 0.06, s * 1.1, s * 0.14, 2); ho.fill();
  },
  car(s) {
    ho.fillStyle = '#d8241c'; rr(-s * 0.55, -s * 0.18, s * 1.1, s * 0.28, 4); ho.fill();
    ho.beginPath(); ho.moveTo(-s * 0.25, -s * 0.18); ho.lineTo(-s * 0.1, -s * 0.38); ho.lineTo(s * 0.2, -s * 0.38); ho.lineTo(s * 0.32, -s * 0.18); ho.fill();
    ho.fillStyle = '#9fd8ff'; ho.fillRect(-s * 0.06, -s * 0.33, s * 0.22, s * 0.13);
    ho.fillStyle = '#fff'; ho.fillRect(-s * 0.55, -s * 0.06, s * 1.1, s * 0.04);
    ho.fillStyle = '#111'; for (const wx of [-0.32, 0.32]) { ho.beginPath(); ho.arc(wx * s, s * 0.11, s * 0.13, 0, 7); ho.fill(); }
  },
  phone(s) {
    ho.fillStyle = '#16181d'; rr(-s * 0.24, -s * 0.42, s * 0.48, s * 0.84, 5); ho.fill();
    ho.fillStyle = '#2d8cff'; ho.fillRect(-s * 0.19, -s * 0.34, s * 0.38, s * 0.62);
    ho.fillStyle = '#888'; ho.fillRect(-s * 0.05, s * 0.32, s * 0.1, s * 0.04);
  },
  hat(s) {
    ho.fillStyle = '#2f5fbf'; ho.beginPath(); ho.arc(0, 0, s * 0.36, Math.PI, 0); ho.fill();
    ho.fillRect(-s * 0.05, -s * 0.02, s * 0.62, s * 0.1);
    ho.fillStyle = '#fff'; ho.beginPath(); ho.arc(0, -s * 0.36, s * 0.06, 0, 7); ho.fill();
    ho.fillStyle = '#244a96'; ho.fillRect(-s * 0.36, -s * 0.04, s * 0.72, s * 0.06);
  },
};
const CLUTTER = [
  (s) => { const cs = ['#c0392b', '#2e86de', '#27ae60', '#f39c12', '#8e44ad', '#7f8c8d']; for (let i = 0; i < 3; i++) { ho.fillStyle = pick(cs); ho.fillRect(-s * 0.5, -i * s * 0.16, s * R(0.8, 1), s * 0.14); } },     // 책 더미
  (s) => { ho.fillStyle = pick(['#e74c3c', '#3498db', '#f1c40f', '#2ecc71', '#fff']); ho.beginPath(); ho.arc(0, 0, s * 0.3, 0, 7); ho.fill(); ho.strokeStyle = 'rgba(0,0,0,.25)'; ho.lineWidth = 2; ho.stroke(); },      // 공
  (s) => { ho.fillStyle = pick(['#f1c40f', '#e67e22', '#e74c3c', '#3498db', '#9b59b6']); ho.fillRect(-s * 0.2, -s * 0.2, s * 0.4, s * 0.4); ho.fillStyle = '#fff'; ho.font = `bold ${s * 0.28}px sans-serif`; ho.textAlign = 'center'; ho.fillText(pick(['A', 'B', 'C', '1', '2']), 0, s * 0.1); },   // 블록
  (s) => { ho.fillStyle = pick(['#ecf0f1', '#e74c3c', '#2c3e50']); rr(-s * 0.2, -s * 0.25, s * 0.4, s * 0.45, 3); ho.fill(); ho.strokeStyle = ho.fillStyle; ho.lineWidth = s * 0.06; ho.beginPath(); ho.arc(s * 0.24, -s * 0.03, s * 0.1, -1.5, 1.5); ho.stroke(); },   // 머그컵
  (s) => { ho.fillStyle = '#a0522d'; ho.fillRect(-s * 0.18, -s * 0.05, s * 0.36, s * 0.3); ho.fillStyle = '#2e7d32'; for (let i = 0; i < 5; i++) { ho.beginPath(); ho.ellipse(R(-0.2, 0.2) * s, -s * R(0.15, 0.45), s * 0.12, s * 0.22, R(-1, 1), 0, 7); ho.fill(); } },   // 화분
  (s) => { ho.fillStyle = pick(['#f1c40f', '#e74c3c', '#3498db', '#2ecc71']); ho.fillRect(-s * 0.5, -s * 0.04, s, s * 0.08); ho.fillStyle = '#f5cba7'; ho.beginPath(); ho.moveTo(s * 0.5, -s * 0.04); ho.lineTo(s * 0.62, 0); ho.lineTo(s * 0.5, s * 0.04); ho.fill(); },   // 연필
  (s) => { ho.fillStyle = '#fff'; rr(-s * 0.22, -s * 0.22, s * 0.44, s * 0.44, 5); ho.fill(); ho.fillStyle = '#222'; for (const [a, b] of [[-0.1, -0.1], [0.1, 0.1], [0, 0]]) { ho.beginPath(); ho.arc(a * s, b * s, s * 0.04, 0, 7); ho.fill(); } },   // 주사위
  (s) => { ho.fillStyle = '#8d6e63'; ho.fillRect(-s * 0.45, -s * 0.35, s * 0.9, s * 0.6); ho.fillStyle = '#6d4c41'; ho.fillRect(-s * 0.45, -s * 0.35, s * 0.9, s * 0.1); },     // 상자
  (s) => { ho.fillStyle = '#c68642'; ho.beginPath(); ho.arc(0, 0, s * 0.26, 0, 7); ho.fill(); for (const a of [-1, 1]) { ho.beginPath(); ho.arc(a * s * 0.2, -s * 0.22, s * 0.1, 0, 7); ho.fill(); } ho.fillStyle = '#222'; ho.fillRect(-s * 0.1, -s * 0.05, s * 0.05, s * 0.05); ho.fillRect(s * 0.05, -s * 0.05, s * 0.05, s * 0.05); },   // 곰인형
  (s) => { ho.fillStyle = '#2b2d33'; rr(-s * 0.12, -s * 0.38, s * 0.24, s * 0.76, 4); ho.fill(); ho.fillStyle = '#e74c3c'; ho.beginPath(); ho.arc(0, -s * 0.24, s * 0.05, 0, 7); ho.fill(); },   // 리모컨 (핸드폰과 헷갈림)
  (s) => { ho.fillStyle = '#f4d03f'; ho.beginPath(); ho.ellipse(0, 0, s * 0.26, s * 0.18, 0, 0, 7); ho.fill(); },   // 레몬 (바나나와 헷갈림)
  (s) => { ho.fillStyle = pick(['#e74c3c', '#3498db', '#f39c12']); rr(-s * 0.3, -s * 0.12, s * 0.6, s * 0.2, 4); ho.fill(); ho.fillStyle = '#111'; for (const wx of [-0.18, 0.18]) { ho.beginPath(); ho.arc(wx * s, s * 0.1, s * 0.08, 0, 7); ho.fill(); } },   // 장난감 트럭
  (s) => { ho.fillStyle = pick(['#ff8a80', '#80d8ff', '#ccff90']); ho.beginPath(); ho.moveTo(-s * 0.2, -s * 0.3); ho.lineTo(s * 0.15, -s * 0.3); ho.lineTo(s * 0.15, s * 0.1); ho.lineTo(s * 0.35, s * 0.25); ho.lineTo(-s * 0.2, s * 0.25); ho.fill(); },   // 양말
];
function drawHiddenScene() {
  // 방 배경
  ho.setTransform(1, 0, 0, 1, 0, 0);
  ho.fillStyle = '#d9c6a5'; ho.fillRect(0, 0, HW, HH);
  ho.fillStyle = '#cbb48e'; for (let x = 0; x < HW; x += 32) ho.fillRect(x, 0, 2, 220);
  ho.fillStyle = '#8b5a2b'; ho.fillRect(0, 220, HW, 140);
  ho.fillStyle = '#7a4e24'; for (let y = 226; y < HH; y += 18) ho.fillRect(0, y, HW, 2);
  ho.fillStyle = '#87ceeb'; ho.fillRect(250, 30, 140, 100); ho.fillStyle = '#fff'; ho.fillRect(250, 78, 140, 4); ho.fillRect(318, 30, 4, 100);
  ho.strokeStyle = '#6d4c41'; ho.lineWidth = 6; ho.strokeRect(250, 30, 140, 100);
  // 책장, 책상, 침대, 러그
  ho.fillStyle = '#6d4c41'; ho.fillRect(20, 40, 170, 200); ho.fillStyle = '#5d4037'; for (const y of [90, 140, 190]) ho.fillRect(20, y, 170, 6);
  ho.fillStyle = '#a1887f'; ho.fillRect(420, 150, 200, 14); ho.fillRect(430, 164, 10, 90); ho.fillRect(600, 164, 10, 90);
  ho.fillStyle = '#c0392b'; ho.beginPath(); ho.ellipse(320, 300, 170, 42, 0, 0, 7); ho.fill();
  ho.fillStyle = '#e57373'; ho.beginPath(); ho.ellipse(320, 300, 130, 30, 0, 0, 7); ho.fill();
  // 물건을 놓을 수 있는 자리
  const slots = [];
  for (const y of [86, 136, 186, 236]) for (let x = 40; x <= 175; x += 24) slots.push([x, y - 14]);
  for (let x = 440; x <= 600; x += 22) slots.push([x, 138]);
  for (let i = 0; i < 70; i++) slots.push([R(20, 620), R(250, 345)]);
  for (let x = 262; x <= 380; x += 26) slots.push([x, 128]);
  const free = slots.sort(() => Math.random() - 0.5);
  // 목표 5개 자리를 먼저 정한다 (서로 떨어지게)
  HO.spots = {};
  const used = [];
  for (const [k] of HO_ITEMS) {
    const sp = free.find(([x, y]) => used.every(([ux, uy]) => Math.hypot(ux - x, uy - y) > 70));
    used.push(sp); HO.spots[k] = { x: sp[0], y: sp[1], s: R(30, 40), r: R(-0.5, 0.5) };
  }
  // 잡동사니 (목표 근처에도 섞어 둔다)
  const drawAt = (fn, x, y, sz, rot) => { ho.save(); ho.translate(x, y); ho.rotate(rot); fn(sz); ho.restore(); };
  for (const [x, y] of free.slice(0, 120)) {
    if (used.some(([ux, uy]) => Math.hypot(ux - x, uy - y) < 20)) continue;
    drawAt(pick(CLUTTER), x, y, R(24, 42), R(-0.6, 0.6));
  }
  for (const [k] of HO_ITEMS) { const t = HO.spots[k]; drawAt(DRAW[k], t.x, t.y, t.s, t.r); }
  // 목표 위에 살짝 겹치는 잡동사니 몇 개
  for (const [k] of HO_ITEMS) { const t = HO.spots[k]; drawAt(pick(CLUTTER), t.x + R(-26, 26), t.y + R(10, 22), R(18, 24), R(-0.6, 0.6)); }
  HO.bg = ho.getImageData(0, 0, HW, HH);
}
function drawHOMarks() {
  ho.putImageData(HO.bg, 0, 0);
  for (const k of HO.found) { const t = HO.spots[k]; ho.strokeStyle = '#18e070'; ho.lineWidth = 4; ho.beginPath(); ho.arc(t.x, t.y - t.s * 0.15, t.s * 0.75, 0, 7); ho.stroke(); }
  for (const m of HO.marks) { ho.strokeStyle = `rgba(255,60,60,${m.t})`; ho.lineWidth = 4; ho.beginPath(); ho.moveTo(m.x - 9, m.y - 9); ho.lineTo(m.x + 9, m.y + 9); ho.moveTo(m.x + 9, m.y - 9); ho.lineTo(m.x - 9, m.y + 9); ho.stroke(); }
}
function tapHidden(x, y) {
  if (!HO.on || performance.now() - HO.openAt < 450) return;     // 화면을 연 터치는 무시
  const hit = HO_ITEMS.map(([k]) => k).find((k) => { const t = HO.spots[k]; return !HO.found.has(k) && Math.hypot(t.x - x, t.y - t.s * 0.15 - y) < t.s * 0.75 + 8; });
  if (hit) {
    HO.found.add(hit); sfx.key();
    const name = HO_ITEMS.find(([k]) => k === hit)[1];
    renderHO(HO.found.size < 5 ? `${name} 찾았다! (${HO.found.size}/5)` : '다 찾았다!');
    if (HO.found.size === 5) {
      HO.on = false;
      HO.timer = setTimeout(() => {
        resumeFromOverlay('hidden');
        if (!S.flags.hiddenReward) S.flags.hiddenReward = true;
        revealEpisode4Door();
      }, 1200);
    }
  } else { HO.marks.push({ x, y, t: 1 }); tone(180, 0.1, 'square', 0.05); }
  drawHOMarks();
}
hoCv.addEventListener('pointerdown', (e) => {
  const r = hoCv.getBoundingClientRect();
  tapHidden((e.clientX - r.left) / r.width * HW, (e.clientY - r.top) / r.height * HH);
});
$('horetry').addEventListener('click', newHidden);
function updateHidden(dt) {
  if (!HO.on) return;
  HO.left -= dt;
  if (HO.marks.length) { HO.marks.forEach((m) => { m.t -= dt * 2; }); HO.marks = HO.marks.filter((m) => m.t > 0); drawHOMarks(); }
  if (HO.left <= 0) {
    HO.left = 0; HO.on = false;
    renderHO(`시간 초과! ${HO.found.size}/5개 찾았다. 다시 도전!`);
    sfx.no();
    $('horetry').classList.remove('hidden'); $('hogiveup').classList.remove('hidden');
    return;
  }
  renderHO();
}

// 화 안내는 게임 시계와 분리해서 센다. 화면이 가려진 동안 전투와 회복은 멈춘다.
const INTRO = { left: 0 };
const EPISODE_INFO = [
  ['1화 · 미로 탈출', '열쇠 네 개를 모아 미로 출구를 열어라.', '옷장에 숨으면 좀비가 찾지 못한다.', '메카의 레이저로 센 좀비를 쓰러뜨려라.', '공 좀비는 가까이 가서 잡아 던져라.'],
  ['2화 · 추격전', '레이저에 버티는 좀비를 쓰러뜨려라.', '쓰러지기 직전에 한 번만 버틸 수 있다.', '메카가 사라지면 옷장을 이용해 도망쳐라.', '마지막 좀비 떼는 메카를 타고 없애라.'],
  ['3화 · 더 큰 메카', '파란 행동 버튼으로 더 큰 메카에 타라.', '업그레이드된 공 좀비와 보스들을 쓰러뜨려라.', '엄청 빠른 좀비가 비틀거리면 땅에 꽂아라.', '다시 일어나는 두 번째 단계까지 버텨라.'],
  ['4화 · 선택의 문', '총 쏘는 좀비를 레이저로 쓰러뜨려라.', '문 앞에서 바로 싸우거나 미니게임을 골라라.', '메모리 승리: 사이보그 체력 절반. 숨은 그림 성공: 전투 생략.', '사이보그는 가까이 오면 집게로 날려라.'],
  ['5화 · 마지막 구조', '맨몸과 권총으로 계단실을 올라 12층 옥상 문을 열어라.', '옥상에서 67초 동안 살아남아라. 문 옆 큰 메카에 탈 수 있다.', '연두색 방사능 좀비의 공격은 더 아프다.', '헬기가 착륙하면 파란 행동 버튼으로 탑승하라.'],
];
function openEpisodeIntro() {
  const [title, ...lines] = EPISODE_INFO[EP - 1];
  $('introtitle').textContent = title;
  $('introtext').replaceChildren(...lines.map((line) => { const p = document.createElement('p'); p.textContent = line; return p; }));
  INTRO.left = 8; $('introcount').textContent = '8초 후 시작'; pauseForOverlay('episodeIntro');
}
function updateIntro(dt) {
  if (INTRO.left <= 0) return;
  INTRO.left = Math.max(0, INTRO.left - dt);
  $('introcount').textContent = Math.ceil(INTRO.left) + '초 후 시작';
  if (!INTRO.left) resumeFromOverlay('episodeIntro');
}
$('introskip').addEventListener('click', () => { INTRO.left = 0; resumeFromOverlay('episodeIntro'); });

function finishEpisode() {
  S.cine = { type: 'end', t: 0 }; setStage('win');
  $('fade').style.opacity = 1; sfx.win();
}
function showClear() {
  if (EP === 5) { S.endingBeat = '끝…?'; setStage('win'); }
  S.cine = null; S.running = false; unlockNext(); clearProgress();
  const sec = Math.floor(S.time);
  $('wintitle').textContent = EP === 5 ? '끝…?' : EP + '화 클리어!';
  $('wintime').textContent = `플레이 시간 ${Math.floor(sec / 60)}분 ${sec % 60}초 · 난이도 ${DIFFICULTIES[difficulty].name}`;
  $('wintext').textContent = [
    '좀비들을 물리치고 마지막 문으로 빠져나왔다.', '좀비 떼와 조금 더 센 좀비까지 모두 물리쳤다!',
    '엄청 빠른 좀비까지 더 센 메카로 끝장냈다!', '선택의 문을 지나 사이보그 구역을 빠져나왔다!',
    '구조라고 믿었던 마지막 비행. 끝내 아무도 돌아오지 못했다.',
  ][EP - 1];
  $('next').classList.toggle('hidden', EP >= 5); $('next').textContent = (EP + 1) + '화 계속하기';
  $('again').textContent = EP === 5 ? '5화 다시 하기' : '이번 화 다시 하기';
  $('win').classList.toggle('sad', EP === 5);
  $('hud').classList.add('hidden'); $('win').classList.remove('hidden');
}
function openGateChoice() { pauseForOverlay('gateChoice'); }
function selectMini(kind) {
  miniKind = kind; $('gateChoice').classList.add('hidden');
  $('minititle').textContent = (kind === 'memory' ? '메모리 게임' : '숨은 그림 찾기') + ' 난이도';
  pauseForOverlay('miniChoice');
}
function enterCyborg() {
  for (const id of ['gateChoice', 'miniChoice', 'memory', 'hidden']) $(id).classList.add('hidden');
  clearTimeout(MEM.timer); clearTimeout(HO.timer); HO.on = false;
  $('hud').classList.remove('hidden'); S.running = true;
  P.hp = P.max; setDoor(gate, GATE_TILES, true); setStage('e4cy'); spawnCyborg();
  sfx.roar(); say(S.flags.memoryReward ? '보상! 사이보그가 체력 절반으로 나타났다!' : '사이보그 좀비! 가까이 오면 집게로 날려라!', 4);
}
function revealEpisode4Door() {
  setDoor(gate, GATE_TILES, true); setStage('e4door');
  doorCover.visible = false; exitDoor.visible = true; exitDoor.userData.y = -BIG_H;
  $('bosswrap').classList.add('hidden'); clearBalls();
  say('보상! 사이보그 구간을 건너뛰었다. 끝 문으로 가라!', 4);
}
$('gateopen').addEventListener('click', enterCyborg);
$('gatememory').addEventListener('click', () => selectMini('memory'));
$('gatehidden').addEventListener('click', () => selectMini('hidden'));
for (const level of Object.keys(MINI)) $('mini' + level).addEventListener('click', () => {
  miniDifficulty = level; $('miniChoice').classList.add('hidden');
  if (miniKind === 'memory') openMemory(); else openHidden();
});
$('memgiveup').addEventListener('click', enterCyborg);
$('hogiveup').addEventListener('click', enterCyborg);

// 5화: 평면 격자의 꺾인 계단실을 층 전환으로 이어 붙인다.
let floorSign = null, helicopter = null;
function buildStairDecor() {
  floorSign = null;
  for (let i = 0; i < 16; i++) {
    box(world, .48, .05 + (i % 8) * .035, 7, tc(8) + i * .5, .025, tc(4), 0x6f7687);
  }
  // 옥상의 낮은 착륙 표시와 환기 장치
  for (const x of [-3, 3]) box(world, .35, .03, 8, tc(11) + x, .02, tc(32), 0xf4e8b0);
  box(world, 6, .03, .35, tc(11), .02, tc(32), 0xf4e8b0);
  for (const c of [3, 19]) box(world, 3, 1.3, 4, tc(c), .65, tc(28), 0x515a68);
}
function updateFloorSign() {
  if (floorSign) { world.remove(floorSign); floorSign.geometry.dispose(); floorSign.material.map.dispose(); floorSign.material.dispose(); }
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128;
  const ctx = cv.getContext('2d'); ctx.fillStyle = '#152137'; ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#caff8a'; ctx.textAlign = 'center'; ctx.font = 'bold 44px sans-serif'; ctx.fillText(`${S.floor}F → ${E5.floors}F`, 128, 55);
  ctx.font = '24px sans-serif'; ctx.fillText(S.floor === E5.floors ? '옥상 문' : '계단 위로', 128, 100);
  const tex = new THREE.CanvasTexture(cv); tex.magFilter = THREE.NearestFilter;
  floorSign = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }));
  floorSign.position.set(tc(5), 2.4, tc(10) + 1.4); world.add(floorSign);
}
function clearEpisode5Enemies() {
  clearBosses();
  for (const e of [fz, gz, cy, ballZ]) if (e) world.remove(e.g);
  fz = gz = cy = ballZ = null;
  zombies.forEach((z) => world.remove(z.g)); zombies = []; clearBalls(); S.toSpawn = 0;
}
function startEpisode5Stage(st) {
  clearEpisode5Enemies(); S.roofBossCd = 0; S.bossCd = 0; S.hitCd = 0;
  helicopter.visible = false; helicopter.rotation.set(0, 0, 0);
  helicopter.userData.zombie.visible = false;
  $('fade').style.background = '#fff'; $('fade').style.opacity = 0;
  P.yaw = -Math.PI / 2; setMecha(false);
  if (st === 'e5stairs') {
    S.floor = S.floor || 1; P.x = tc(5); P.z = tc(4);
    mechaModel.visible = false; updateFloorSign(); spawnStairZombies();
  } else {
    P.x = tc(5); P.z = tc(16); P.yaw = Math.PI;
    mechaModel.position.set(MECHA_PARK.x, 0, MECHA_PARK.z); mechaModel.visible = true;
    S.roofLeft = E5.seconds; S.roofSpawn = 0; S.roofWave = 0; S.roofBossCd = 0;
    startHorde(Infinity, { c0: 2, c1: 20, r0: 17, r1: 43 });
    say('67초를 버텨라! 문 옆의 더 큰 메카에 탈 수 있다!', 4);
  }
}
function spawnStairZombies() {
  startHorde(2, { c0: 10, c1: 15, r0: 3, r1: 5 });
  zombies[1].x = tc(10); zombies[1].z = tc(9); zombies[1].g.position.set(zombies[1].x, 0, zombies[1].z);
}
function findEpisode5Action() {
  const near = (x, z, d = 4) => Math.hypot(P.x - x, P.z - z) < d;
  if (S.stage === 'e5stairs' && near(tc(5), tc(9), 3)) return [S.floor === E5.floors ? '옥상 문\n열기' : '다음 층\n오르기', () => {
    if (S.floor === E5.floors) { startStage('e5roof'); return; }
    S.floor++; P.x = tc(5); P.z = tc(4); P.yaw = -Math.PI / 2;
    updateFloorSign(); spawnStairZombies(); sfx.door(); say(S.floor + '층에 도착했다', 1.5);
  }];
  if (S.stage === 'e5roof' && P.inMecha && fz?.state === 'dizzy' && near(fz.x, fz.z, 8)) return ['땅에\n꽂기', () => { S.cine = { type: 'slam', t: 0 }; fz.state = 'held'; clearBalls(); }];
  if (S.stage === 'e5roof' && P.inMecha && cy?.state === 'walk' && near(cy.x, cy.z, 7.5)) return ['집게로\n날리기', () => { S.cine = { type: 'clamp', t: 0 }; cy.state = 'held'; cy.wind = cy.aim = 0; clearBalls(); }];
  if (S.stage === 'e5roof' && !P.inMecha && near(MECHA_PARK.x, MECHA_PARK.z, 4.2)) return ['큰 메카\n탑승', () => { setMecha(true); sfx.board(); }];
  if (S.stage === 'e5rescue' && S.landing <= 0 && near(helicopter.position.x, helicopter.position.z, 7)) return ['헬기 타기', startHelicopterEnding];
  return null;
}
function relocateEnemy(e, c, r) {
  e.x = tc(c); e.z = tc(r); e.g.position.set(e.x, 0, e.z);
  if ('cx' in e) e.cx = e.x;
}
function updateRoof(dt) {
  S.roofLeft = Math.max(0, S.roofLeft - dt); S.roofBossCd = Math.max(0, S.roofBossCd - dt);
  if (S.roofLeft <= 0) {
    setStage('e5rescue'); S.toSpawn = 0; clearBalls();
    S.landing = 5; helicopter.visible = true; helicopter.position.set(tc(11), 22, tc(32));
    $('bosswrap').classList.add('hidden'); say('헬기가 왔다! 착륙할 때까지 기다려라!', 4); return;
  }
  S.roofSpawn -= dt;
  if (S.roofSpawn > 0 || S.roofWave >= 7) return;
  S.roofSpawn = E5.bossInterval;
  switch (S.roofWave++) {
    case 0: spawnBoss('ep1', 17, 35, true); break;
    case 1: spawnBoss('armor', 5, 38, true); break;
    case 2: spawnBoss('strong', 18, 26, true); break;
    case 3: spawnBallZ(true); relocateEnemy(ballZ, 11, 39); break;
    case 4: spawnFz(1, tc(18), tc(40)); break;
    case 5: spawnGunZ(); relocateEnemy(gz, 5, 35); break;
    case 6: spawnCyborg(); relocateEnemy(cy, 18, 38); break;
  }
  sfx.roar();
}
function buildHelicopter() {
  const g = new THREE.Group(); helicopter = g; world.add(g); g.visible = false;
  box(g, 3.8, .4, 6, 0, 1.1, 0, 0x4d6265);
  box(g, 3.8, .25, 6, 0, 3.8, 0, 0x4d6265);
  box(g, .2, 2.5, 6, -1.8, 2.4, 0, 0x4d6265);
  for (const z of [-2.8, 2.8]) box(g, .2, 2.5, .2, 1.8, 2.4, z, 0x4d6265);
  box(g, 3.3, 1.1, 1.5, 0, 2.8, -2.9, glow(0x85cfe0, .25));
  box(g, .7, .7, 7, 0, 2.9, 5, 0x4d6265);
  box(g, .25, 2.7, 1.7, 0, 3.8, 8, 0x657d7a);
  for (const x of [-2, 2]) { box(g, .18, .18, 7, x, .35, 0, 0x222d35); box(g, .15, 1.4, .15, x, 1, 0, 0x222d35); }
  const rotor = new THREE.Group(); rotor.position.y = 4.2;
  box(rotor, 13, .12, .3, 0, 0, 0, 0x9ca4ad); box(rotor, .3, .12, 13, 0, 0, 0, 0x9ca4ad); g.add(rotor);
  const pilot = makeZombie(0xd9a277, 0x2a4b73, 0xffffff); pilot.position.set(-.8, 1.1, -2.2); pilot.scale.setScalar(.7); g.add(pilot);
  const zombie = makeZombie(0x83c54b, 0x503e46, 0xff2525); zombie.position.set(.9, 1, 2.8); zombie.visible = false; g.add(zombie);
  // 화물칸 쪽에서 안을 볼 수 있는 창
  box(g, 3.9, 1.4, 2.4, 0, 2.5, .4, new THREE.MeshBasicMaterial({ color: 0x749fa9, transparent: true, opacity: .25 }));
  g.userData = { rotor, pilot, zombie };
}
function updateRescue(dt) {
  S.landing = Math.max(0, S.landing - dt);
  helicopter.position.y = S.landing * 4.4; helicopter.userData.rotor.rotation.y += dt * 24;
}
function startHelicopterEnding() {
  clearEpisode5Enemies(); setStage('e5ending'); S.cine = { type: 'helicopter', t: 0 }; S.endingBeat = '이륙';
  fireHeld = false; looks.clear(); for (const key in keysDown) keysDown[key] = false;
  stick.x = stick.y = 0; actionFn = null;
  gun.visible = mechArms.visible = false; $('cockpit').classList.add('hidden');
  for (const id of ['act', 'fire', 'cross', 'bosswrap', 'topleft', 'stickhint', 'stickbase', 'minimap', 'pausebtn']) $(id).classList.add('hidden');
  $('fade').style.background = '#000';
}
function updateHelicopterEnding(dt) {
  const c = S.cine; c.t += dt; const t = c.t, h = helicopter, u = h.userData;
  const beat = (at, key, text, sound) => {
    if (t >= at && !c[key]) { c[key] = true; S.endingBeat = text; say(text, 3); sound?.(); }
  };
  // 관찰 카메라로 기체와 점점 멀어지는 옥상을 함께 보여 준다.
  h.position.y = t < 13 ? Math.min(25, t * 2.3) : Math.max(-5, 25 - (t - 13) ** 2 * 1.5);
  h.position.z = tc(32) - Math.min(t, 13) * 1.4;
  u.rotor.rotation.y += dt * 30;
  if (t < 4) {
    camera.position.set(h.position.x + 11, h.position.y + 6, h.position.z + 13); camera.lookAt(h.position);
  } else {
    camera.position.set(h.position.x + 2.8, h.position.y + 3.2, h.position.z + 4.5);
    camera.lookAt(h.position.x, h.position.y + 2.3, h.position.z - 1.8);
  }
  beat(4, 'quiet', '이제… 살았어. 조금만 쉬자.');
  beat(7, 'bang', '쿵! 뒤 화물칸에서 소리가 났다.', () => tone(65, .6, 'square', .22));
  beat(9, 'bite', '좀비가 숨어 있었다! 파일럿: 으아아악!', () => { sfx.roar(); tone(1100, 1, 'sawtooth', .18, -800); });
  if (t >= 7) { u.zombie.visible = true; u.zombie.position.z = Math.max(-1.9, 2.8 - (t - 7) * 2); u.zombie.position.x = Math.max(-.8, .9 - (t - 7) * .85); walkAnim(u.zombie, t * 20); }
  if (t >= 9) { u.pilot.rotation.z = Math.sin(t * 25) * .5; u.zombie.rotation.x = -.5; }
  beat(11, 'alarm', '경보! 기체를 제어할 수 없어!');
  if (t >= 11) {
    h.rotation.y += dt * (t - 10); h.rotation.z = Math.sin(t * 5) * .7;
    camera.rotation.z = Math.sin(t * 7) * .3;
    c.alarmCd = (c.alarmCd || 0) - dt;
    if (c.alarmCd <= 0 && t < 16) { tone(880, .2, 'square', .12); c.alarmCd = .45; }
  }
  beat(15, 'crash', '추락…', () => sfx.boom());
  if (t >= 15) $('fade').style.opacity = Math.min(1, (t - 15) / 1.5);
  $('objective').textContent = S.endingBeat;
  if (S.msgT > 0 && (S.msgT -= dt) <= 0) $('msg').classList.remove('show');
  if (t >= 18) showClear();
}

// ───────────────────────── 이어하기 · 일시정지 ─────────────────────────
// 구간이 바뀔 때마다 "몇 화, 어느 구간, 난이도"를 저장한다. 이어하면 그 구간 처음부터 다시 시작한다.
const SAVE_KEY = 'zm.save';
const SAVE_AT = { final: 'ball', e3door: 'e3war', e4mem: 'e4gate', e4hidden: 'e4gate', e5rescue: 'e5roof', e5ending: 'e5roof' };
const STAGE_NAME = {
  maze: '미로', boss: '가장 센 좀비', gate: '큰 문', ball: '공 던지는 좀비',
  e2boss: '레이저에 버티는 좀비', e2gate: '추격전 문', chase: '추격전', horde1: '좀비 떼', horde2: '좀비 50마리',
  e3ball: '업그레이드 공 좀비', e3gate: '대전투 문', e3war: '대전투', e3fast: '엄청 빠른 좀비',
  e4gun: '총 쏘는 좀비', e4gate: '선택의 문', e4cy: '사이보그', e4door: '마지막 문',
  e5stairs: '계단', e5roof: '옥상 생존',
};
function saveProgress() {
  if (S.stage === 'win') { clearProgress(); return; }
  const stage = SAVE_AT[S.stage] || S.stage;
  if (!STAGE_NAME[stage]) return;
  const data = { v: 1, ep: EP, stage, difficulty, time: Math.floor(S.time), floor: S.floor || 1, fz2: !!S.flags.fz2, memoryReward: !!S.flags.memoryReward, hiddenReward: !!S.flags.hiddenReward };
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(data)); } catch (_) { /* 저장 실패: 이어하기 없이 진행 */ }
}
function clearProgress() { try { localStorage.removeItem(SAVE_KEY); } catch (_) { /* 무시 */ } }
function loadProgress() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null');
    if (!d || d.v !== 1 || !(d.ep >= 1 && d.ep <= 5) || d.ep > unlocked || !STAGE_NAME[d.stage] || !DIFFICULTIES[d.difficulty]) return null;
    return d;
  } catch (_) { return null; }
}
function refreshContinue() {
  const d = loadProgress(), b = $('continue');
  b.classList.toggle('hidden', !d);
  if (d) b.textContent = `이어하기 · ${d.ep}화 ${STAGE_NAME[d.stage]}${d.stage === 'e5stairs' ? ' ' + d.floor + '층' : ''} (${DIFFICULTIES[d.difficulty].name})`;
}
function resumeGame() {
  const d = loadProgress();
  if (!d) { refreshContinue(); return; }
  const keep = selectedDifficulty;
  selectedDifficulty = d.difficulty;
  newGame(d.ep, true);
  selectedDifficulty = keep;
  S.time = d.time || 0; S.floor = d.floor || 1;
  if (d.fz2) S.flags.fz2 = 1;
  if (d.memoryReward) S.flags.memoryReward = true;
  if (d.hiddenReward) S.flags.hiddenReward = true;
  if (d.stage === 'e4door') {
    startStage('e4cy');
    if (d.hiddenReward && cy) { world.remove(cy.g); cy = null; revealEpisode4Door(); }
  } else startStage(d.stage);
  if (EP === 1 && (d.stage === 'ball')) setDoor(gate, GATE_TILES, true);     // 큰 문 안쪽 구간은 문이 열린 상태로
  S.running = true;
  say(`${d.ep}화 ${STAGE_NAME[d.stage]}부터 이어서 시작!`, 3);
}
$('continue').addEventListener('click', () => { begin(); resumeGame(); });
refreshContinue();

function openPause() {
  if (!S.running || S.cine) return;
  saveProgress();
  pauseForOverlay('pause');
}
$('pausebtn').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); openPause(); });
addEventListener('keydown', (e) => { if ((e.code === 'KeyP' || e.code === 'Escape') && S.running) openPause(); });
$('resume').addEventListener('click', () => { last = performance.now(); resumeFromOverlay('pause'); });
$('pausehome').addEventListener('click', () => {
  saveProgress(); closeOverlays(); S.running = false;
  $('hud').classList.add('hidden'); $('title').classList.remove('hidden'); refreshTitle(); refreshContinue();
});

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (S.running) update(dt);
  else { updateHidden(dt); updateIntro(dt); }
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// 타이틀 화면 배경용으로 월드를 미리 만들어 둔다
buildWorld();
P.x = tc(7); P.z = tc(1);
camera.position.set(P.x, 1.6, P.z);
camera.rotation.set(0, Math.PI, 0);
requestAnimationFrame(frame);

// 테스트/디버그용
window.__zg = {
  P, S, keys, closets, MEM, HO, INTRO, E5, DIFFICULTIES, MINI,
  get grid() { return grid; }, get GW() { return GW; }, get EP() { return EP; },
  get difficulty() { return difficulty; }, get unlocked() { return unlocked; },
  get miniDifficulty() { return miniDifficulty; },
  get episode5() { return { stage: S.stage, floor: S.floor, survivalLeft: S.roofLeft, landing: S.landing, ending: S.endingBeat }; },
  get zombies() { return zombies; }, get boss() { return boss; }, get bosses() { return bosses; },
  get fz() { return fz; }, get ballZ() { return ballZ; }, get gz() { return gz; }, get cy() { return cy; },
  get chaser() { return chaser; }, get exitDoor() { return exitDoor; }, get gate() { return gate; },
  get mecha() { return mechaModel; },
  startStage, newGame, update, findAction, hurt, finishEpisode, tapHidden, aiTurn, endMemory,
  saveProgress, loadProgress, resumeGame, openPause,
  openGateChoice, selectMini, enterCyborg, revealEpisode4Door, updateIntro, updateHelicopterEnding, T,
};
