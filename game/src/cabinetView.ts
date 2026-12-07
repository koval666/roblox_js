import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import { cabinetDesign, type Cabinet } from './cabinets';

export function buildCabinets(scene: Scene, cabinets: readonly Cabinet[]): () => void {
  function matte(name: string, color: string) {
    const material = new StandardMaterial(name, scene);
    material.diffuseColor = Color3.FromHexString(color);
    material.specularColor = Color3.Black();
    return material;
  }

  const frame = matte('cabinet-oak', '#94634C');
  const fascia = matte('cabinet-faces', '#79523E');
  const inset = matte('cabinet-inset', '#614131');
  const brass = matte('cabinet-brass', '#D6BC84');
  const { depth, panel, dividerX, cupboardBay, drawerBay, handleY, frontClearance,
    drawerY, drawerHeight, drawerTravel, doorSwing } = cabinetDesign;
  const faceZ = -depth / 2 + panel / 2;
  const gap = 0.012;

  const updates = cabinets.map(({ id, collider, targets }) => {
    const { x, y, z, yaw, width, height } = collider;
    const root = new TransformNode(id, scene);
    root.position.set(x + frontClearance / 2 * Math.sin(yaw), y, z + frontClearance / 2 * Math.cos(yaw));
    root.rotation.y = yaw;

    function box(name: string, material: StandardMaterial, x: number, y: number, z: number,
      width: number, height: number, depth: number, parent = root) {
      const mesh = CreateBox(`${id}-${name}`, { width, height, depth }, scene);
      mesh.parent = parent;
      mesh.position.set(x, y, z);
      mesh.material = material;
      mesh.isPickable = false;
    }

    const insideHeight = height - 2 * panel;
    box('back', inset, 0, height / 2, depth / 2 - panel / 2, width, insideHeight, panel);
    box('base', frame, 0, panel / 2, 0, width, panel, depth);
    box('top', frame, 0, height - panel / 2, 0, width, panel, depth);
    for (const side of [-1, 1]) {
      box(`side-${side}`, frame, side * (width - panel) / 2, height / 2, 0, panel, insideHeight, depth);
    }
    box('divider', frame, dividerX, height / 2, 0, panel, insideHeight, depth);
    const bayWidth = cupboardBay.right - cupboardBay.left;
    const bayX = (cupboardBay.left + cupboardBay.right) / 2;
    box('shelf', frame, bayX, height / 2, 0, bayWidth, panel, depth - 2 * panel);

    const leafWidth = (bayWidth - 3 * gap) / 2;
    const leafHeight = insideHeight - 2 * gap;
    const leaves = [1, -1].map(direction => {
      const edge = direction === 1 ? cupboardBay.left + gap : cupboardBay.right - gap;
      const hinge = new TransformNode(`${id}-hinge-${direction}`, scene);
      hinge.parent = root;
      hinge.position.set(edge, height / 2, faceZ);
      const middle = direction * leafWidth / 2;
      box(`leaf-${direction}`, fascia, middle, 0, 0, leafWidth, leafHeight, panel, hinge);
      box(`inset-${direction}`, inset, middle, 0, -panel / 2, leafWidth - 0.08, leafHeight - 0.12, 0.012, hinge);
      box(`pull-${direction}`, brass, direction * (leafWidth - 0.055), handleY - height / 2, -0.039,
        0.026, 0.16, 0.036, hinge);
      return { hinge, direction };
    });

    const drawerWidth = drawerBay.right - drawerBay.left - 2 * gap;
    const drawerX = (drawerBay.left + drawerBay.right) / 2;
    const bottom = drawerY - drawerHeight / 2 - gap;
    const top = drawerY + drawerHeight / 2 + gap;
    box('drawer-lower-panel', frame, drawerX, (panel + bottom) / 2, faceZ,
      drawerWidth, bottom - panel, panel);
    box('drawer-upper-panel', frame, drawerX, (top + height - panel) / 2, faceZ,
      drawerWidth, height - panel - top, panel);

    const drawer = new TransformNode(`${id}-drawer`, scene);
    drawer.parent = root;
    drawer.position.set(drawerX, drawerY, faceZ);
    box('drawer-face', fascia, 0, 0, 0, drawerWidth, drawerHeight, panel, drawer);
    box('drawer-pull', brass, 0, 0, -0.041, 0.18, 0.027, 0.037, drawer);
    const trayDepth = 0.43;
    const trayHeight = 0.13;
    const trayY = (trayHeight - drawerHeight) / 2 + 0.016;
    box('drawer-bottom', frame, 0, trayY - trayHeight / 2, trayDepth / 2,
      drawerWidth - 0.02, 0.025, trayDepth, drawer);
    box('drawer-back', inset, 0, trayY, trayDepth, drawerWidth - 0.02, trayHeight, 0.025, drawer);
    for (const side of [-1, 1]) {
      box(`drawer-side-${side}`, inset, side * (drawerWidth / 2 - 0.023), trayY, trayDepth / 2,
        0.025, trayHeight, trayDepth, drawer);
    }

    const [cupboardTarget, drawerTarget] = targets;
    return () => {
      for (const { hinge, direction } of leaves) hinge.rotation.y = direction * doorSwing * cupboardTarget.progress;
      drawer.position.z = faceZ - drawerTravel * drawerTarget.progress;
    };
  });

  function sync() {
    for (const update of updates) update();
  }

  sync();
  return sync;
}
