import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Scene } from '@babylonjs/core/scene';
import { buildAvatar } from './avatar';
import { segmentFraction } from './collision';
import { buildStreet } from './streetView';
import { buildDoors } from './doorView';
import type { World } from './game';

export function createView(engine: AbstractEngine, world: World) {
  const { groundSize, player } = world;
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString('#87D7FFFF');
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 21;
  scene.fogEnd = 58;
  scene.fogColor = Color3.FromHexString('#C0E9FF');

  const sky = new HemisphericLight('sky', Vector3.Up(), scene);
  sky.intensity = 0.78;
  sky.groundColor = Color3.FromHexString('#B0B9D9');
  const sun = new DirectionalLight('sun', new Vector3(0.7, -1, 0.5), scene);
  sun.intensity = 0.5;

  function matte(name: string, color: string) {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = Color3.Black();
    return material;
  }

  const ground = CreateGround('ground', { width: groundSize, height: groundSize }, scene);
  ground.material = matte('grass', '#83CC68');

  buildStreet(scene, world.map);
  const syncDoors = buildDoors(scene, world.doors);
  const syncAvatar = buildAvatar(scene, matte);

  // Дальний план виден при любом повороте камеры.
  const hill = CreateIcoSphere('hill', { subdivisions: 2 }, scene);
  hill.material = matte('hills', '#49A881');
  for (let i = 0; i < 14; i++) {
    const angle = i * Math.PI / 7;
    const mesh = i === 0 ? hill : hill.clone('hill');
    mesh.position.set(35 * Math.cos(angle), -2, 35 * Math.sin(angle));
    mesh.scaling.set(11, 6 + (i * 3) % 7, 11);
  }

  const camera = new TargetCamera('camera', Vector3.Zero(), scene);
  camera.fov = 0.85;
  camera.minZ = 0.05;
  const radius = 8.2;
  const target = Vector3.Zero();
  function sync() {
    syncDoors();
    const { x, y, z } = player;
    target.set(x, y + 1, z);
    const horizontal = radius * Math.cos(world.pitch);
    camera.position.set(
      x - horizontal * Math.sin(world.yaw),
      target.y + radius * Math.sin(world.pitch),
      z - horizontal * Math.cos(world.yaw),
    );
    // Оставляем место для ближней плоскости даже при косом взгляде вдоль стены.
    const fraction = segmentFraction(target, camera.position, world.walls, 0.2);
    Vector3.LerpToRef(target, camera.position, fraction, camera.position);
    syncAvatar(player, radius * fraction > 0.8);
    camera.setTarget(target);
  }
  sync();
  return { scene, sync };
}
