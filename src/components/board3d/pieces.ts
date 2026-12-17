// Peças do tabuleiro 3D, geradas por código: nada para baixar e nenhuma licença de modelo
// para conferir. Peão, torre, bispo, dama e rei são torneados (um perfil girado em volta
// do eixo, como numa peça de madeira); o cavalo é um perfil de cabeça extrudado sobre
// uma base torneada. Medidas em casas: a base fica em y = 0 e o rei tem cerca de 1,25.
import earcut from 'earcut';
import type { Scene } from '@babylonjs/core/scene';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateLathe } from '@babylonjs/core/Meshes/Builders/latheBuilder';
import { ExtrudePolygon } from '@babylonjs/core/Meshes/Builders/polygonBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateSphere } from '@babylonjs/core/Meshes/Builders/sphereBuilder';
import type { PieceKind } from '../../lib/board3d';

/** Ponto do perfil: [raio, altura]. Um ponto marcado com `true` vira quina viva. */
type P = [number, number] | [number, number, true];

/** Arco de círculo (ou elipse) do perfil, de `from` a `to` radianos (0 = equador, π/2 = topo). */
function arc(cy: number, rx: number, ry: number, from: number, to: number, steps: number): P[] {
  const pts: P[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = from + ((to - from) * i) / steps;
    pts.push([Math.max(0, rx * Math.cos(t)), cy + ry * Math.sin(t)]);
  }
  return pts;
}

/** Base comum: disco com um degrau. */
function base(r: number): P[] {
  return [
    [0, 0],
    [r, 0, true],
    [r, 0.05, true],
    [r - 0.03, 0.08],
    [r - 0.05, 0.095, true],
  ];
}

function lathe(name: string, profile: P[], scene: Scene): Mesh {
  // Duplicar o ponto de uma quina separa as normais dos dois lados, e a quina fica nítida
  // em vez de arredondada pela iluminação.
  const shape: Vector3[] = [];
  for (const p of profile) {
    shape.push(new Vector3(p[0], p[1], 0));
    if (p.length === 3) shape.push(new Vector3(p[0], p[1], 0));
  }
  return CreateLathe(name, { shape, tessellation: 48, sideOrientation: Mesh.DEFAULTSIDE }, scene);
}

function merge(name: string, parts: Mesh[]): Mesh {
  const m = Mesh.MergeMeshes(parts, true, true);
  if (!m) throw new Error(`não foi possível montar a peça ${name}`);
  m.name = name;
  return m;
}

function pawn(scene: Scene): Mesh {
  const r = 0.135;
  const cy = 0.535;
  const start = Math.asin((0.415 - cy) / r);
  return lathe(
    'peao',
    [
      ...base(0.3),
      [0.21, 0.1],
      [0.17, 0.13],
      [0.13, 0.19],
      [0.105, 0.27],
      [0.095, 0.34, true],
      [0.15, 0.355, true],
      [0.16, 0.375],
      [0.15, 0.395, true],
      [0.08, 0.41, true],
      ...arc(cy, r, r, start, Math.PI / 2, 16),
    ],
    scene,
  );
}

function rook(scene: Scene): Mesh {
  const body = lathe(
    'torre-corpo',
    [
      ...base(0.34),
      [0.25, 0.11],
      [0.22, 0.14, true],
      [0.22, 0.16, true],
      [0.19, 0.18],
      [0.175, 0.25],
      [0.17, 0.45],
      [0.175, 0.55],
      [0.19, 0.58, true],
      [0.23, 0.6, true],
      [0.23, 0.62, true],
      [0.21, 0.63, true],
      [0.21, 0.65, true],
      [0.25, 0.67, true],
      [0.25, 0.71, true],
      [0.15, 0.71, true],
      [0.15, 0.68, true],
      [0, 0.68],
    ],
    scene,
  );
  // Ameias: blocos em volta da borda de cima.
  const parts = [body];
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const m = CreateBox(`ameia${i}`, { width: 0.11, height: 0.09, depth: 0.1 }, scene);
    m.rotation.y = Math.PI / 2 - a;
    m.position.set(0.2 * Math.cos(a), 0.71 + 0.045, 0.2 * Math.sin(a));
    m.bakeCurrentTransformIntoVertices();
    parts.push(m);
  }
  return merge('torre', parts);
}

function knight(scene: Scene): Mesh {
  const pedestal = lathe(
    'cavalo-base',
    [...base(0.34), [0.25, 0.11], [0.23, 0.15], [0.24, 0.18, true], [0.24, 0.21, true], [0.2, 0.23, true], [0, 0.23]],
    scene,
  );
  // Perfil da cabeça visto de lado, focinho para +x: [frente, altura].
  const profile: [number, number][] = [
    [-0.2, 0.21],
    [-0.23, 0.36],
    [-0.21, 0.5],
    [-0.15, 0.64],
    [-0.09, 0.76],
    [-0.075, 0.86],
    [-0.035, 0.94],
    [0.005, 0.85],
    [0.07, 0.81],
    [0.17, 0.72],
    [0.26, 0.62],
    [0.3, 0.55],
    [0.29, 0.5],
    [0.22, 0.47],
    [0.12, 0.49],
    [0.05, 0.45],
    [0.06, 0.36],
    [0.14, 0.28],
    [0.16, 0.21],
  ];
  const depth = 0.2;
  const head = ExtrudePolygon(
    'cavalo-cabeca',
    { shape: profile.map(([x, y]) => new Vector3(x, 0, y)), depth, sideOrientation: Mesh.DOUBLESIDE },
    scene,
    earcut,
  );
  // O perfil nasce deitado (plano XZ, extrudado para baixo): gira para ficar de pé e centraliza.
  head.rotation.x = -Math.PI / 2;
  head.position.z = -depth / 2;
  head.bakeCurrentTransformIntoVertices();
  return merge('cavalo', [pedestal, head]);
}

function bishop(scene: Scene): Mesh {
  const rx = 0.135;
  const ry = 0.17;
  const cy = 0.72;
  const start = -Math.acos(0.11 / rx);
  const tip = 1.1;
  const ball = 0.04;
  const ballY = 0.935;
  return lathe(
    'bispo',
    [
      ...base(0.34),
      [0.24, 0.11],
      [0.19, 0.15],
      [0.15, 0.22],
      [0.12, 0.32],
      [0.105, 0.42],
      [0.1, 0.5, true],
      [0.17, 0.52, true],
      [0.18, 0.545],
      [0.17, 0.57, true],
      [0.13, 0.58, true],
      ...arc(cy, rx, ry, start, tip, 14),
      [0.025, 0.9, true],
      ...arc(ballY, ball, ball, -Math.acos(0.025 / ball), Math.PI / 2, 8),
    ],
    scene,
  );
}

function queen(scene: Scene): Mesh {
  const body = lathe(
    'dama-corpo',
    [
      ...base(0.36),
      [0.26, 0.12],
      [0.21, 0.16],
      [0.16, 0.24],
      [0.13, 0.36],
      [0.115, 0.5],
      [0.11, 0.62, true],
      [0.19, 0.64, true],
      [0.2, 0.665],
      [0.19, 0.69, true],
      [0.13, 0.7, true],
      [0.12, 0.72],
      [0.13, 0.76],
      [0.16, 0.82],
      [0.2, 0.88, true],
      [0.2, 0.9, true],
      [0.15, 0.91, true],
      [0.1, 0.95],
      [0.07, 0.98],
      [0.045, 1.0, true],
      ...arc(1.05, 0.055, 0.055, -Math.acos(0.045 / 0.055), Math.PI / 2, 8),
    ],
    scene,
  );
  // Pontas da coroa.
  const parts = [body];
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = CreateSphere(`ponta${i}`, { diameter: 0.075, segments: 8 }, scene);
    s.position.set(0.185 * Math.cos(a), 0.915, 0.185 * Math.sin(a));
    s.bakeCurrentTransformIntoVertices();
    parts.push(s);
  }
  return merge('dama', parts);
}

function king(scene: Scene): Mesh {
  const body = lathe(
    'rei-corpo',
    [
      ...base(0.36),
      [0.26, 0.12],
      [0.21, 0.16],
      [0.165, 0.25],
      [0.135, 0.38],
      [0.12, 0.52],
      [0.115, 0.66, true],
      [0.2, 0.68, true],
      [0.21, 0.705],
      [0.2, 0.73, true],
      [0.14, 0.74, true],
      [0.13, 0.76],
      [0.14, 0.8],
      [0.17, 0.86],
      [0.2, 0.92, true],
      [0.2, 0.94, true],
      [0.16, 0.95, true],
      [0.12, 0.98],
      [0.09, 1.0, true],
      [0.09, 1.02, true],
      [0, 1.02],
    ],
    scene,
  );
  const upright = CreateBox('cruz-v', { width: 0.065, height: 0.21, depth: 0.065 }, scene);
  upright.position.y = 1.02 + 0.105;
  upright.bakeCurrentTransformIntoVertices();
  const bar = CreateBox('cruz-h', { width: 0.17, height: 0.06, depth: 0.065 }, scene);
  bar.position.y = 1.16;
  bar.bakeCurrentTransformIntoVertices();
  return merge('rei', [body, upright, bar]);
}

/** Um molde por tipo de peça; as peças em jogo são clones (dividem a geometria). */
export function buildPieceTemplates(scene: Scene): Record<PieceKind, Mesh> {
  const t: Record<PieceKind, Mesh> = {
    p: pawn(scene),
    r: rook(scene),
    n: knight(scene),
    b: bishop(scene),
    q: queen(scene),
    k: king(scene),
  };
  for (const m of Object.values(t)) {
    m.isPickable = false;
    m.setEnabled(false);
  }
  return t;
}
