// Cena do tabuleiro 3D em Babylon.js. Não sabe nada de React nem de regras do xadrez:
// recebe a posição (FEN), as marcas das casas e as setas, e avisa cliques e arrastes
// pelos `handlers`. Quem decide se um lance vale é o mesmo código do tabuleiro 2D.
import earcut from 'earcut';
import { Engine } from '@babylonjs/core/Engines/engine';
import { Scene } from '@babylonjs/core/scene';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { ShadowGenerator } from '@babylonjs/core/Lights/Shadows/shadowGenerator';
import '@babylonjs/core/Lights/Shadows/shadowGeneratorSceneComponent';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector';
import { Plane } from '@babylonjs/core/Maths/math.plane';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreatePolygon } from '@babylonjs/core/Meshes/Builders/polygonBuilder';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import type { PointerInfoPre } from '@babylonjs/core/Events/pointerEvents';
import '@babylonjs/core/Culling/ray'; // seleção por raio (scene.pick, createPickingRay)
import {
  isSmallTransition,
  parseBoard,
  parseColor,
  planTransition,
  squareToXZ,
  xzToSquare,
} from '../../lib/board3d';
import type { PieceCode, PieceKind } from '../../lib/board3d';
import { buildPieceTemplates } from './pieces';

/** Lado da textura do tampo, em pixels: 8 casas de 112 px e moldura de 64 px. */
const TEX = 1024;
const SQ_PX = 112;
const BORDER_PX = (TEX - 8 * SQ_PX) / 2;
/** Largura do tampo na cena (casas + moldura). */
const BOARD_W = TEX / SQ_PX;
/** Altura da peça enquanto é arrastada. */
const LIFT_DRAG = 0.4;
/** A peça selecionada sobe um pouco, porque a casa embaixo dela fica escondida. */
const LIFT_SELECTED = 0.1;
const MOVE_MS = 240;
const DEFAULT_BETA = 0.78;
const DEFAULT_RADIUS = 14.6;
/** Depois de qualquer mudança a cena desenha mais estes quadros e depois para (poupa bateria). */
const FRAMES_AFTER_CHANGE = 40;

const LAST_MOVE = 'rgba(244, 224, 77, 0.6)';
const SELECTED = 'rgba(31, 58, 138, 0.35)';
const TARGET = 'rgba(31, 58, 138, 0.45)';
const CHECK = 'rgba(192, 57, 43, 0.9)';
const LABEL_FONT = "'Schibsted Grotesk', system-ui, sans-serif";

export type BoardLook = {
  light: string;
  dark: string;
  frame: string;
  label: string;
  lastMove: string[];
  highlights: string[];
  selected: string | null;
  targets: string[];
};

export type SceneHandlers = {
  /** A peça desta casa pode ser arrastada agora? */
  canDrag: (square: string) => boolean;
  onSquareClick: (square: string) => void;
  /** Peça solta em outra casa; true se o lance foi aceito. */
  onDrop: (from: string, to: string) => boolean;
};

type Tween = {
  mesh: Mesh;
  from: Vector3;
  to: Vector3;
  start: number;
  dur: number;
  hop: number;
  scaleFrom: number;
  scaleTo: number;
  done?: () => void;
};

type CameraPose = { alpha: number; beta: number; radius: number };

const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - (-2 * p + 2) ** 3 / 2);
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

function color3(css: string, fallback: Color3): Color3 {
  const c = parseColor(css);
  return c ? new Color3(c.r, c.g, c.b) : fallback;
}

export class ChessScene {
  handlers: SceneHandlers;
  /** Chamado depois de cada quadro com a posição do selo de classificação na tela (px do canvas). */
  onBadge: ((x: number, y: number, visible: boolean) => void) | null = null;

  private readonly canvas: HTMLCanvasElement;
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: ArcRotateCamera;
  private readonly shadows: ShadowGenerator;
  private readonly tex: DynamicTexture;
  private readonly frameMat: StandardMaterial;
  private readonly whiteMat: StandardMaterial;
  private readonly blackMat: StandardMaterial;
  private readonly arrowMat: StandardMaterial;
  private readonly templates: Record<PieceKind, Mesh>;

  private pieces = new Map<string, Mesh>();
  private board = new Map<string, PieceCode>();
  private arrows: Mesh[] = [];
  private arrowKey = '';
  private look: BoardLook | null = null;
  private badgeSquare: string | null = null;
  private orientation: 'white' | 'black' | null = null;
  private tweens: Tween[] = [];
  private camTween: { from: CameraPose; to: CameraPose; start: number; dur: number } | null = null;
  private drag: { mesh: Mesh; from: string; moved: boolean; id: number } | null = null;
  private down: { x: number; y: number; square: string | null; id: number } | null = null;
  private positionVersion = 0;
  private framesLeft = 0;
  private disposed = false;
  private readonly timers = new Set<number>();
  private readonly cleanup: (() => void)[] = [];

  constructor(canvas: HTMLCanvasElement, handlers: SceneHandlers) {
    this.canvas = canvas;
    this.handlers = handlers;
    // Sem WebGL o Engine lança erro; quem cria a cena volta para o 2D.
    const engine = new Engine(canvas, true, { alpha: true, stencil: false, preserveDrawingBuffer: false }, false);
    this.engine = engine;
    engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, 2));

    const scene = new Scene(engine);
    this.scene = scene;
    scene.clearColor = new Color4(0, 0, 0, 0);
    scene.skipPointerMovePicking = true;
    scene.doNotHandleCursors = true;

    const cam = new ArcRotateCamera('camera', -Math.PI / 2, DEFAULT_BETA, DEFAULT_RADIUS, new Vector3(0, -0.35, 0), scene);
    this.camera = cam;
    cam.fov = 0.7;
    cam.minZ = 0.1;
    cam.lowerBetaLimit = 0.08;
    cam.upperBetaLimit = 1.25;
    cam.lowerRadiusLimit = 8;
    cam.upperRadiusLimit = 24;
    cam.panningSensibility = 0;
    cam.angularSensibilityX = 1400;
    cam.angularSensibilityY = 1400;
    cam.pinchPrecision = 40;
    // Sem roda do mouse (ela continua rolando a página) e sem setas (as páginas usam ← → para navegar).
    cam.inputs.removeByType('ArcRotateCameraMouseWheelInput');
    cam.inputs.removeByType('ArcRotateCameraKeyboardMoveInput');
    cam.attachControl();

    const sky = new HemisphericLight('ceu', new Vector3(0.3, 1, -0.4), scene);
    sky.intensity = 0.62;
    sky.groundColor = new Color3(0.3, 0.3, 0.34);
    sky.specular = new Color3(0.12, 0.12, 0.12);
    const sun = new DirectionalLight('sol', new Vector3(-0.5, -1.2, 0.7).normalize(), scene);
    sun.position = new Vector3(6, 14, -9);
    sun.intensity = 0.85;
    sun.autoCalcShadowZBounds = true;
    const shadows = new ShadowGenerator(2048, sun);
    this.shadows = shadows;
    shadows.usePercentageCloserFiltering = true;
    shadows.filteringQuality = ShadowGenerator.QUALITY_MEDIUM;
    shadows.bias = 0.002;
    shadows.normalBias = 0.02;
    shadows.setDarkness(0.35);

    // Tampo: uma textura desenhada como um diagrama (casas, marcas e coordenadas) sobre uma caixa.
    this.tex = new DynamicTexture('tampo', { width: TEX, height: TEX }, scene, true);
    this.tex.anisotropicFilteringLevel = 8;
    const top = CreateGround('tampo', { width: BOARD_W, height: BOARD_W }, scene);
    const topMat = new StandardMaterial('tampo', scene);
    topMat.diffuseTexture = this.tex;
    topMat.specularColor = new Color3(0.1, 0.1, 0.1);
    topMat.specularPower = 64;
    top.material = topMat;
    top.receiveShadows = true;
    top.isPickable = false;
    const body = CreateBox('caixa', { width: BOARD_W, depth: BOARD_W, height: 0.3 }, scene);
    body.position.y = -0.153;
    body.isPickable = false;
    this.frameMat = new StandardMaterial('moldura', scene);
    this.frameMat.specularColor = new Color3(0.08, 0.08, 0.08);
    body.material = this.frameMat;

    this.whiteMat = new StandardMaterial('brancas', scene);
    this.whiteMat.diffuseColor = new Color3(0.94, 0.9, 0.82);
    this.whiteMat.specularColor = new Color3(0.32, 0.3, 0.28);
    this.whiteMat.specularPower = 40;
    this.blackMat = new StandardMaterial('pretas', scene);
    this.blackMat.diffuseColor = new Color3(0.2, 0.205, 0.23);
    this.blackMat.specularColor = new Color3(0.45, 0.45, 0.5);
    this.blackMat.specularPower = 64;

    this.arrowMat = new StandardMaterial('setas', scene);
    this.arrowMat.disableLighting = true;
    this.arrowMat.backFaceCulling = false;

    this.templates = buildPieceTemplates(scene);

    scene.onBeforeRenderObservable.add(() => this.step());
    scene.onAfterRenderObservable.add(() => this.updateBadge());
    scene.onPrePointerObservable.add((pi) => this.onPointer(pi));
    engine.runRenderLoop(() => {
      if (!this.isBusy()) return;
      scene.render();
      if (this.framesLeft > 0) this.framesLeft--;
      // Os shaders compilam em paralelo e a peça só aparece quando ficam prontos:
      // enquanto houver algo compilando, a cena continua desenhando.
      if (!scene.isReady()) this.poke();
    });

    this.listen(canvas, 'pointerdown', this.poke);
    this.listen(canvas, 'pointermove', this.poke);
    this.listen(canvas, 'pointerup', this.poke);
    this.listen(canvas, 'wheel', this.onWheel as EventListener, { passive: false });
    // Aba escondida não desenha; ao voltar, desenha de novo.
    this.listen(document, 'visibilitychange', this.poke);
    const ro = new ResizeObserver(() => {
      engine.resize();
      this.poke();
    });
    ro.observe(canvas);
    this.cleanup.push(() => ro.disconnect());
    // As letras da moldura usam a fonte do site; redesenha quando ela terminar de carregar.
    document.fonts?.ready.then(() => {
      if (!this.disposed) this.drawBoard();
    });
    this.poke();
  }

  // ---------- API ----------

  setPosition(fen: string): void {
    const next = parseBoard(fen);
    const plan = planTransition(this.board, next);
    const animate = this.board.size > 0 && isSmallTransition(plan);
    if (this.drag) this.endDrag();
    const old = this.pieces;
    const pieces = new Map<string, Mesh>();
    this.pieces = pieces;
    for (const sq of plan.stay) pieces.set(sq, old.get(sq)!);
    for (const { from, to } of plan.moves) {
      const m = old.get(from)!;
      m.metadata.square = to;
      pieces.set(to, m);
      if (animate) {
        const knight = (m.metadata.code as PieceCode)[1] === 'n';
        this.tween(m, this.home(to), MOVE_MS, { hop: knight && m.position.y < 0.2 ? 0.35 : 0 });
      } else {
        this.cancelTweens(m);
        m.position.copyFrom(this.home(to));
      }
    }
    for (const sq of plan.removed) this.removePiece(old.get(sq)!, animate);
    for (const sq of plan.added) {
      const m = this.createPiece(next.get(sq)!, sq);
      pieces.set(sq, m);
      if (animate) {
        m.scaling.setAll(0.01);
        this.tween(m, this.home(sq), 180, { scaleTo: 1 });
      }
    }
    this.board = next;
    this.positionVersion++;
    this.settleAll();
    this.poke();
  }

  setLook(look: BoardLook): void {
    this.look = look;
    this.frameMat.diffuseColor = color3(look.frame, new Color3(0.14, 0.16, 0.18));
    this.drawBoard();
    this.settleAll();
    this.poke();
  }

  setArrows(list: [string, string][], color: string): void {
    const key = `${list.map((a) => a.join('')).join(',')}|${color}`;
    if (key === this.arrowKey) return;
    this.arrowKey = key;
    for (const m of this.arrows) m.dispose();
    this.arrows = [];
    const c = parseColor(color);
    if (c) {
      this.arrowMat.emissiveColor = new Color3(c.r, c.g, c.b);
      this.arrowMat.alpha = c.a;
    }
    for (const [a, b] of list) if (a !== b) this.arrows.push(this.buildArrow(a, b));
    this.poke();
  }

  setBadge(square: string | null): void {
    this.badgeSquare = square;
    this.poke();
  }

  setOrientation(o: 'white' | 'black'): void {
    const first = this.orientation === null;
    if (o === this.orientation) return;
    this.orientation = o;
    const alpha = this.baseAlpha();
    if (first) {
      this.camera.alpha = alpha;
    } else {
      this.animateCamera({ alpha, beta: this.camera.beta, radius: this.camera.radius });
    }
    this.poke();
  }

  /** Volta a câmera para a vista inicial do lado de quem está embaixo. */
  resetView(): void {
    this.animateCamera({ alpha: this.baseAlpha(), beta: DEFAULT_BETA, radius: DEFAULT_RADIUS });
  }

  dispose(): void {
    this.disposed = true;
    for (const id of this.timers) window.clearTimeout(id);
    for (const f of this.cleanup) f();
    this.engine.stopRenderLoop();
    this.scene.dispose();
    this.engine.dispose();
  }

  // ---------- peças ----------

  private home(square: string): Vector3 {
    const { x, z } = squareToXZ(square);
    return new Vector3(x, this.look?.selected === square ? LIFT_SELECTED : 0, z);
  }

  private createPiece(code: PieceCode, square: string): Mesh {
    const kind = code[1] as PieceKind;
    const m = this.templates[kind].clone(`${code}-${square}`, null);
    m.setEnabled(true);
    m.isPickable = true;
    m.material = code[0] === 'w' ? this.whiteMat : this.blackMat;
    m.metadata = { square, code };
    // O cavalo olha para a esquerda de quem joga com ele (o perfil fica de frente para a câmera).
    if (kind === 'n') m.rotation.y = code[0] === 'w' ? Math.PI : 0;
    m.position.copyFrom(this.home(square));
    this.shadows.addShadowCaster(m, false);
    return m;
  }

  private removePiece(m: Mesh, animate: boolean): void {
    m.isPickable = false;
    const gone = () => {
      this.shadows.removeShadowCaster(m, false);
      m.dispose();
    };
    if (!animate) {
      this.cancelTweens(m);
      gone();
      return;
    }
    const to = m.position.clone();
    to.y -= 0.15;
    this.tween(m, to, 160, { scaleTo: 0.01, done: gone });
  }

  /** Leva cada peça parada para o lugar dela (ex.: sobe a selecionada, desce a que deixou de ser). */
  private settleAll(): void {
    for (const [sq, m] of this.pieces) {
      if (this.drag?.mesh === m || this.tweens.some((t) => t.mesh === m)) continue;
      const home = this.home(sq);
      if (Vector3.DistanceSquared(m.position, home) > 1e-6) this.tween(m, home, 120);
    }
  }

  private tween(mesh: Mesh, to: Vector3, dur: number, opts: { hop?: number; scaleTo?: number; done?: () => void } = {}) {
    this.cancelTweens(mesh);
    this.tweens.push({
      mesh,
      from: mesh.position.clone(),
      to,
      start: performance.now(),
      dur,
      hop: opts.hop ?? 0,
      scaleFrom: mesh.scaling.x,
      scaleTo: opts.scaleTo ?? mesh.scaling.x,
      done: opts.done,
    });
    this.poke();
  }

  private cancelTweens(mesh: Mesh): void {
    this.tweens = this.tweens.filter((t) => t.mesh !== mesh);
  }

  private step(): void {
    const now = performance.now();
    const finished: (() => void)[] = [];
    this.tweens = this.tweens.filter((t) => {
      const p = clamp((now - t.start) / t.dur, 0, 1);
      const e = ease(p);
      Vector3.LerpToRef(t.from, t.to, e, t.mesh.position);
      if (t.hop) t.mesh.position.y += t.hop * Math.sin(Math.PI * p);
      if (t.scaleFrom !== t.scaleTo) t.mesh.scaling.setAll(t.scaleFrom + (t.scaleTo - t.scaleFrom) * e);
      if (p < 1) return true;
      if (t.done) finished.push(t.done);
      return false;
    });
    for (const f of finished) f();

    const ct = this.camTween;
    if (ct) {
      const p = clamp((now - ct.start) / ct.dur, 0, 1);
      const e = ease(p);
      this.camera.alpha = ct.from.alpha + (ct.to.alpha - ct.from.alpha) * e;
      this.camera.beta = ct.from.beta + (ct.to.beta - ct.from.beta) * e;
      this.camera.radius = ct.from.radius + (ct.to.radius - ct.from.radius) * e;
      if (p >= 1) this.camTween = null;
    }
  }

  // ---------- câmera ----------

  private baseAlpha(): number {
    return this.orientation === 'black' ? Math.PI / 2 : -Math.PI / 2;
  }

  private animateCamera(to: CameraPose): void {
    const cam = this.camera;
    cam.inertialAlphaOffset = 0;
    cam.inertialBetaOffset = 0;
    cam.inertialRadiusOffset = 0;
    // Gira pelo caminho mais curto.
    let alpha = cam.alpha;
    while (alpha - to.alpha > Math.PI) alpha -= 2 * Math.PI;
    while (to.alpha - alpha > Math.PI) alpha += 2 * Math.PI;
    cam.alpha = alpha;
    this.camTween = {
      from: { alpha, beta: cam.beta, radius: cam.radius },
      to,
      start: performance.now(),
      dur: 600,
    };
    this.poke();
  }

  private onWheel = (e: WheelEvent) => {
    // Só Ctrl + roda (e a pinça do touchpad, que chega assim) aproxima; a roda sozinha rola a página.
    if (!e.ctrlKey && !e.metaKey) return;
    e.preventDefault();
    const cam = this.camera;
    cam.radius = clamp(cam.radius * Math.exp(e.deltaY * 0.002), cam.lowerRadiusLimit ?? 8, cam.upperRadiusLimit ?? 22);
    this.poke();
  };

  // ---------- desenho do tampo ----------

  private drawBoard(): void {
    const look = this.look;
    if (!look) return;
    const ctx = this.tex.getContext() as unknown as CanvasRenderingContext2D;
    const S = SQ_PX;
    const B = BORDER_PX;
    ctx.fillStyle = look.frame;
    ctx.fillRect(0, 0, TEX, TEX);
    // O topo da textura é a fileira 8 e a esquerda é a coluna a, como num diagrama visto pelas brancas.
    const at = (sq: string) => {
      const f = sq.charCodeAt(0) - 97;
      const r = Number(sq[1]);
      return { x: B + f * S, y: B + (8 - r) * S };
    };
    for (let f = 0; f < 8; f++) {
      for (let r = 1; r <= 8; r++) {
        ctx.fillStyle = (f + r) % 2 === 1 ? look.dark : look.light;
        ctx.fillRect(B + f * S, B + (8 - r) * S, S, S);
      }
    }
    for (const sq of look.lastMove) {
      const p = at(sq);
      ctx.fillStyle = LAST_MOVE;
      ctx.fillRect(p.x, p.y, S, S);
    }
    for (const sq of look.highlights) {
      const p = at(sq);
      const w = 7;
      ctx.strokeStyle = CHECK;
      ctx.lineWidth = w;
      ctx.strokeRect(p.x + w / 2, p.y + w / 2, S - w, S - w);
    }
    if (look.selected) {
      const p = at(look.selected);
      ctx.fillStyle = SELECTED;
      ctx.fillRect(p.x, p.y, S, S);
    }
    for (const sq of look.targets) {
      const p = at(sq);
      ctx.fillStyle = TARGET;
      ctx.beginPath();
      ctx.arc(p.x + S / 2, p.y + S / 2, S * 0.155, 0, Math.PI * 2);
      ctx.fill();
    }
    // Coordenadas dos dois lados, cada uma de pé para quem senta daquele lado.
    ctx.fillStyle = look.label;
    ctx.font = `600 ${Math.round(B * 0.5)}px ${LABEL_FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const text = (t: string, x: number, y: number, flip: boolean) => {
      ctx.save();
      ctx.translate(x, y);
      if (flip) ctx.rotate(Math.PI);
      ctx.fillText(t, 0, 0);
      ctx.restore();
    };
    for (let i = 0; i < 8; i++) {
      const file = String.fromCharCode(97 + i);
      const cx = B + i * S + S / 2;
      text(file, cx, B + 8 * S + B / 2, false);
      text(file, cx, B / 2, true);
      const rank = String(8 - i);
      const cy = B + i * S + S / 2;
      text(rank, B / 2, cy, false);
      text(rank, TEX - B / 2, cy, true);
    }
    this.tex.update(true);
    this.poke();
  }

  // ---------- setas ----------

  private buildArrow(a: string, b: string): Mesh {
    const p = squareToXZ(a);
    const q = squareToXZ(b);
    const dx = q.x - p.x;
    const dz = q.z - p.z;
    const len = Math.hypot(dx, dz) - 0.12;
    const head = 0.42;
    const hw = 0.27;
    const w = 0.1;
    const shape = [
      [-w, 0],
      [w, 0],
      [w, len - head],
      [hw, len - head],
      [0, len],
      [-hw, len - head],
      [-w, len - head],
    ].map(([x, z]) => new Vector3(x, 0, z));
    const m = CreatePolygon('seta', { shape, sideOrientation: Mesh.DOUBLESIDE }, this.scene, earcut);
    m.position.set(p.x, 0.02, p.z);
    m.rotation.y = Math.atan2(dx, dz);
    m.material = this.arrowMat;
    m.isPickable = false;
    // Grupo de desenho próprio: a seta aparece por cima das peças, como no 2D.
    m.renderingGroupId = 1;
    return m;
  }

  // ---------- selo de classificação ----------

  private updateBadge(): void {
    const cb = this.onBadge;
    if (!cb) return;
    const sq = this.badgeSquare;
    if (!sq) {
      cb(0, 0, false);
      return;
    }
    const m = this.pieces.get(sq);
    const { x, z } = squareToXZ(sq);
    const y = m ? m.getBoundingInfo().boundingBox.maximumWorld.y + 0.2 : 0.3;
    const w = this.engine.getRenderWidth();
    const h = this.engine.getRenderHeight();
    const p = Vector3.Project(
      new Vector3(x, y, z),
      Matrix.Identity(),
      this.scene.getTransformMatrix(),
      this.camera.viewport.toGlobal(w, h),
    );
    const scale = this.canvas.clientWidth / w;
    cb(p.x * scale, p.y * scale, p.z >= 0 && p.z <= 1);
  }

  // ---------- ponteiro ----------

  private pointer(e: PointerEvent): [number, number] {
    const r = this.canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  }

  /** Ponto do plano horizontal y = `height` sob o ponteiro. */
  private pointOnPlane(x: number, y: number, height: number): Vector3 | null {
    const ray = this.scene.createPickingRay(x, y, Matrix.Identity(), this.camera);
    const t = ray.intersectsPlane(new Plane(0, 1, 0, -height));
    return t === null ? null : ray.origin.add(ray.direction.scale(t));
  }

  private pickPiece(x: number, y: number): Mesh | null {
    const hit = this.scene.pick(
      x,
      y,
      (m) => m.isPickable && m.isEnabled() && typeof m.metadata?.square === 'string',
      false,
      this.camera,
    );
    return hit?.hit && hit.pickedMesh ? (hit.pickedMesh as Mesh) : null;
  }

  private onPointer(pi: PointerInfoPre): void {
    const e = pi.event as PointerEvent;
    const [x, y] = this.pointer(e);
    switch (pi.type) {
      case PointerEventTypes.POINTERDOWN: {
        if (this.drag) {
          pi.skipOnPointerObservable = true;
          return;
        }
        if (e.button !== 0) return;
        const mesh = this.pickPiece(x, y);
        const p = mesh ? null : this.pointOnPlane(x, y, 0);
        const square: string | null = mesh ? mesh.metadata.square : p ? xzToSquare(p.x, p.z) : null;
        this.down = { x: e.clientX, y: e.clientY, square, id: e.pointerId };
        if (mesh && this.handlers.canDrag(mesh.metadata.square)) {
          // A peça é nossa: o gesto vira arraste e a câmera não gira.
          pi.skipOnPointerObservable = true;
          this.cancelTweens(mesh);
          this.drag = { mesh, from: mesh.metadata.square, moved: false, id: e.pointerId };
          try {
            this.canvas.setPointerCapture(e.pointerId);
          } catch {
            // sem captura o arraste ainda funciona dentro do canvas
          }
          this.canvas.style.cursor = 'grabbing';
        }
        break;
      }
      case PointerEventTypes.POINTERMOVE: {
        const d = this.drag;
        if (d) {
          pi.skipOnPointerObservable = true;
          if (e.pointerId !== d.id) return;
          if (!d.moved && this.down && Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 5) d.moved = true;
          if (d.moved) {
            const p = this.pointOnPlane(x, y, LIFT_DRAG);
            const lim = BOARD_W / 2 - 0.2;
            if (p) d.mesh.position.set(clamp(p.x, -lim, lim), LIFT_DRAG, clamp(p.z, -lim, lim));
          }
        } else if (e.pointerType === 'mouse' && e.buttons === 0) {
          const m = this.pickPiece(x, y);
          this.canvas.style.cursor = m && this.handlers.canDrag(m.metadata.square) ? 'grab' : '';
        }
        break;
      }
      case PointerEventTypes.POINTERUP: {
        const d = this.drag;
        if (d) {
          pi.skipOnPointerObservable = true;
          if (e.pointerId !== d.id) return;
          this.endDrag();
          if (d.moved) {
            const to = xzToSquare(d.mesh.position.x, d.mesh.position.z);
            const ok = to !== null && to !== d.from && this.handlers.onDrop(d.from, to);
            if (ok) {
              // Normalmente a posição nova chega logo; se não chegar, a peça volta para casa.
              const v = this.positionVersion;
              this.later(() => {
                if (this.positionVersion === v) this.settleAll();
              }, 300);
            } else {
              this.settleAll();
            }
          } else {
            this.handlers.onSquareClick(d.from);
          }
        } else if (this.down && e.pointerId === this.down.id) {
          // Toque curto fora de uma peça nossa: clique na casa. Se arrastou, foi a câmera girando.
          const moved = Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y);
          if (moved < 6 && this.down.square) this.handlers.onSquareClick(this.down.square);
        }
        this.down = null;
        break;
      }
    }
  }

  private endDrag(): void {
    const d = this.drag;
    if (!d) return;
    this.drag = null;
    try {
      this.canvas.releasePointerCapture(d.id);
    } catch {
      // já solta
    }
    this.canvas.style.cursor = '';
  }

  // ---------- quadros sob demanda ----------

  private poke = () => {
    this.framesLeft = FRAMES_AFTER_CHANGE;
  };

  private isBusy(): boolean {
    const cam = this.camera;
    return (
      this.tweens.length > 0 ||
      this.camTween !== null ||
      this.drag !== null ||
      cam.inertialAlphaOffset !== 0 ||
      cam.inertialBetaOffset !== 0 ||
      cam.inertialRadiusOffset !== 0 ||
      this.framesLeft > 0
    );
  }

  private later(f: () => void, ms: number): void {
    const id = window.setTimeout(() => {
      this.timers.delete(id);
      if (!this.disposed) f();
    }, ms);
    this.timers.add(id);
  }

  private listen(
    target: EventTarget,
    type: string,
    f: EventListener,
    opts?: AddEventListenerOptions,
  ): void {
    target.addEventListener(type, f, opts);
    this.cleanup.push(() => target.removeEventListener(type, f, opts));
  }
}
