import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateDisc } from '@babylonjs/core/Meshes/Builders/discBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { World } from './game';

type Triple = [number, number, number];

export function buildAvatar(scene: Scene, matte: (name: string, color: string) => StandardMaterial) {
  const root = new TransformNode('player', scene);
  const skin = matte('skin', '#FFBE86');
  const hair = matte('hair', '#492B30');
  const ink = matte('ink', '#202137');
  const jacket = matte('jacket', '#FF5937');
  const trim = matte('trim', '#FFAB32');
  const denim = matte('denim', '#33426D');
  const white = matte('canvas', '#FFFAEA');

  const torso = CreateBox('torso', {}, scene);
  torso.parent = root;
  torso.scaling.set(0.66, 0.66, 0.38);
  torso.position.y = 1.06;
  torso.material = jacket;
  function part(name: string, material: StandardMaterial, size: Triple, at: Triple, parent = root) {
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
  part('backpack', denim, [0.45, 0.47, 0.2], [0, 1, -0.25]);
  part('pocket', trim, [0.33, 0.18, 0.07], [0, 0.92, -0.37]);
  part('badge', white, [0.1, 0.075, 0.02], [0, 1.1, -0.35]);

  function side(sign: number, name: string) {
    part('eye', ink, [0.048, 0.09, 0.015], [sign * 0.11, 1.67, 0.25]);
    part('cheek', ink, [0.022, 0.04, 0.014], [sign * 0.078, 1.55, 0.25]);
    part('lock', hair, [0.06, 0.22, 0.34], [sign * 0.276, 1.79, -0.04]);
    const arm = new TransformNode(name + 'Arm', scene);
    arm.parent = root;
    arm.position.set(sign * 0.465, 1.26, 0);
    part('sleeve', jacket, [0.25, 0.53, 0.34], [0, -0.14, 0], arm);
    part('cuff', trim, [0.255, 0.08, 0.345], [0, -0.435, 0], arm);
    part('hand', skin, [0.23, 0.19, 0.29], [0, -0.56, 0], arm);
    const leg = new TransformNode(name + 'Leg', scene);
    leg.parent = root;
    leg.position.set(sign * 0.166, 0.75, 0);
    part('jeans', denim, [0.31, 0.61, 0.33], [0, -0.295, 0], leg);
    part('shoe', ink, [0.32, 0.14, 0.42], [0, -0.63, 0.04], leg);
    part('sole', white, [0.32, 0.05, 0.42], [0, -0.725, 0.04], leg);
    return { arm, leg };
  }
  const left = side(-1, 'left');
  const right = side(1, 'right');
  const shade = CreateDisc('shade', { radius: 0.62, tessellation: 20 }, scene);
  shade.parent = root;
  shade.rotation.x = Math.PI / 2;
  shade.scaling.y = 0.65;
  shade.position.y = 0.005;
  shade.material = matte('shadow', '#202137');
  shade.material.alpha = 0.25;

  return (player: World['player'], visible = true) => {
    root.setEnabled(visible);
    root.position.set(player.x, player.y, player.z);
    root.rotation.y = player.yaw;
    const swing = Math.sin(player.walkDistance * Math.PI);
    left.leg.rotation.x = right.arm.rotation.x = 0.48 * swing;
    right.leg.rotation.x = left.arm.rotation.x = -0.48 * swing;
  };
}
