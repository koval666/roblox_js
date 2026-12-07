import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Scene } from '@babylonjs/core/scene';
import type { World } from './game';

export function createView(engine: AbstractEngine, world: World) {
  const { groundSize, block } = world;
  const scene = new Scene(engine);
  scene.clearColor = Color4.FromHexString('#87D7FFFF');
  scene.fogMode = Scene.FOGMODE_LINEAR;
  scene.fogStart = 10;
  scene.fogEnd = 54;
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

  const cube = CreateBox('block', { size: block.size }, scene);
  const coral = matte('coral', '#FF7047');
  const yellow = matte('yellow', '#FFDD44');
  const shade = CreateGround('shade', { width: block.size * 1.35, height: block.size * 1.25 }, scene);
  shade.material = matte('shaded grass', '#5AA654');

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
  function sync() {
    const { x, z, size } = block;
    cube.position.set(x, size / 2, z);
    cube.material = block.highlighted ? yellow : coral;
    shade.position.set(x + size * 0.175, 0.005, z + size * 0.125);
    camera.position.set(x + 8 * Math.sin(world.yaw), 2.8, z - 8 * Math.cos(world.yaw));
    camera.setTarget(cube.position);
  }
  sync();
  return { scene, sync };
}
