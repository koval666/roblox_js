import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreatePolyhedron } from '@babylonjs/core/Meshes/Builders/polyhedronBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { WallBox } from './structures';
import { buildTransportShadow } from './transportShadow';
import { ambulance, type Vehicle } from './vehicles';
import { buildAmbulanceBody } from './ambulanceView';

type Point = [x: number, y: number, z: number];

function bevel(halfWidth: number, halfDepth: number, y: number, corner: number): Point[] {
  return [
    [-halfWidth + corner, y, -halfDepth], [-halfWidth, y, -halfDepth + corner],
    [-halfWidth, y, halfDepth - corner], [-halfWidth + corner, y, halfDepth],
    [halfWidth - corner, y, halfDepth], [halfWidth, y, halfDepth - corner],
    [halfWidth, y, -halfDepth + corner], [halfWidth - corner, y, -halfDepth],
  ];
}

export function buildVehicles(scene: Scene, vehicles: readonly Vehicle[], surfaces: readonly WallBox[] = []) {
  function material(name: string, color: string, shine = 0, glow = 0) {
    const result = new StandardMaterial(`vehicle-${name}`, scene);
    result.diffuseColor = Color3.FromHexString(color);
    result.specularColor = Color3.White().scale(shine);
    result.emissiveColor = result.diffuseColor.scale(glow);
    return result;
  }

  const rubber = material('rubber', '#24282D');
  const trim = material('trim', '#303944');
  const glass = material('glass', '#375869', 0.25);
  const reflection = material('glass-reflection', '#68909E', 0.1);
  const tintedGlass = material('tinted-glass', '#161F28', 0.16);
  const tintedReflection = material('tinted-reflection', '#2F434E', 0.08);
  const alloy = material('alloy', '#ABB6BE', 0.24);
  const headlamp = material('headlamp', '#FFEDC4', 0.16, 0.26);
  const taillamp = material('taillamp', '#CE3549', 0.13, 0.22);

  const cars = vehicles.map(vehicle => {
    const { id, model } = vehicle;
    const { width, height, depth, wheelRadius, wheelWidth, track, wheelbase, bodyCorner, lamps, cabin } = model;
    const halfWidth = width / 2;
    const halfDepth = depth / 2;
    const belt = cabin.beltHeight;
    const roof = height - cabin.roofRise;
    const root = new TransformNode(id, scene);
    const batches = new Map<StandardMaterial, Mesh[]>();

    function add(mesh: Mesh, surface: StandardMaterial) {
      mesh.material = surface;
      mesh.isPickable = false;
      const batch = batches.get(surface);
      if (batch) batch.push(mesh);
      else batches.set(surface, [mesh]);
      return mesh;
    }

    function box(name: string, surface: StandardMaterial, position: Point, size: Point) {
      const [width, height, depth] = size;
      const mesh = CreateBox(`${id}-${name}`, { width, height, depth }, scene);
      mesh.position.set(...position);
      return add(mesh, surface);
    }

    function shape(name: string, surface: StandardMaterial, vertex: Point[], face: number[][]) {
      return add(CreatePolyhedron(`${id}-${name}`, { custom: { vertex, face } }, scene), surface);
    }

    function cylinder(name: string, surface: StandardMaterial, position: Point, radius: number, thickness: number) {
      const mesh = CreateCylinder(`${id}-${name}`, { diameter: radius * 2, height: thickness, tessellation: 16 }, scene);
      mesh.position.set(...position);
      return add(mesh, surface);
    }

    function shell(name: string, surface: StandardMaterial, rings: Point[][]) {
      const count = rings[0].length;
      const edge = rings[0].map((_, i) => i);
      const face = [edge.slice().reverse()];
      for (let ring = 1; ring < rings.length; ring++) {
        const lower = (ring - 1) * count;
        const upper = ring * count;
        for (const i of edge) {
          const next = (i + 1) % count;
          face.push([lower + i, lower + next, upper + next, upper + i]);
        }
      }
      face.push(edge.map(i => i + (rings.length - 1) * count));
      shape(name, surface, rings.flat(), face);
    }

    function mount(parent: TransformNode) {
      // Подвижный узел сохраняет положение деталей, объединённых по материалу.
      for (const [surface, batch] of batches) {
        const mesh = batch.length === 1 ? batch[0] : Mesh.MergeMeshes(batch, true)!;
        mesh.name = `${parent.name}-${surface.name}`;
        mesh.parent = parent;
        mesh.isPickable = false;
      }
      batches.clear();
    }

    const wheels = [];
    for (const axle of [-1, 1]) {
      for (const side of [-1, 1]) {
        const pivot = new TransformNode(`${id}-axle-${axle}-${side}`, scene);
        pivot.parent = root;
        pivot.position.set(side * track / 2, wheelRadius, axle * wheelbase / 2);
        const roll = new TransformNode(`${pivot.name}-wheel`, scene);
        roll.parent = pivot;

        function disc(name: string, surface: StandardMaterial, radius: number, thickness: number, center = 0) {
          const mesh = cylinder(name, surface, [side * center, 0, 0], radius, thickness);
          mesh.rotation.z = Math.PI / 2;
        }

        disc('tire', rubber, wheelRadius * 0.96, wheelWidth);
        disc('tread', rubber, wheelRadius, wheelWidth * 0.68);
        disc('rim', alloy, wheelRadius * 0.68, 0.018, wheelWidth / 2);
        disc('rim-inset', trim, wheelRadius * 0.54, 0.012, wheelWidth / 2 + 0.011);
        disc('hub', alloy, wheelRadius * 0.205, 0.016, wheelWidth / 2 + 0.02);
        for (let spoke = 0; spoke < 5; spoke++) {
          const angle = spoke * Math.PI * 2 / 5;
          const r = wheelRadius * 0.365;
          const mesh = box('spoke', alloy, [side * (wheelWidth / 2 + 0.02), r * Math.cos(angle), r * Math.sin(angle)],
            [0.017, wheelRadius * 0.49, wheelRadius * 0.084]);
          mesh.rotation.x = angle;
        }
        mount(roll);
        wheels.push({ pivot, roll, front: axle > 0, index: wheels.length });
      }
    }
    const shadow = buildTransportShadow(scene, id, vehicle.collider, surfaces);
    if (model === ambulance) {
      buildAmbulanceBody(scene, id, vehicle.color).parent = root;
      return { vehicle, root, wheels, shadow };
    }

    const paint = material(`${id}-paint`, vehicle.color, 0.23);
    const fenderHeight = Math.min(wheelRadius * 2 + 0.025, belt - 0.12);
    shell('body', paint, [
      bevel(halfWidth * 0.89, halfDepth - 0.08, fenderHeight, bodyCorner),
      bevel(halfWidth * 0.965, halfDepth - 0.035, fenderHeight + 0.055, bodyCorner),
      bevel(halfWidth * 0.965, halfDepth - 0.15, belt - 0.045, bodyCorner + 0.01),
      bevel(halfWidth * 0.91, halfDepth - 0.30, belt, bodyCorner - 0.01),
    ]);
    const sillLength = wheelbase - wheelRadius * 2 - 0.12;
    box('floor', trim, [0, 0.40, 0], [width * 0.82, 0.26, depth * 0.86]);
    box('sills', paint, [0, (fenderHeight + 0.32) / 2, 0],
      [width * 0.947, fenderHeight - 0.30, sillLength]);

    // Кромки арок повторяют фасеты шин, оставляя место для поворота передних колёс.
    for (const side of [-1, 1]) {
      for (const axle of [-1, 1]) {
        const x = side * halfWidth * 0.962;
        const z = axle * wheelbase / 2;
        const arcRadius = wheelRadius + 0.086;
        const vertices: Point[] = [];
        const faces: number[][] = [];
        for (let i = 0; i <= 8; i++) {
          const angle = Math.PI * i / 8;
          for (const radius of [arcRadius, arcRadius - 0.045]) {
            vertices.push([x, wheelRadius + radius * Math.sin(angle), z + radius * Math.cos(angle)]);
          }
          if (i === 0) continue;
          const quad = [2 * i - 2, 2 * i - 1, 2 * i + 1, 2 * i];
          faces.push(side > 0 ? quad : quad.reverse());
        }
        shape('arch', trim, vertices, faces);
      }
      const flank = side * halfWidth * 0.967;
      box('side-molding', alloy, [flank, belt - 0.08, 0], [0.022, 0.019, sillLength - 0.08]);
      const doorSeam = cabin.glazing === 'cargo' ? 0.48 : -0.22;
      box('door-seam', trim, [side * halfWidth * 0.95, 0.51, doorSeam], [0.015, 0.36, 0.017]);
      const handles = cabin.glazing === 'cargo' ? [-0.08, 0.62] : [-0.87, 0.25];
      for (const z of handles) {
        box('door-handle', alloy, [flank, belt - 0.122, z], [0.022, 0.026, 0.14]);
      }
      box('mirror-stem', trim, [side * halfWidth * 0.88, belt + 0.08, cabin.frontBase - 0.17], [0.16, 0.045, 0.07]);
      box('mirror', paint, [side * halfWidth * 0.945, belt + 0.105, cabin.frontBase - 0.16], [0.12, 0.086, 0.15]);
      box('mirror-glass', reflection, [side * halfWidth * 0.945, belt + 0.105, cabin.frontBase - 0.236],
        [0.092, 0.058, 0.009]);
    }

    const bottom: Point[] = [
      [-halfWidth * 0.88, belt - 0.012, cabin.rearBase], [-halfWidth * 0.88, belt - 0.012, cabin.frontBase],
      [halfWidth * 0.88, belt - 0.012, cabin.frontBase], [halfWidth * 0.88, belt - 0.012, cabin.rearBase],
    ];
    const top: Point[] = [
      [-halfWidth * cabin.roofWidth, roof, cabin.rearRoof], [-halfWidth * cabin.roofWidth, roof, cabin.frontRoof],
      [halfWidth * cabin.roofWidth, roof, cabin.frontRoof], [halfWidth * cabin.roofWidth, roof, cabin.rearRoof],
    ];
    shell('pillars', cabin.glazing === 'standard' ? trim : paint, [bottom, top]);
    const roofRings = [top];
    if (cabin.glazing === 'dark') {
      roofRings.push(top.map(([x, , z]) => [x * 0.94, roof + cabin.roofRise * 0.66, z * 0.94]));
    }
    const crown = cabin.glazing === 'dark' ? 0.82 : 0.96;
    roofRings.push(top.map(([x, , z]) => [x * crown, height, z * crown]));
    shell('roof', paint, roofRings);

    // Интерполяция по грани кабины прижимает стёкла и блики к её скатам.
    for (let side = 0; side < bottom.length; side++) {
      const next = (side + 1) % bottom.length;
      const [dx, dz] = [[-1, 0], [0, 1], [1, 0], [0, -1]][side];
      function panel(u: number, v: number, offset: number): Point {
        function at(axis: number) {
          const lower = bottom[side][axis] * (1 - u) + bottom[next][axis] * u;
          const upper = top[side][axis] * (1 - u) + top[next][axis] * u;
          return lower * (1 - v) + upper * v;
        }
        return [at(0) + offset * dx, at(1), at(2) + offset * dz];
      }

      const sideWindow = side % 2 === 0;
      let panes = sideWindow ? [[0.07, 0.49], [0.53, 0.94]] : [[0.055, 0.945]];
      let low = 0.09;
      let high = 0.92;
      if (cabin.glazing === 'dark' && side === 3) {
        panes = [[0.16, 0.84]];
        low = 0.23;
        high = 0.86;
      }
      if (cabin.glazing === 'cargo') {
        if (sideWindow) panes = side === 0 ? [[0.63, 0.94]] : [[0.06, 0.37]];
        if (side === 3) {
          panes = [[0.08, 0.485], [0.515, 0.92]];
          low = 0.32;
          high = 0.82;
          shape('rear-door-seam', trim, [panel(0.497, 0, 0.007), panel(0.503, 0, 0.007),
            panel(0.503, 0.95, 0.007), panel(0.497, 0.95, 0.007)], [[0, 1, 2, 3]]);
        }
      }
      const glazing = cabin.glazing === 'dark' ? tintedGlass : glass;
      const glint = cabin.glazing === 'dark' ? tintedReflection : reflection;
      for (const [start, end] of panes) {
        shape('glass', glazing, [panel(start, low, 0.006), panel(end, low, 0.006),
          panel(end, high, 0.006), panel(start, high, 0.006)], [[0, 1, 2, 3]]);
        shape('reflection', glint, [panel(start, low + (high - low) * 0.506, 0.009),
          panel(end, low + (high - low) * 0.783, 0.009),
          panel(end, high - 0.01, 0.009), panel(start, high - 0.01, 0.009)], [[0, 1, 2, 3]]);
      }
    }

    for (const end of [-1, 1]) {
      // Накладка выступает на 12 мм над краской, номер ещё на 5 мм над накладкой.
      const bumper = end * (halfDepth - 0.112);
      box('bumper', paint, [0, fenderHeight - 0.10, bumper], [width * 0.84, 0.23, 0.19]);
      box('bumper-insert', trim, [0, fenderHeight - 0.145, end * (halfDepth - 0.021)], [width * 0.75, 0.11, 0.032]);
      for (const side of [-1, 1]) {
        if (lamps === 'round') {
          const x = side * halfWidth * 0.64;
          const y = belt - 0.185;
          if (end > 0) {
            cylinder('headlamp-rim', alloy, [x, y, halfDepth - 0.046], 0.145, 0.075).rotation.x = Math.PI / 2;
            cylinder('headlamp-lens', headlamp, [x, y, halfDepth - 0.012], 0.110, 0.020).rotation.x = Math.PI / 2;
          } else {
            box('taillamp', taillamp, [x, y, -halfDepth + 0.025], [0.23, 0.105, 0.045]);
          }
          continue;
        }
        if (lamps === 'vertical' && end < 0) {
          const x = side * halfWidth * 0.72;
          box('taillamp-housing', trim, [x, belt + 0.06, -halfDepth + 0.175], [0.18, 0.38, 0.33]);
          box('taillamp-lens', taillamp, [x, belt + 0.08, -halfDepth + 0.024], [0.13, 0.26, 0.04]);
          continue;
        }
        const housing = box('lamp-housing', trim, [side * halfWidth * 0.65, belt - 0.135, end * (halfDepth - 0.12)],
          [width * 0.255, 0.14, 0.17]);
        housing.rotation.y = side * end * 0.10;
        box('lamp-lens', end > 0 ? headlamp : taillamp,
          [side * halfWidth * 0.65, belt - 0.128, end * (halfDepth - 0.033)], [width * 0.226, 0.092, 0.042]);
      }
    }
    box('grille', trim, [0, belt - 0.15, halfDepth - 0.054], [width * 0.35, 0.16, 0.10]);
    const grilleBar = lamps === 'round' ? width * 0.51 : width * 0.32;
    box('grille-bar', alloy, [0, belt - 0.134, halfDepth - 0.006], [grilleBar, 0.017, 0.012]);
    box('plate', headlamp, [0, fenderHeight - 0.101, -halfDepth + 0.008], [0.28, 0.093, 0.016]);
    mount(root);

    return { vehicle, root, wheels, shadow };
  });

  function sync() {
    for (const { vehicle, root, wheels, shadow } of cars) {
      shadow(vehicle);
      root.position.set(vehicle.x, vehicle.y + vehicle.lift, vehicle.z);
      root.rotation.set(-vehicle.pitch, vehicle.yaw, vehicle.roll);
      for (const { pivot, roll, front, index } of wheels) {
        pivot.position.y = vehicle.model.wheelRadius + vehicle.suspension[index];
        pivot.rotation.y = front ? vehicle.steering : 0;
        roll.rotation.x = vehicle.wheelAngle;
      }
    }
  }
  sync();
  return sync;
}
