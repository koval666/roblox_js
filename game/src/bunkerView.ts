import { Matrix } from '@babylonjs/core/Maths/math.vector';
import { CreateBoxVertexData } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { VertexData } from '@babylonjs/core/Meshes/mesh.vertexData';
import type { Scene } from '@babylonjs/core/scene';
import { bunkerEntrance, bunkerFurniture, bunkerParts, type createBunker } from './bunker';
import { geometry } from './parkView';
import { localBox, type WallBox } from './structures';

function drawRamp(draw: ReturnType<typeof geometry>, bounds: WallBox, color: string) {
  const { x, y, z, width, height, depth, yaw } = bounds;
  const data = CreateBoxVertexData({ width, height, depth });
  const vertices = data.positions!;
  for (let i = 1; i < vertices.length; i += 3) {
    if (vertices[i] > 0) vertices[i] = height * vertices[i + 1] / depth;
  }
  VertexData.ComputeNormals(vertices, data.indices!, data.normals!);
  draw.add(data.transform(Matrix.RotationY(yaw).setTranslationFromFloats(x, y + height / 2, z)), color);
}

export function buildBunker(scene: Scene, { panel }: ReturnType<typeof createBunker>) {
  const { id } = bunkerEntrance;
  const at = localBox(bunkerEntrance);
  const draw = geometry();
  const glow = geometry();
  const frame = '#343E3D';
  const accent = '#D6A860';
  const lamp = '#F3E2B7';
  for (const bounds of bunkerParts) {
    if (bounds.surface === 'ramp') drawRamp(draw, bounds, bounds.color);
    else draw.box(bounds, bounds.color);
  }
  const strata = [
    { y: 0.49, height: 0.15, color: '#87664B' },
    { y: 1.38, height: 0.085, color: '#A2815C' },
    { y: 2.11, height: 0.105, color: '#8C6A4C' },
  ];
  for (const { y, height, color } of strata) {
    draw.box(at(-2.675, y, -0.33, 2.65, height, 0.02), color);
    draw.box(at(3.675, y, -0.33, 4.65, height, 0.02), color);
  }

  for (const z of [1.8, 5.7, 9.4]) {
    draw.box(at(1, 3.1, z, 7.2, 0.14, 0.18), frame);
    glow.box(at(1, 3.045, z, 2.35, 0.065, 0.13), lamp);
  }
  draw.box(at(-3.57, 1.77, 5.5, 0.07, 0.12, 10.6), accent);
  draw.box(at(1, 1.77, 10.6, 9.35, 0.12, 0.06), accent);

  const { console, storage, bench } = bunkerFurniture;
  draw.box(console, console.color);
  const desk = localBox(console);
  draw.box(desk(0, 1.06, 0, 2.05, 0.09, 1.25), '#738585');
  for (const x of [-0.49, 0.49]) {
    draw.box(desk(x, 1.15, 0.26, 0.83, 0.51, 0.18), frame);
    glow.box(desk(x, 1.23, 0.155, 0.67, 0.34, 0.033), '#6BAE9C');
  }
  for (const rack of storage) {
    draw.box(rack, rack.color);
    const cabinet = localBox(rack);
    for (const y of [0.33, 1, 1.67]) {
      draw.box(cabinet(-0.53, y, 0, 0.055, 0.53, 1.76), '#425755');
      draw.box(cabinet(-0.57, y + 0.36, 0, 0.045, 0.06, 0.36), '#B6BAB1');
    }
  }
  draw.box(bench, bench.color);
  draw.box(localBox(bench)(0, 0.56, 0, 0.96, 0.1, 3.08), '#AC9570');

  const chart = at(0.65, 1.3, 10.59, 2.52, 1.31, 0.06);
  draw.box(chart, frame);
  const plotting = localBox(chart);
  draw.box(plotting(0, 0.09, -0.04, 2.33, 1.13, 0.035), '#526B66');
  for (const [x, y, width] of [[-0.33, 0.92, 1.26], [0.23, 0.69, 1.43], [-0.22, 0.37, 1.2]]) {
    draw.box(plotting(x, y, -0.065, width, 0.04, 0.013), '#9DB29D');
    draw.box(plotting(x + width / 2, y - 0.03, -0.068, 0.105, 0.105, 0.017), accent);
  }
  draw.finish(scene, id);
  glow.finish(scene, `${id}-lights`, '#373C30');

  const sliding = geometry();
  const leaf = { ...panel, x: 0, y: 0, z: 0 };
  sliding.box(leaf, panel.color);
  const leafBox = localBox(leaf);
  for (const { y, height, color } of strata) {
    sliding.box(leafBox(0, y - panel.y, -panel.depth / 2 - 0.004, panel.width, height, 0.01), color);
  }
  const mesh = sliding.finish(scene, `${id}-panel`);
  mesh.unfreezeWorldMatrix();
  function sync() {
    mesh.position.set(panel.x, panel.y, panel.z);
  }
  sync();
  return sync;
}
