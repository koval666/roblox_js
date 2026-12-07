import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { World } from './game';
import { buildContactShadow } from './contactShadow';

type Triple = [number, number, number];

// Разворот на 180° за 0,2 с. Сохраняем непрерывный угол даже на границе ±π.
function turnTowards(yaw: number, target: number, seconds: number) {
  const difference = target - yaw;
  const arc = Math.atan2(Math.sin(difference), Math.cos(difference));
  const limit = 5 * Math.PI * seconds;
  return yaw + Math.max(-limit, Math.min(limit, arc));
}

export function buildAvatar(scene: Scene, matte: (name: string, color: string) => StandardMaterial) {
  const root = new TransformNode('player', scene);
  const body = new TransformNode('body', scene);
  body.parent = root;
  const skin = matte('skin', '#FFBE86');
  const hair = matte('hair', '#492B30');
  const ink = matte('ink', '#202137');
  const jacket = matte('jacket', '#FF5937');
  const trim = matte('trim', '#FFAB32');
  const denim = matte('denim', '#33426D');
  const white = matte('canvas', '#FFFAEA');

  const torso = CreateBox('torso', {}, scene);
  torso.parent = body;
  torso.scaling.set(0.66, 0.66, 0.38);
  torso.position.y = 1.06;
  torso.material = jacket;
  function part(name: string, material: StandardMaterial, size: Triple, at: Triple, parent = body) {
    const mesh = torso.clone(name, parent);
    mesh.scaling.set(...size);
    mesh.position.set(...at);
    mesh.material = material;
    return mesh;
  }

  part('head', skin, [0.56, 0.52, 0.5], [0, 1.65, 0]);
  part('hair', hair, [0.62, 0.18, 0.56], [0, 1.92, -0.01]);
  part('nape', hair, [0.59, 0.28, 0.1], [0, 1.73, -0.235]);
  part('fringe', hair, [0.42, 0.14, 0.15], [0.09, 1.86, 0.23]).rotation.z = -0.2;
  part('quiff', hair, [0.32, 0.13, 0.32], [-0.1, 2, 0.09]).rotation.z = 0.18;
  part('smile', ink, [0.14, 0.022, 0.014], [0, 1.535, 0.25]);
  part('hood', trim, [0.55, 0.2, 0.25], [0, 1.29, -0.19]);
  part('zip', white, [0.035, 0.6, 0.015], [0, 1.06, 0.19]);
  const backpack = part('backpack', denim, [0.45, 0.47, 0.2], [0, 1, -0.25]);
  const pocket = part('pocket', trim, [0.33, 0.18, 0.07], [0, 0.92, -0.37]);
  const badge = part('badge', white, [0.1, 0.075, 0.02], [0, 1.1, -0.35]);

  function side(sign: number, name: string) {
    part('eye', ink, [0.048, 0.09, 0.015], [sign * 0.11, 1.67, 0.25]);
    part('cheek', ink, [0.022, 0.04, 0.014], [sign * 0.078, 1.55, 0.25]);
    part('lock', hair, [0.06, 0.22, 0.34], [sign * 0.276, 1.79, -0.04]);
    const arm = new TransformNode(name + 'Arm', scene);
    arm.parent = body;
    arm.position.set(sign * 0.465, 1.26, 0);
    part('sleeve', jacket, [0.25, 0.53, 0.34], [0, -0.14, 0], arm);
    part('cuff', trim, [0.255, 0.08, 0.345], [0, -0.435, 0], arm);
    part('hand', skin, [0.23, 0.19, 0.29], [0, -0.56, 0], arm);
    const leg = new TransformNode(name + 'Leg', scene);
    leg.parent = body;
    leg.position.set(sign * 0.166, 0.75, 0);
    part('jeans', denim, [0.31, 0.31, 0.33], [0, -0.145, 0], leg);
    const knee = new TransformNode(name + 'Knee', scene);
    knee.parent = leg;
    knee.position.y = -0.3;
    part('jeans', denim, [0.31, 0.3, 0.33], [0, -0.15, 0], knee);
    part('shoe', ink, [0.32, 0.14, 0.42], [0, -0.33, 0.04], knee);
    part('sole', white, [0.32, 0.05, 0.42], [0, -0.425, 0.04], knee);
    return { arm, leg, knee };
  }
  const left = side(-1, 'left');
  const right = side(1, 'right');
  const shade = buildContactShadow(scene, 'shade', matte('shadow', '#202137'), true);

  let jump = 0;
  let stroke = 0;
  return (player: World['player'], visible = true, seconds?: number, onFoot = visible, piloting = false) => {
    const { rest, swimming } = player;
    // В кабине координаты игрока уже совпадают с верхом кресла.
    const seatHeight = piloting ? 0 : rest?.kind === 'chair' ? rest.surfaceHeight : undefined;
    const sitting = seatHeight !== undefined;
    const lying = rest?.kind === 'bed';
    root.setEnabled(visible);
    root.position.set(player.x, player.y, player.z);
    root.rotation.y = seconds === undefined ? player.yaw : turnTowards(root.rotation.y, player.yaw, seconds);
    if (onFoot && !rest && player.grounded && !swimming) {
      shade.project(player, root.rotation.y, 0.59, 0.43, 0.6);
    } else shade.hide();
    const airborne = !piloting && !rest && !player.grounded && !swimming;
    if (seconds === undefined) jump = airborne ? 1 : 0;
    else jump = Math.max(0, Math.min(1, jump + (airborne ? 1 : -1) * seconds * 10));
    backpack.setEnabled(!lying && !piloting);
    pocket.setEnabled(!lying && !piloting);
    badge.setEnabled(!lying && !piloting);
    body.rotation.x = lying ? -Math.PI / 2 : 0;
    left.knee.rotation.x = right.knee.rotation.x = sitting ? Math.PI / 2 : 0.9 * jump;
    left.leg.position.y = right.leg.position.y = sitting ? 0.87 : 0.75;
    stroke = swimming ? (stroke + (seconds ?? 0) * (player.walkDistance ? 8 : 4)) % (2 * Math.PI) : 0;
    if (swimming) {
      const paddle = Math.sin(stroke);
      body.position.set(0, -0.96 + 0.045 * Math.cos(stroke * 2), 0);
      body.rotation.x = 0.65;
      left.leg.rotation.x = 0.24 * paddle;
      right.leg.rotation.x = -0.24 * paddle;
      left.knee.rotation.x = right.knee.rotation.x = 0.35;
      left.arm.rotation.x = -0.6 - 0.65 * paddle;
      right.arm.rotation.x = player.held ? -body.rotation.x - Math.PI / 2 - 0.36 : -0.6 + 0.65 * paddle;
      return;
    }
    if (sitting) {
      body.position.set(0, seatHeight - 0.72, piloting ? 0 : 0.1);
      left.leg.rotation.x = right.leg.rotation.x = -Math.PI / 2;
      left.arm.rotation.x = piloting ? -1.12 : -0.22;
      right.arm.rotation.x = player.held ? -Math.PI / 2 : left.arm.rotation.x;
      return;
    }
    if (lying) body.position.set(0, rest.surfaceHeight + 0.26, 0.99);
    else body.position.setAll(0);
    const swing = lying ? 0 : 0.48 * Math.sin(player.walkDistance * Math.PI) * (1 - jump);
    left.leg.rotation.x = swing - 0.55 * jump;
    right.leg.rotation.x = -swing - 0.55 * jump;
    left.arm.rotation.x = -swing - 1.2 * jump;
    right.arm.rotation.x = swing - 1.2 * jump;
    if (player.held) right.arm.rotation.x = lying ? 0 : -Math.PI / 2;
  };
}
