import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { CreateTorus } from '@babylonjs/core/Meshes/Builders/torusBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import type { Scene } from '@babylonjs/core/scene';
import { blockUpperRooms } from './blocks';
import { firePole, firePoleOpening } from './firePole';
import { buildLabels } from './labelsView';
import { publicInteriors } from './publicRooms';
import { schoolAuditoriumId, schoolStage, schoolStageCurtainColor } from './school';
import { localBox, type WallBox } from './structures';

export function buildPublicRooms(scene: Scene) {
  const unit = CreateBox('public-interior-unit', { size: 1 }, scene);
  unit.setEnabled(false);
  const materials = new Map<string, StandardMaterial>();

  for (const { building, parts, rooms } of publicInteriors) {
    const batches = new Map<StandardMaterial, Mesh[]>();
    const hospital = building.id === 'town-hospital';
    const school = building.id === 'town-school';
    const accents = hospital ? '#7FB9D4' : school ? '#BB4843' : building.color;
    const colors = {
      wall: hospital || school ? '#F4F3EF' : '#ECE8DE',
      floor: hospital ? '#EAECEE' : '#BDB5A7',
      finish: hospital ? '#F2F3F2' : school ? '#E6E2D8' : '#D2CCBE',
      step: '#ACA99F',
      guard: '#4A5963',
      trim: accents,
    };

    function solid(bounds: WallBox, color: string) {
      let material = materials.get(color);
      if (!material) {
        material = new StandardMaterial(`public-room-${color}`, scene);
        material.diffuseColor = Color3.FromHexString(color);
        material.specularColor = Color3.Black();
        materials.set(color, material);
      }
      const mesh = unit.clone('public-room-part');
      mesh.setEnabled(true);
      mesh.material = material;
      mesh.position.set(bounds.x, bounds.y + bounds.height / 2, bounds.z);
      mesh.scaling.set(bounds.width, bounds.height, bounds.depth);
      mesh.rotation.y = bounds.yaw;
      const batch = batches.get(material) ?? [];
      batch.push(mesh);
      batches.set(material, batch);
    }

    for (const { kind, bounds, color } of parts) {
      if (kind === 'stairStop') continue;
      if (kind === 'pole') {
        const material = new StandardMaterial('fire-pole-yellow', scene);
        material.diffuseColor = Color3.FromHexString('#FFCA32');
        const shaft = CreateCylinder(firePole.target.id, { diameter: bounds.width, height: bounds.height }, scene);
        shaft.position.set(bounds.x, bounds.y + bounds.height / 2, bounds.z);
        shaft.material = material;
        shaft.isPickable = false;
        shaft.freezeWorldMatrix();

        const metal = new StandardMaterial('fire-pole-metal', scene);
        metal.diffuseColor = Color3.FromHexString('#79848A');
        const base = CreateCylinder('fire-pole-base', { diameter: 0.38, height: 0.045 }, scene);
        base.position.set(bounds.x, bounds.y + 0.0225, bounds.z);
        const rim = CreateTorus('fire-pole-rim', { diameter: 2 * firePoleOpening.radius + 0.03, thickness: 0.065,
          tessellation: 48 }, scene);
        rim.position.set(bounds.x, firePoleOpening.elevation + 0.008, bounds.z);
        for (const mesh of [base, rim]) {
          mesh.material = metal;
          mesh.isPickable = false;
          mesh.freezeWorldMatrix();
        }
        continue;
      }
      if (kind === 'poleGuard') {
        solid({ ...bounds, height: 0.045, width: bounds.width + 0.1, depth: bounds.depth + 0.1 }, '#79848A');
        for (const y of [0.48, 0.86]) {
          solid({ ...bounds, y: bounds.y + y, height: 0.08 }, colors.guard);
        }
        if (bounds.depth > bounds.width) {
          const box = localBox(bounds);
          for (const side of [-1, 1]) {
            solid(box(0, 0, side * (bounds.depth - bounds.width) / 2, bounds.width, bounds.height, bounds.width),
              colors.guard);
          }
        }
        continue;
      }
      if (school && kind === 'guard') {
        const alongZ = bounds.depth > bounds.width;
        const length = alongZ ? bounds.depth : bounds.width;
        const thickness = alongZ ? bounds.width : bounds.depth;
        const box = localBox(bounds);
        const course = 0.14;
        const spacing = length / Math.ceil(length / 0.42);
        const joint = 0.014;
        solid(bounds, '#A18478');
        for (let row = 0; row < 6; row++) {
          for (let offset = -(row % 2) * spacing / 2; offset < length - joint; offset += spacing) {
            const left = Math.max(0, offset) + joint / 2;
            const right = Math.min(length, offset + spacing) - joint / 2;
            const middle = (left + right - length) / 2;
            const span = right - left;
            const y = 0.024 + row * course;
            solid(box(alongZ ? 0 : middle, y, alongZ ? middle : 0,
              alongZ ? thickness + 0.009 : span, course - joint, alongZ ? span : thickness + 0.009), '#8E4A42');
          }
        }
        solid({ ...bounds, y: bounds.y + bounds.height - 0.065, height: 0.065,
          width: bounds.width + 0.06, depth: bounds.depth + 0.06 }, '#E9E1D7');
        continue;
      }
      solid(bounds, color ?? colors[kind]);
      if ((hospital || school) && kind === 'wall' && bounds.height > 2.4) {
        solid({
          ...bounds, y: bounds.y + 1.48, height: hospital ? 0.29 : 0.16,
          width: bounds.width + 0.012, depth: bounds.depth + 0.012,
        }, accents);
      }
      if (kind === 'step') {
        solid({ ...bounds, y: bounds.y + bounds.height, width: bounds.width - 0.04, height: 0.009 },
          color ?? '#C3B9A8');
      }
    }

    if (hospital || school) {
      const box = localBox(building);
      const elevations = new Set(rooms.map(({ bounds }) => bounds.y));
      for (const level of elevations) {
        const wallX = building.width / 2 - 0.245;
        const wallZ = building.depth / 2 - 0.245;
        const band = hospital ? 0.29 : 0.16;
        const y = level + 1.48;
        for (const side of [-1, 1]) {
          solid(box(side * wallX, y, 0, 0.013, band, wallZ * 2), accents);
        }
        const exit = building.rearEntrance;
        const runs = exit && y < exit.at.y + exit.height
          ? [[-wallX, exit.offset - exit.width / 2], [exit.offset + exit.width / 2, wallX]]
          : [[-wallX, wallX]];
        for (const [left, right] of runs) {
          solid(box((left + right) / 2, y, wallZ, right - left, band, 0.013), accents);
        }
      }
      for (const { bounds } of rooms) {
        const box = localBox(bounds);
        for (let x = -bounds.width / 2 + 1; x < bounds.width / 2 - 0.6; x += 3) {
          for (let z = -bounds.depth / 2 + 1; z < bounds.depth / 2 - 0.6; z += 2.4) {
            const size = hospital ? 0.34 : 0.19;
            solid(box(x, 0.008, z, size, 0.004, size), hospital ? '#BBC3C7' : '#666664');
          }
        }
      }
    }

    const security = rooms.find(room => room.id === 'airport-security');
    if (security?.doorway) {
      const { doorway, bounds } = security;
      const frame = localBox({ ...doorway, y: bounds.y });
      const height = doorway.y - bounds.y;
      const opening = doorway.width - 0.04;
      for (const side of [-1, 1]) {
        const x = side * (opening / 2 + 0.09);
        solid(frame(x, 0, 0, 0.18, height, 0.52), '#3F5265');
        solid(frame(x, height - 0.34, -0.27, 0.12, 0.26, 0.03), '#70D7BD');
      }
      solid(frame(0, height - 0.12, 0, opening, 0.1, 0.52), '#3F5265');
    }

    const lobby = rooms.find(room => room.id === 'town-school-lobby');
    if (lobby) {
      const box = localBox(building);
      const z = (lobby.bounds.depth - building.depth) / 2 + 0.24;
      const length = lobby.bounds.depth - 0.72;
      solid(box(0, 0.014, z, 2.44, 0.013, length), '#773840');
      solid(box(0, 0.027, z, 2.29, 0.003, length - 0.15), '#A3454D');
    }

    const auditorium = rooms.find(room => room.id === schoolAuditoriumId);
    if (auditorium) {
      const stage = schoolStage(auditorium.bounds);
      const box = localBox(stage);
      const top = auditorium.bounds.height - 0.28;
      const curtain = schoolStageCurtainColor;
      solid(box(0, top - 0.33, 0, 0.23, 0.33, stage.depth), curtain);
      for (const side of [-1, 1]) {
        for (const [i, x] of [-0.12, 0.04, -0.12].entries()) {
          solid(box(x, stage.height, side * (stage.depth / 2 - 0.12 - i * 0.13),
            0.17, top - stage.height - 0.2, 0.15), curtain);
        }
      }
      solid(box(stage.width / 2 - 0.08, stage.height, 0, 0.1, top - stage.height, stage.depth), '#31394E');
    }

    const janitor = rooms.find(room => room.id === 'town-school-janitor');
    if (janitor) {
      const box = localBox(janitor.bounds);
      const x = janitor.bounds.width / 2 - 1.6;
      const z = -janitor.bounds.depth / 2 + 0.22;
      solid(box(x, 0.05, z, 0.062, 1.45, 0.062), '#AA7B54');
      solid(box(x, 0.015, z, 0.38, 0.13, 0.19), '#554C3D');
      solid(box(x - 0.52, 0.01, z, 0.33, 0.29, 0.31), '#607582');
    }

    const gym = rooms.find(room => room.id === 'town-school-gym');
    if (gym) {
      const box = localBox(gym.bounds);
      const width = gym.bounds.width - 2.2;
      const depth = gym.bounds.depth - 1.8;
      solid(box(0, 0.012, 0, width + 0.55, 0.004, depth + 0.55), '#B78563');
      for (const side of [-1, 1]) {
        solid(box(side * width / 2, 0.017, 0, 0.06, 0.005, depth), '#F8EFDA');
        solid(box(0, 0.017, side * depth / 2, width, 0.005, 0.06), '#F8EFDA');
      }
      solid(box(0, 0.017, 0, 0.06, 0.005, depth), '#F8EFDA');
    }

    const cinema = rooms.find(room => room.id === 'town-plaza-cinema');
    if (cinema) {
      const box = localBox(cinema.bounds);
      solid(box(0, 0.012, 0, cinema.bounds.width - 0.16, 0.005, cinema.bounds.depth - 0.16), '#593044');
    }

    for (const [material, batch] of batches) {
      const mesh = batch.length === 1 ? batch[0] : Mesh.MergeMeshes(batch, true, true);
      if (mesh) {
        mesh.name = `${building.id}-interior-${material.name}`;
        mesh.isPickable = false;
        mesh.freezeWorldMatrix();
      }
    }
    const labels = rooms.flatMap(({ doorway, label }) =>
      doorway ? [{ ...doorway, label, background: '#334653' }] : []);
    const upper = blockUpperRooms.find(room => room.buildingId === building.id);
    if (upper) {
      const { bounds } = rooms.find(room => room.id === upper.id)!;
      const box = localBox(building);
      const placard = box(building.width / 2 - 1.265, bounds.y + 1.65, building.depth / 2 - 0.25,
        1.68, 0.29, 0);
      labels.push({ ...placard, label: upper.label, background: colors.trim });
    }
    buildLabels(scene, `${building.id}-room-labels`, labels);
  }
  unit.dispose();
}
