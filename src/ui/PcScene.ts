/** The computer on the bench in three dimensions. It only draws what src/sim/pc.ts says, and reports what was clicked. One unit is a centimetre. */
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { SLOTS, PARTS, runs, slotOf, type CableId, type PartId, type Pc, type SlotId } from '../sim/pc';

/** What can be clicked: part:cpu5, slot:a2, cable:eps8, do:power. */
export interface Scene3 { draw: (p: Pc, held: PartId | null) => void; view: (v: 'all' | 'board' | 'back') => void; zoom: (by: number) => void; turn: (by: number) => void; dispose: () => void }
type V3 = [number, number, number];
/** Where a part sits in the case, and where it lies on the mat. */
const IN: Record<SlotId, V3> = { cpu: [10.6, 30.6, 2.35], cooler: [10.6, 30.6, 2.7], a1: [17.4, 30.4, 2.3], a2: [18.5, 30.4, 2.3], b1: [19.6, 30.4, 2.3], b2: [20.7, 30.4, 2.3], m2: [10.4, 23.6, 2.5], pcie: [12.6, 20.4, 2.2], psu: [6.4, 6, 8.6], bay1: [34.6, 4.4, 9.4], bay2: [34.6, 8.8, 9.4] };
const MAT: Record<PartId, V3> = { cpu5: [4, 0.6, 33], cpu1700: [10.5, 0.6, 33], cooler: [37.5, 0.5, 31], ramA: [20, 0.7, 28.5], ramB: [20, 0.7, 32.4], ram4: [20, 0.7, 36.3], ssd: [7.5, 0.7, 38.5], gpu: [53, 0.6, 31], sod: [20, 0.7, 40.2], psu450: [40, 4.8, 49], psu750: [60, 4.8, 49], hddA: [46, 1.8, 50], hddB: [34, 1.8, 50], hddN: [-2, 1.8, 50], hddM: [10, 1.8, 50], hddS: [22, 1.8, 50] };
const PLUG: Record<CableId, { at: V3; from: V3; mid: V3[]; idle: V3 }> = {
  atx24: { at: [24.6, 29, 4], from: [15.6, 6, 9], mid: [[24, 5, 9], [29.5, 14, 6], [28.5, 27, 5.5]], idle: [23, 4.4, 15] },
  eps8: { at: [5.6, 37.6, 3.6], from: [15.6, 7.4, 6], mid: [[20, 9, 1.9], [27.4, 22, 1.6], [27, 39.6, 1.8], [10, 40.6, 2.6]], idle: [24, 2.6, 9] },
  pcie8: { at: [24.4, 21.2, 11.4], from: [15.6, 5, 12], mid: [[24, 5, 13], [30, 12, 13], [28.6, 20, 12]], idle: [21, 2.6, 18] },
  fan: { at: [13.6, 37.6, 2.6], from: [14.6, 36, 7], mid: [[15.6, 38.4, 6.6]], idle: [18.6, 38.4, 10] },
  sata1: { at: [34.6, 4.4, 17.4], from: [14.2, 4, 14], mid: [[22, 3, 18.4], [29, 3.6, 19.6]], idle: [25, 7.4, 17] },
  sata2: { at: [34.6, 8.8, 17.4], from: [14.2, 8, 14], mid: [[22, 7, 18.6], [29, 8.2, 19.8]], idle: [24.6, 11, 16.6] },
};

const paint = (w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, colour = true) => {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d')!);
  const t = new T.CanvasTexture(c); if (colour) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
};
/** The same specks each time. */
const dice = (seed: number) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const metal = (color: number, rough = 0.38) => new T.MeshStandardMaterial({ color, metalness: 0.92, roughness: rough });
const matt = (color: number, rough = 0.7) => new T.MeshStandardMaterial({ color, metalness: 0.05, roughness: rough });

export function scene(canvas: HTMLCanvasElement, on: { pick: (id: string) => void; drop: (part: PartId, id: string) => void; hover: (id: string) => void }): Scene3 | null {
  let gl: T.WebGLRenderer;
  try { gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' }); } catch { return null; }
  gl.setPixelRatio(Math.min(devicePixelRatio, 1.6)); gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap; gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = 1.05;
  const world = new T.Scene(); world.background = new T.Color(0x14100d); world.fog = new T.Fog(0x14100d, 130, 230);
  const pm = new T.PMREMGenerator(gl), room = pm.fromScene(new RoomEnvironment(), 0.04); world.environment = room.texture; world.environmentIntensity = 0.42;
  const cam = new T.PerspectiveCamera(32, 1, 1, 400);
  const key = new T.SpotLight(0xffd9a0, 26000, 260, 0.62, 0.55, 2); key.position.set(52, 92, 78); key.target.position.set(18, 12, 10); key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 40; key.shadow.camera.far = 190; key.shadow.bias = -0.0004; key.shadow.normalBias = 0.06; key.shadow.radius = 4;
  const fill = new T.DirectionalLight(0x9db7d6, 0.55); fill.position.set(-60, 50, 60); const inside = new T.PointLight(0xffe6c0, 420, 60, 2); inside.position.set(20, 24, 30);
  world.add(key, key.target, fill, inside);

  const hits: T.Object3D[] = [];
  const mesh = (g: T.BufferGeometry, m: T.Material | T.Material[], at: V3 = [0, 0, 0], shadow = true) => { const x = new T.Mesh(g, m); x.position.set(...at); x.castShadow = shadow; x.receiveShadow = true; return x; };
  const box = (w: number, h: number, d: number, m: T.Material | T.Material[], at: V3 = [0, 0, 0], r = 0) => mesh(r ? new RoundedBoxGeometry(w, h, d, 3, r) : new T.BoxGeometry(w, h, d), m, at);
  const tube = (r: number, h: number, m: T.Material, at: V3, turn: V3 = [0, 0, 0], n = 24) => { const x = mesh(new T.CylinderGeometry(r, r, h, n), m, at); x.rotation.set(...turn); return x; };
  const tag = <O extends T.Object3D>(o: O, id: string): O => { o.userData.id = id; hits.push(o); return o; };
  const label = (w: number, h: number, bg: string, fg: string, rows: [string, number][], font = 'Alegreya Sans, sans-serif') => new T.MeshStandardMaterial({ roughness: 0.55, metalness: 0.1, map: paint(w, h, (g) => { g.fillStyle = bg; g.fillRect(0, 0, w, h); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; const all = rows.reduce((n, r) => n + r[1] * 1.25, 0); let y = (h - all) / 2; for (const [t, s] of rows) { g.font = `700 ${s}px ${font}`; g.fillText(t, w / 2, y + s * 0.62); y += s * 1.25; } }) });
  const face = (w: number, h: number, m: T.Material, at: V3, turn: V3 = [0, 0, 0]) => { const x = mesh(new T.PlaneGeometry(w, h), m, at, false); x.rotation.set(...turn); return x; };

  // The table, and the mat that leads sparks away.
  const wood = paint(1024, 1024, (g) => {
    const r = dice(7); g.fillStyle = '#5a3820'; g.fillRect(0, 0, 1024, 1024);
    for (let p = 0; p < 6; p++) { const y = p * 171; g.fillStyle = `hsl(${22 + r() * 6} 46% ${20 + r() * 7}%)`; g.fillRect(0, y, 1024, 169); for (let i = 0; i < 90; i++) { const y0 = y + r() * 168, a = r() * 5; g.strokeStyle = `rgba(${r() > 0.5 ? '20,10,4' : '150,96,56'},${0.05 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 2; g.beginPath(); g.moveTo(0, y0); for (let x = 0; x <= 1024; x += 64) g.lineTo(x, y0 + Math.sin(x / 170 + i) * a); g.stroke(); } g.fillStyle = '#1a0d06'; g.fillRect(0, y + 168, 1024, 3); }
  });
  wood.wrapS = wood.wrapT = T.RepeatWrapping; wood.repeat.set(2, 2);
  const table = mesh(new T.PlaneGeometry(260, 200), new T.MeshStandardMaterial({ map: wood, roughness: 0.52, metalness: 0.02 }), [24, 0, 20], false); table.rotation.x = -Math.PI / 2; world.add(table);
  const mat = mesh(new RoundedBoxGeometry(68, 0.4, 20, 3, 0.19), new T.MeshStandardMaterial({ roughness: 0.92, map: paint(1024, 300, (g) => { g.fillStyle = '#1f4a48'; g.fillRect(0, 0, 1024, 300); g.strokeStyle = '#2f6562'; g.lineWidth = 1; for (let x = 0; x < 1024; x += 30) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 300); g.stroke(); } for (let y = 0; y < 300; y += 30) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); } }) }), [31, 0.2, 33]); world.add(mat);

  // The case.
  const steel = metal(0x3b3f42, 0.46), black = new T.MeshStandardMaterial({ color: 0x17191b, metalness: 0.55, roughness: 0.42 }), inner = metal(0x24272a, 0.55), plastic = matt(0x101112, 0.5), gold = metal(0xd2a24c, 0.3), silver = metal(0xc9ced2, 0.3), copper = metal(0xb87333, 0.3);
  const tower = new T.Group(); world.add(tower);
  tower.add(box(44, 44, 0.3, inner, [20, 23, 0.4]), box(44, 0.4, 20.4, steel, [20, 45, 10.4]), box(44, 0.4, 20.4, steel, [20, 1.2, 10.4]), box(1.6, 44.2, 20.6, black, [41.6, 23.1, 10.4], 0.4), box(0.4, 44, 20.4, steel, [-1.9, 23, 10.4]));
  for (const x of [1, 39]) for (const z of [3, 18]) tower.add(tube(1, 1.2, plastic, [x, 0.6, z]));
  const bevel = box(0.35, 40, 0.5, copper, [42.5, 23, 18.6], 0.12); tower.add(bevel);
  // The back: holes for air, the plugs, and the covers of the slots.
  const back = paint(512, 1024, (g) => { g.fillStyle = '#3b3f42'; g.fillRect(0, 0, 512, 1024); g.fillStyle = '#0c0d0e'; for (let y = 0; y < 14; y++) for (let x = 0; x < 14; x++) { g.beginPath(); g.arc(290 + x * 15 + (y % 2) * 7, 120 + y * 15, 5, 0, 7); g.fill(); } g.fillRect(60, 90, 110, 330); g.fillStyle = '#8d9396'; for (let i = 0; i < 4; i++) g.fillRect(60, 470 + i * 44, 330, 34); });
  tower.add(face(20.4, 44, new T.MeshStandardMaterial({ map: back, metalness: 0.7, roughness: 0.45 }), [-2.12, 23, 10.4], [0, -Math.PI / 2, 0]));
  // The power button and its ring of light.
  const ring = new T.MeshStandardMaterial({ color: 0x222222, emissive: 0xffb545, emissiveIntensity: 0 });
  const knob = tag(new T.Group(), 'do:power'); knob.add(tube(1.1, 0.5, silver, [0, 0, 0], [0, 0, Math.PI / 2]), new T.Mesh(new T.TorusGeometry(1.3, 0.14, 10, 40), ring)); knob.children[1].rotation.y = Math.PI / 2; knob.children[1].position.x = 0.2; knob.position.set(42.5, 40.6, 9); knob.add(new T.Mesh(new T.SphereGeometry(2.2), new T.MeshBasicMaterial({ visible: false }))); tower.add(knob);
  // The side panel.
  const side = tag(new T.Group(), 'do:panel'); side.add(box(43.6, 43.6, 0.35, steel, [0, 0, 0], 0.12), face(9, 3.2, label(360, 128, '#e9dcc0', '#2a1d12', [['9 QUILLON ROW', 34], ['workbench', 28]]), [-13, -17, 0.2]));
  for (let i = 0; i < 9; i++) side.add(box(9, 0.35, 0.1, plastic, [10, 10 - i * 1.1, 0.17])); world.add(side);

  // The board.
  const pcb = paint(1024, 1024, (g) => {
    const r = dice(11); g.fillStyle = '#12201c'; g.fillRect(0, 0, 1024, 1024); g.lineWidth = 2;
    for (let i = 0; i < 260; i++) { g.strokeStyle = r() > 0.5 ? '#1d342d' : '#192c27'; let x = r() * 1024, y = r() * 1024; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 4; k++) { const d = 30 + r() * 120, a = (Math.floor(r() * 8) * Math.PI) / 4; x += Math.cos(a) * d; y += Math.sin(a) * d; g.lineTo(x, y); } g.stroke(); }
    for (let i = 0; i < 420; i++) { g.fillStyle = r() > 0.6 ? '#a98a4a' : '#5b6660'; g.fillRect(r() * 1010, r() * 1010, 4 + r() * 7, 3 + r() * 4); }
    g.fillStyle = '#d8d2c0'; g.font = '700 26px sans-serif'; const px = (x: number) => ((x - 1) / 24.4) * 1024, py = (y: number) => ((38.4 - y) / 24.4) * 1024;
    g.fillText('SOCKET AM5', px(7.4), py(26)); g.fillText('DDR5', px(17.4), py(22.6)); ['A1', 'A2', 'B1', 'B2'].forEach((n, i) => { g.font = '700 22px sans-serif'; g.fillText(n, px(17.1 + i * 1.1), py(38)); }); g.font = '700 22px sans-serif'; g.fillText('M.2 NVMe', px(15.6), py(23.4)); g.fillText('PCIe x16', px(16.2), py(20)); g.font = '700 34px serif'; g.fillText('BoardWright B650M', px(3), py(15.2));
    ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach((n, i) => { g.font = '700 17px sans-serif'; g.fillText(n, px(21.2), py(36.9 - i * 0.75)); });
  });
  const board = new T.Group(); world.add(board);
  board.add(box(24.4, 24.4, 0.2, [matt(0x101815), matt(0x101815), matt(0x101815), matt(0x101815), new T.MeshStandardMaterial({ map: pcb, roughness: 0.55, metalness: 0.15 }), matt(0x101815)], [13.2, 26.2, 1.6]));
  const fins = (w: number, h: number, d: number, n: number, m: T.Material, at: V3, up = false) => { const g = new T.Group(); for (let i = 0; i < n; i++) g.add(up ? box(w, (h / n) * 0.55, d, m, [0, -h / 2 + ((i + 0.5) * h) / n, 0]) : box((w / n) * 0.55, h, d, m, [-w / 2 + ((i + 0.5) * w) / n, 0, 0])); g.add(box(w, h, d * 0.35, m, [0, 0, -d * 0.32])); g.position.set(...at); return g; };
  const dark = metal(0x2d3236, 0.4);
  board.add(fins(2.4, 9, 2.4, 8, dark, [4.6, 31, 2.9], true), fins(9, 2, 2.2, 9, dark, [11, 36.4, 2.8]), box(4.6, 4.6, 0.9, dark, [20.6, 17.4, 2.1], 0.2), face(4, 1.2, label(256, 80, '#2d3236', '#c79a4b', [['BW', 52]]), [20.6, 17.4, 2.57]));
  for (const [y, h] of [[36.6, 2.4], [33.4, 3], [30, 3], [26.8, 2.6]]) board.add(box(2.6, h, 2.6, silver, [0.9, y, 2.9], 0.1), box(0.1, h * 0.6, 1.8, plastic, [-0.42, y, 2.9]));
  { const r = dice(5), cap = matt(0x202326, 0.4), top = metal(0xaeb4b8, 0.35); for (const [x, y] of [[7.2, 34.6], [8.6, 34.6], [13.4, 34.4], [14.8, 34.4], [15.4, 27], [15.4, 25.6], [22.8, 24.6], [22.8, 23], [3, 24.4], [4.6, 24.4], [22.6, 21.4], [3.2, 15.8], [16.6, 17], [16.6, 15.6]] as const) board.add(tube(0.36, 0.9, cap, [x, y, 2.1], [Math.PI / 2, 0, 0], 14), tube(0.33, 0.04, top, [x, y, 2.57], [Math.PI / 2, 0, 0], 14)); for (let i = 0; i < 26; i++) board.add(box(0.3 + r() * 0.7, 0.3 + r() * 0.5, 0.18, cap, [2.6 + r() * 21, 14.8 + r() * 5.2, 1.78])); }
  board.add(tube(1, 0.32, silver, [16.4, 19.2, 1.9], [Math.PI / 2, 0, 0], 32));
  // Socket with its frame and lever, and the four holes for the cooler.
  const spot = (id: SlotId, g: T.Object3D) => { tag(g, `slot:${id}`); world.add(g); return g; };
  const dots = paint(256, 256, (g) => { g.fillStyle = '#1b1d1f'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#c69a48'; for (let y = 0; y < 30; y++) for (let x = 0; x < 30; x++) if (!(x > 11 && x < 18 && y > 11 && y < 18)) g.fillRect(10 + x * 8, 10 + y * 8, 4, 4); });
  const sock = new T.Group(); sock.add(box(5.4, 6.2, 0.35, plastic, [0, 0, 0], 0.1), face(3.8, 3.8, new T.MeshStandardMaterial({ map: dots, metalness: 0.6, roughness: 0.4 }), [0, 0, 0.19])); for (const [w, h, x, y] of [[5, 0.45, 0, 2.6], [5, 0.45, 0, -2.6], [0.45, 5.4, 2.4, 0], [0.45, 5.4, -2.4, 0]]) sock.add(box(w, h, 0.22, silver, [x, y, 0.28])); sock.add(tube(0.1, 6, silver, [3, 0, 0.35])); sock.position.set(10.6, 30.6, 1.9); spot('cpu', sock);
  const mount = new T.Group(); for (const x of [-4.4, 4.4]) for (const y of [-2.7, 2.7]) mount.add(tube(0.42, 1, dark, [x, y, 0], [Math.PI / 2, 0, 0], 16)); mount.position.set(10.6, 30.6, 2.1); spot('cooler', mount);
  for (const [i, id] of (['a1', 'a2', 'b1', 'b2'] as const).entries()) { const g = new T.Group(), c = i % 2 ? matt(0x8b9196, 0.5) : plastic; g.add(box(0.62, 14, 0.7, c), box(0.16, 13.2, 0.1, inner, [0, 0, 0.36]), box(0.7, 0.8, 1.1, silver, [0, 7.1, 0.2], 0.1), box(0.7, 0.8, 1.1, silver, [0, -7.1, 0.2], 0.1)); g.position.set(IN[id][0], 30.4, 2.05); spot(id, g); }
  const m2 = new T.Group(); m2.add(box(0.8, 2.3, 0.5, plastic, [-4.2, 0, 0]), tube(0.3, 0.45, silver, [4.3, 0, -0.1], [Math.PI / 2, 0, 0], 12), face(8, 2.2, new T.MeshStandardMaterial({ color: 0x24403a, roughness: 0.8 }), [0, 0, -0.18])); m2.position.set(10.4, 23.6, 1.95); spot('m2', m2);
  const px16 = new T.Group(); px16.add(box(9, 0.75, 1.05, silver, [0, 0, 0], 0.1), box(8.6, 0.2, 0.1, inner, [0, 0, 0.53]), box(0.6, 0.9, 1, plastic, [4.9, 0, 0], 0.1)); px16.position.set(9, 20.9, 2.15); spot('pcie', px16);
  const lamps: Record<string, T.MeshStandardMaterial> = {}; ['CPU', 'DRAM', 'VGA', 'BOOT'].forEach((n, i) => { const m = new T.MeshStandardMaterial({ color: 0x3a2020, emissive: [0xff3322, 0xffb020, 0xffffff, 0x35d05a][i], emissiveIntensity: 0 }); lamps[n] = m; board.add(box(0.5, 0.32, 0.2, m, [23.5, 37.05 - i * 0.75, 1.82])); });
  // Sockets for the plugs.
  board.add(box(1.1, 5.4, 1.3, matt(0xe8e2d2, 0.6), [24.6, 29, 2.3]), box(3.4, 1.1, 1.3, matt(0xe8e2d2, 0.6), [5.6, 37.6, 2.3]));

  const flips: T.Object3D[] = [];
  const cord = tag(new T.Group(), 'do:mains'); world.add(cord);
  const cordMat = matt(0x15120f, 0.6);

  // The parts.
  const fanBlades = (r: number, m: T.Material) => { const g = new T.Group(); for (let i = 0; i < 9; i++) { const s = new T.Shape(); s.moveTo(r * 0.25, 0); s.quadraticCurveTo(r * 0.62, r * 0.12, r * 0.95, r * 0.02); s.lineTo(r * 0.9, r * 0.42); s.quadraticCurveTo(r * 0.5, r * 0.42, r * 0.22, r * 0.16); const b = mesh(new T.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }), m); const p = new T.Group(); b.rotation.x = 0.42; p.add(b); p.rotation.z = (i / 9) * Math.PI * 2; g.add(p); } const hub = tube(r * 0.3, 0.8, m, [0, 0, 0.1], [Math.PI / 2, 0, 0]); g.add(hub); return g; };
  const spinning: T.Object3D[] = [], cardFans: T.Object3D[] = [];
  const build: Record<PartId, () => T.Group> = {
    cpu5: () => { const g = new T.Group(); const s = new T.Shape(); const n = 1.85; s.moveTo(-n, -1.1); for (const [x, y] of [[-1.5, -1.1], [-1.5, -n], [-0.5, -n], [-0.5, -1.55], [0.5, -1.55], [0.5, -n], [1.5, -n], [1.5, -1.1], [n, -1.1], [n, 1.1], [1.5, 1.1], [1.5, n], [0.5, n], [0.5, 1.55], [-0.5, 1.55], [-0.5, n], [-1.5, n], [-1.5, 1.1], [-n, 1.1]] as const) s.lineTo(x, y); const lid = mesh(new T.ExtrudeGeometry(s, { depth: 0.22, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 2 }), silver, [0, 0, 0.12]); g.add(box(4, 4, 0.16, matt(0x1c5a3d, 0.5)), lid, face(2.4, 1.9, new T.MeshStandardMaterial({ transparent: true, metalness: 0.5, roughness: 0.5, map: paint(256, 200, (c) => { c.fillStyle = '#33383b'; c.textAlign = 'center'; c.font = '700 60px sans-serif'; c.fillText('AM5', 128, 80); c.font = '600 32px sans-serif'; c.fillText('8 CORES', 128, 135); }) }), [0, 0, 0.42])); return g; },
    cpu1700: () => { const g = new T.Group(); g.add(box(3.75, 4.5, 0.16, matt(0x23704b, 0.5)), box(3.1, 3.7, 0.3, silver, [0, 0, 0.2], 0.1), face(2.5, 1.9, new T.MeshStandardMaterial({ transparent: true, metalness: 0.5, roughness: 0.5, map: paint(256, 200, (c) => { c.fillStyle = '#33383b'; c.textAlign = 'center'; c.font = '700 44px sans-serif'; c.fillText('LGA', 128, 70); c.fillText('1700', 128, 125); }) }), [0, 0, 0.36])); return g; },
    cooler: () => { const g = new T.Group(); g.add(box(4, 4, 0.7, copper, [0, 0, 0.3], 0.15), box(9.6, 1.4, 0.3, silver, [0, 2.7, 0.5]), box(9.6, 1.4, 0.3, silver, [0, -2.7, 0.5])); for (let i = 0; i < 26; i++) g.add(box(4.6, 11.8, 0.05, silver, [0, 0, 2.2 + i * 0.36])); for (const y of [-3.6, -1.2, 1.2, 3.6]) g.add(tube(0.3, 11.2, copper, [0, y, 6], [Math.PI / 2, 0, 0], 12)); g.add(box(4.6, 11.8, 0.25, black, [0, 0, 11.6], 0.1), face(3.6, 3.6, label(200, 200, '#17191b', '#c79a4b', [['Q', 130]], 'IM Fell English, serif'), [0, 0, 11.74]));
      const f = new T.Group(); for (const [w, h, x, y] of [[12, 0.5, 0, 5.75], [12, 0.5, 0, -5.75], [0.5, 12, 5.75, 0], [0.5, 12, -5.75, 0]]) f.add(box(w, h, 2.3, plastic, [x, y, 0])); const rim = new T.Mesh(new T.TorusGeometry(5.65, 0.22, 8, 48), plastic); f.add(rim); const b = fanBlades(5.3, matt(0x5a4630, 0.5)); spinning.push(b); f.add(b); for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.add(box(1.9, 1.9, 2.1, plastic, [x * 4.8, y * 4.8, -0.05])); f.rotation.y = Math.PI / 2; f.position.set(3.55, 0, 6.6); g.add(f); return g; },
    ramA: () => stick('DDR5', 0x24292d, 0.25), ramB: () => stick('DDR5', 0x24292d, 0.25), ram4: () => stick('DDR4', 0x7d2430, -0.9), sod: () => stick('DDR5', 0x3a4a30, 0.2, 0.52, 'SODIMM'),
    psu450: () => supply(450), psu750: () => supply(750), hddA: () => disc('ONE', '2 TB', true), hddB: () => disc('TWO', '2 TB', true), hddN: () => disc('NEW, FIRST', '4 TB'), hddM: () => disc('NEW, SECOND', '4 TB'), hddS: () => disc('SPARE', '1 TB'),
    ssd: () => { const g = new T.Group(); g.add(box(8, 2.2, 0.12, matt(0x15222b, 0.5)), box(0.4, 1.9, 0.14, gold, [-3.85, 0, 0]), face(6, 1.8, label(600, 180, '#e9dcc0', '#20160d', [['NVMe  M.2', 74], ['1 TB', 46]]), [0.6, 0, 0.09])); return g; },
    gpu: () => { const g = new T.Group(); /* Long side to the right, fans looking down, as it sits in a tower. */ g.add(box(23, 0.25, 11, matt(0x17201d, 0.5), [0, 0, 5.6]), box(23, 0.3, 11.2, dark, [0, 0.35, 5.6], 0.1), box(22.6, 2.9, 11, black, [0, -1.75, 5.6], 0.5), box(8.6, 0.24, 0.9, gold, [-3.6, 0, 0.1]), box(0.15, 4.2, 12, silver, [-11.9, -1.4, 5.4]), face(12, 1.4, label(720, 84, '#17191b', '#c79a4b', [['ARGAND  G8', 60]], 'IM Fell English, serif'), [0, -1.75, 11.13]), box(2, 1, 1, matt(0xe8e2d2, 0.6), [11, 0.55, 9.6])); for (const x of [-5.6, 5.6]) { const f = new T.Group(); const rim = new T.Mesh(new T.TorusGeometry(4.5, 0.2, 8, 40), silver); const b = fanBlades(4.3, matt(0x303438, 0.4)); cardFans.push(b); f.add(rim, b); f.rotation.x = Math.PI / 2; f.position.set(x, -3.3, 5.6); g.add(f); } return g; },
  };
  function stick(kind: string, colour: number, notch: number, k = 1, shape = 'DIMM') {
    const g = new T.Group(), shell = metal(colour, 0.42); g.add(box(0.14, 13.3 * k, 3.1, matt(0x14251f, 0.5), [0, 0, 1.4]), box(0.16, (6.2 + notch) * k, 0.4, gold, [0, (-3.3 + notch / 2) * k, 0]), box(0.16, (6 - notch) * k, 0.4, gold, [0, (3.45 + notch / 2) * k, 0]), box(0.55, 13.1 * k, 2.7, shell, [0, 0, 2], 0.12));
    if (k === 1) for (let i = 0; i < 9; i++) g.add(box(0.6, 0.5, 0.5, shell, [0, -5.4 + i * 1.35, 3.3]));
    const l = label(k === 1 ? 640 : 470, 150, '#e9dcc0', '#20160d', [[k === 1 ? `${kind} ${shape}  16 GB` : `${kind} ${shape}`, k === 1 ? 78 : 72]]), w = k === 1 ? 8.4 : 6; g.add(face(w, 1.9, l, [0.29, 0, 1.95], [Math.PI / 2, Math.PI / 2, 0]), face(w, 1.9, l, [-0.29, 0, 1.95], [Math.PI / 2, -Math.PI / 2, 0])); return g;
  }
  /** A power supply. Its switch is at the back, where it can be reached from outside. */
  function supply(w: number) {
    const g = new T.Group(); g.add(box(15.6, 8.6, 15, black, [0, 0, 0], 0.25), face(11, 5, label(660, 300, '#e9dcc0', '#20160d', [[`${w} W`, 130], ['100 to 240 V', 52]]), [0.6, 0, 7.52]));
    const rocker = tag(new T.Group(), 'do:psu'), flip = box(0.5, 1.6, 1.1, matt(0xb02a2a, 0.4), [0, 0, 0], 0.1); flips.push(flip); rocker.add(box(0.3, 2.2, 1.6, plastic, [0.15, 0, 0]), flip, new T.Mesh(new T.BoxGeometry(1.6, 3, 2.6), new T.MeshBasicMaterial({ visible: false }))); rocker.position.set(-8.75, 1.4, 4.4); g.add(rocker); return g;
  }
  /** A 3.5 inch disc. Its plugs face the open side of the case. */
  function disc(name: string, room: string, old = false) {
    const g = new T.Group(), hand = 'IM Fell English, serif', paper = old ? '#d9c79c' : '#f1efe8';
    g.add(box(10.2, 2.4, 14.7, metal(old ? 0x8b9094 : 0xb9bfc4, 0.36), [0, 0, 0], 0.15), box(9.2, 0.14, 12.6, metal(0x5b6064, 0.4), [0, 1.2, -0.4], 0.05), tube(2.9, 0.1, silver, [0.6, 1.3, -2.8], [0, 0, 0], 36), face(8.4, 5, label(560, 334, paper, '#20160d', [[name, name.length > 6 ? 76 : 130], [room, 78]], hand), [0, 1.31, 3.2], [-Math.PI / 2, 0, 0]), face(4, 1.7, label(280, 118, paper, '#20160d', [[name, name.length > 6 ? 40 : 84]], hand), [-2.8, 0, 7.38]), box(3.6, 0.7, 0.5, plastic, [2.6, -0.4, 7.4], 0.08));
    return g;
  }
  /** How each part lies on the mat: turned so that it can be read. */
  const LIE: Partial<Record<PartId, V3>> = { cpu5: [-Math.PI / 2, 0, 0], cpu1700: [-Math.PI / 2, 0, 0], cooler: [-Math.PI / 2, 0, 0], ssd: [-Math.PI / 2, 0, 0] };
  const parts = {} as Record<PartId, T.Group>;
  for (const id of Object.keys(PARTS) as PartId[]) { const g = tag(build[id](), `part:${id}`); parts[id] = g; world.add(g); }
  const flat = new T.Quaternion().setFromEuler(new T.Euler(0, 0, 0)), lie = (id: PartId) => (PARTS[id].kind === 'ram' ? new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(new T.Vector3(0, 1, 0), new T.Vector3(1, 0, 0), new T.Vector3(0, 0, -1))) : new T.Quaternion().setFromEuler(new T.Euler(...(LIE[id] ?? [0, 0, 0]))));
  const blob = mesh(new T.SphereGeometry(0.75, 20, 12), matt(0xb9bdbd, 0.35), [10.6, 30.6, 2.86]); blob.scale.set(1, 1, 0.45); world.add(blob);
  const strapBand = tag(new T.Group(), 'do:strap'); { const m = matt(0x2f5e9e, 0.8), t = new T.Mesh(new T.TorusGeometry(2.6, 0.5, 10, 40), m); t.scale.set(1, 1, 1.6); t.rotation.x = Math.PI / 2; t.castShadow = true; strapBand.add(t, box(1.1, 1.3, 0.6, silver, [2.7, 0, 0], 0.15), new T.Mesh(new T.SphereGeometry(3.6), new T.MeshBasicMaterial({ visible: false }))); strapBand.position.set(-8, 0.9, 33); world.add(strapBand); }
  const wire = (pts: V3[], r: number, m: T.Material) => mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), 60, r, 10), m);
  const strapCord = new T.Group(); world.add(strapCord);
  const cables = {} as Record<CableId, { g: T.Group; in?: boolean }>;
  for (const id of Object.keys(PLUG) as CableId[]) { const g = tag(new T.Group(), `cable:${id}`); cables[id] = { g }; world.add(g); }
  const clear = (g: T.Object3D) => { for (const c of [...g.children]) { c.traverse((o) => { if (o instanceof T.Mesh) o.geometry.dispose(); }); g.remove(c); } };
  const lay = (id: CableId, plugged: boolean) => {
    const c = cables[id]; if (c.in === plugged) return; c.in = plugged; clear(c.g); const q = PLUG[id], to = plugged ? q.at : q.idle, wide = id === 'atx24', n = wide ? 5 : id === 'fan' ? 1 : id.startsWith('sata') ? 2 : 3, m = matt(0x1b1a19, 0.55), m2 = matt(id === 'pcie8' ? 0x6b2a2a : id === 'eps8' ? 0x8a6a2c : id.startsWith('sata') ? 0xa03028 : 0x2b2b2b, 0.6);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * (wide ? 0.95 : 0.6), last: V3 = plugged ? (id === 'eps8' ? [to[0] + o, to[1], to[2]] : id === 'pcie8' ? [to[0] + 0.6, to[1] + 0.3, to[2] + o * 0.5] : [to[0], to[1] + o, to[2]]) : [to[0], to[1] + o * 0.5, to[2] + o * 0.4]; const mids: V3[] = plugged ? q.mid.map(([x, y, z]) => [x + o * 0.25, y + o * 0.25, z + o * 0.12]) : [[(q.from[0] + to[0]) / 2, 3 + Math.abs(o), (q.from[2] + to[2]) / 2 + 2]]; if (plugged && id !== 'pcie8') mids.push([last[0], last[1], last[2] + (id === 'fan' ? 1 : 1.8)]); c.g.add(wire([q.from, ...mids, last], wide ? 0.4 : id === 'fan' ? 0.16 : 0.27, i % 2 ? m : m2)); }
    // Somebody has folded this one back and tied it.
    if (id === 'sata2' && !plugged) c.g.add(box(1.7, 0.45, 1.3, matt(0xf4f4f0, 0.4), [20.4, 8.4, 16], 0.1), box(0.2, 1.6, 0.3, matt(0xf4f4f0, 0.4), [20.4, 9.3, 16.4]));
    const h: V3 = id === 'atx24' ? [1, 5.2, 1.5] : id === 'eps8' ? [3.2, 1, 1.5] : id === 'fan' ? [1.1, 0.7, 1] : id.startsWith('sata') ? [4.6, 0.9, 1] : [1.5, 1, 1.9]; const plug = box(...h, plastic, [to[0], to[1], to[2] - (plugged && id !== 'pcie8' ? 0.4 : 0)], 0.1); if (!plugged) plug.rotation.set(0.3, 0.5, 0.2); c.g.add(plug, box(0.5, id === 'eps8' ? 0.5 : 0.9, 0.9, m2, [plug.position.x + (id === 'eps8' ? 0 : 0.6), plug.position.y + (id === 'eps8' ? 0.7 : 0), plug.position.z], 0.08));
  };
  // The bays for the big discs, the paper across them, and the cable of the screen.
  for (const [y, id] of [[4.4, 'bay1'], [8.8, 'bay2']] as const) { const g = new T.Group(); g.add(box(0.25, 3.4, 15.4, dark, [-5.5, 0, 0]), box(0.25, 3.4, 15.4, dark, [5.5, 0, 0]), box(11.2, 0.2, 15.4, dark, [0, -1.6, 0])); g.position.set(34.6, y, 9.4); spot(id, g); }
  const seal = tag(face(3.2, 7.6, label(420, 1000, '#eadfbe', '#2a1d12', [['They', 110], ['are', 110], ['counting.', 100], ['Leave', 110], ['them.', 110]], 'IM Fell English, serif'), [37.6, 6.6, 17.95]), 'slot:bay2'); world.add(seal);
  const lead = tag(new T.Group(), 'do:video'); world.add(lead); const leadMat = matt(0x1c2530, 0.6), blue = matt(0x2b4f86, 0.5);
  // A soft glow that shows where the thing in your hand could go.
  const glow = new T.MeshBasicMaterial({ color: 0xffc35a, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false }), marks = {} as Record<SlotId, T.Mesh>;
  const SIZE: Record<SlotId, V3> = { cpu: [6, 6.6, 1], cooler: [11, 8, 1.2], a1: [0.95, 15, 1.6], a2: [0.95, 15, 1.6], b1: [0.95, 15, 1.6], b2: [0.95, 15, 1.6], m2: [9.6, 2.8, 0.8], pcie: [11, 1.5, 1.6], psu: [16.2, 9, 15.6], bay1: [10.8, 3, 15.4], bay2: [10.8, 3, 15.4] };
  for (const id of Object.keys(SLOTS) as SlotId[]) { const m = new T.Mesh(new T.BoxGeometry(...SIZE[id]), glow); m.position.set(IN[id][0] - (id === 'pcie' ? 3.4 : 0), IN[id][1] + (id === 'pcie' ? 0.5 : 0), id === 'psu' || id.startsWith('bay') ? IN[id][2] : 2.4); m.visible = false; m.renderOrder = 5; marks[id] = m; tag(m, `slot:${id}`); world.add(m); }

  // Movement. Nothing is drawn while nothing moves.
  interface Aim { p: T.Vector3; q: T.Quaternion }
  const aims = new Map<T.Object3D, Aim>(), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let state: Pc | null = null, held: PartId | null = null, speed = 0, target = 0, cardTarget = 0, cardSpeed = 0, raf = 0, last = 0, dead = false, dragging: { part: PartId; moved: boolean } | null = null;
  const orbit = { a: 0.36, e: 0.4, d: 126, at: new T.Vector3(25, 14, 22) }, want = { ...orbit, at: orbit.at.clone() };
  const place = () => { const y = Math.sin(orbit.e), r = Math.cos(orbit.e); cam.position.set(orbit.at.x + Math.sin(orbit.a) * r * orbit.d, orbit.at.y + y * orbit.d, orbit.at.z + Math.cos(orbit.a) * r * orbit.d); cam.lookAt(orbit.at); };
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; gl.setSize(w, h, false); cam.aspect = w / h; /* A narrow window sees the whole bench too. */ cam.fov = w / h < 1.25 ? Math.min(62, 32 * (1.25 / (w / h)) ** 0.85) : 32; cam.updateProjectionMatrix(); kick(); };
  function frame(now: number) {
    raf = 0; if (dead) return; const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now; let busy = false; const k = still ? 1 : 1 - Math.exp(-9 * dt);
    for (const [o, a] of aims) { o.position.lerp(a.p, k); o.quaternion.slerp(a.q, k); if (o.position.distanceTo(a.p) > 0.02 || o.quaternion.angleTo(a.q) > 0.005) busy = true; else { o.position.copy(a.p); o.quaternion.copy(a.q); aims.delete(o); } }
    for (const f of ['a', 'e', 'd'] as const) { orbit[f] += (want[f] - orbit[f]) * k; if (Math.abs(want[f] - orbit[f]) > 0.0015) busy = true; } orbit.at.lerp(want.at, k); if (orbit.at.distanceTo(want.at) > 0.02) busy = true;
    speed += (target - speed) * Math.min(1, dt * 1.4); cardSpeed += (cardTarget - cardSpeed) * Math.min(1, dt * 1.4); if (speed > 0.05 || cardSpeed > 0.05 || target) busy = true; if (!still) { for (const f of spinning) f.rotation.z -= speed * dt; for (const f of cardFans) f.rotation.z -= cardSpeed * dt; } else if (target) busy = false;
    place(); gl.render(world, cam); if (busy || dragging) kick();
  }
  function kick() { if (!raf && !dead) raf = requestAnimationFrame(frame); }
  const go = (o: T.Object3D, p: V3 | T.Vector3, q = flat, now = false) => { const v = p instanceof T.Vector3 ? p : new T.Vector3(...p); if (now) { o.position.copy(v); o.quaternion.copy(q); aims.delete(o); } else aims.set(o, { p: v, q: q.clone() }); };

  const home = (id: PartId, p: Pc): { v: V3; q: T.Quaternion } => {
    const s = slotOf(p, id); if (s) { const [x, y, z] = IN[s], out = p.loose.includes(s); return { v: [x, y, z + (out ? (s === 'm2' ? 0.7 : 0.75) : 0)], q: out ? new T.Quaternion().setFromEuler(s === 'm2' ? new T.Euler(0, -0.16, 0) : new T.Euler(0.05, 0, 0)) : flat }; }
    const [x, y, z] = MAT[id]; return { v: [x, y + (id === 'gpu' ? 3.6 : 0) + (held === id ? 4 : 0), z - (id === 'gpu' ? 5 : 0)], q: lie(id) };
  };
  let first = true;
  function draw(p: Pc, h: PartId | null) {
    const was = state; state = p; held = h; const r = runs(p), run = p.on && r.lit;
    const was0 = was?.in.psu ?? null;
    for (const id of Object.keys(parts) as PartId[]) { parts[id].visible = p.mat.includes(id) || !!slotOf(p, id); if (dragging?.part === id) continue; const a = home(id, p); go(parts[id], a.v, a.q, first); }
    go(side, p.panel ? [20, 23, 20.9] : [-27, 21.2, -6], p.panel ? flat : new T.Quaternion().setFromEuler(new T.Euler(-0.12, 0.35, 0)), first);
    blob.visible = p.paste && !!p.in.cpu && !p.in.cooler;
    for (const id of Object.keys(cables) as CableId[]) { lay(id, p.cables.includes(id)); cables[id].g.visible = id === 'fan' ? !!p.in.cooler : !!p.in.psu && (!id.startsWith('sata') || p.mat.some((x) => PARTS[x].kind === 'hdd')); }
    seal.visible = p.sealed;
    for (const f of flips) f.rotation.z = p.psu ? 0.22 : -0.22;
    if (!was || was.mains !== p.mains || was0 !== (p.in.psu ?? null)) { clear(cord); const e: V3 = p.mains ? [-2.6, 4.2, 13] : [-13, 1.4, 24]; cord.add(wire(p.mains ? [e, [-7, 3, 14], [-14, 0.6, 20], [-30, 0.5, 14], [-60, 0.5, -10]] : [e, [-18, 0.6, 21], [-24, 0.5, 14], [-34, 0.5, 8], [-60, 0.5, -10]], 0.45, cordMat), box(2.6, 2.2, 2.6, cordMat, e, 0.4)); }
    if (!was || was.video !== p.video) { clear(lead); const e: V3 = p.video === 'card' ? [-3.2, 19, 9] : p.video === 'board' ? [-3.2, 33, 5.4] : [-16, 1.2, 30]; lead.add(wire(p.video === 'none' ? [e, [-22, 0.6, 27], [-34, 0.5, 16], [-60, 0.5, 2]] : [e, [-8, e[1] - 1, e[2]], [-15, 2, 8], [-30, 0.5, 4], [-60, 0.5, 2]], 0.32, leadMat), box(2, 1, 2.6, blue, e, 0.2)); }
    if (!was || was.strap !== p.strap) { clear(strapCord); if (p.strap) strapCord.add(wire([[-8, 1, 33], [-9, 0.6, 24], [-5, 3, 22], [-1.7, 9, 20.6]], 0.16, matt(0x2f5e9e, 0.7)), box(1.2, 2, 1.2, silver, [-1.7, 9.6, 20.6], 0.15)); }
    target = run && r.fans && p.in.cooler && p.cables.includes('fan') ? 16 : 0; cardTarget = run && p.in.pcie && p.cables.includes('pcie8') && !p.loose.includes('pcie') ? 13 : 0;
    inside.intensity = p.panel ? 0 : 420; ring.emissiveIntensity = run ? 2.4 : 0; for (const [n, m] of Object.entries(lamps)) m.emissiveIntensity = run && r.lamp === n ? 3.2 : 0;
    for (const id of Object.keys(marks) as SlotId[]) marks[id].visible = !!h && !p.panel && SLOTS[id].kind === PARTS[h].kind && !p.in[id];
    first = false; kick();
  }

  const ray = new T.Raycaster(), at = new T.Vector2();
  const aim = (e: PointerEvent) => { const b = canvas.getBoundingClientRect(); at.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1); ray.setFromCamera(at, cam); };
  const under = (e: PointerEvent, skip?: T.Object3D) => {
    aim(e); const list = hits.filter((o) => o !== skip && o.visible);
    // A marked place wins over what stands in front of it.
    const lit = ray.intersectObjects(Object.values(marks).filter((m) => m.visible), false)[0]; if (lit && (held || skip)) return lit.object.userData.id as string;
    for (const x of ray.intersectObjects([...list, tower], true)) { let o: T.Object3D | null = x.object; while (o && !o.userData.id) o = o.parent; return (o?.userData.id as string) ?? ''; } return '';
  };
  let from: { x: number; y: number; a: number; e: number; id: string; turned: boolean; lift?: T.Plane } | null = null, over = '';
  const down = (e: PointerEvent) => { if (e.button) return; const id = under(e); from = { x: e.clientX, y: e.clientY, a: want.a, e: want.e, id, turned: false }; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (!from) { if (e.pointerType !== 'mouse') return; const id = under(e); if (id !== over) { over = id; canvas.style.cursor = id ? 'pointer' : 'grab'; on.hover(id); } return; }
    const dx = e.clientX - from.x, dy = e.clientY - from.y; if (!from.turned && Math.hypot(dx, dy) < 6) return;
    const id = from.id.startsWith('part:') ? (from.id.slice(5) as PartId) : null;
    if (!from.turned) { from.turned = true; if (id && state && !slotOf(state, id)) { dragging = { part: id, moved: true }; on.pick(`lift:${id}`); from.lift = new T.Plane().setFromNormalAndCoplanarPoint(cam.getWorldDirection(new T.Vector3()).negate(), parts[id].position.clone()); } }
    if (dragging && from.lift) { aim(e); const v = ray.ray.intersectPlane(from.lift, new T.Vector3()); if (v) go(parts[dragging.part], v.clone().setY(Math.max(1.5, v.y)), v.y > 9 ? flat : lie(dragging.part)); kick(); return; }
    want.a = Math.max(-1.5, Math.min(1.3, from.a - dx * 0.006)); want.e = Math.max(0.02, Math.min(1.25, from.e + dy * 0.005)); kick();
  };
  const up = (e: PointerEvent) => {
    const f = from; from = null; if (!f) return;
    if (dragging) { const part = dragging.part, id = under(e, parts[part]); dragging = null; on.drop(part, id); if (state) draw(state, held); return; }
    if (!f.turned && f.id) on.pick(f.id);
  };
  const lost = () => { from = null; if (dragging) { dragging = null; if (state) draw(state, held); } };
  canvas.addEventListener('pointerdown', down); canvas.addEventListener('pointermove', move); canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', lost);
  const watch = new ResizeObserver(size); watch.observe(canvas); size();
  return {
    draw,
    view: (v) => { Object.assign(want, v === 'board' ? { a: 0.12, e: 0.12, d: 58, at: new T.Vector3(14, 27, 4) } : v === 'back' ? { a: -1.2, e: 0.2, d: 74, at: new T.Vector3(4, 18, 12) } : { a: 0.36, e: 0.4, d: 126, at: new T.Vector3(25, 14, 22) }); kick(); },
    zoom: (by) => { want.d = Math.max(36, Math.min(160, want.d * by)); kick(); }, turn: (by) => { want.a = Math.max(-1.5, Math.min(1.3, want.a + by)); kick(); },
    dispose: () => { dead = true; cancelAnimationFrame(raf); watch.disconnect(); for (const [n, f] of [['pointerdown', down], ['pointermove', move], ['pointerup', up], ['pointercancel', lost]] as const) canvas.removeEventListener(n, f as EventListener); world.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.dispose(); for (const m of [o.material].flat()) { (m as T.MeshStandardMaterial).map?.dispose(); m.dispose(); } } }); room.dispose(); pm.dispose(); gl.dispose(); },
  };
}
