import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3 } from '@babylonjs/core/Maths/math.color';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateCylinder } from '@babylonjs/core/Meshes/Builders/cylinderBuilder';
import { Mesh } from '@babylonjs/core/Meshes/mesh';
import { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import type { Scene } from '@babylonjs/core/scene';
import type { CarryItem } from './carry';
import { buildCarry } from './carryView';
import { buildLabels } from './labelsView';
import type { Pose } from './map';
import type { PublicFurnishings, PublicProp } from './publicFurniture';
import { localBox } from './structures';

const chalk = '#F3EFE5';
const metal = '#A9B7C1';
const steel = '#586471';
const slate = '#34404E';
const black = '#20252C';
const glass = '#6697AE';
const oak = '#BD8864';
const walnut = '#795542';
const blue = '#729CB7';
const red = '#B74049';
const gold = '#D6AC5C';
const leaf = '#528158';
const burgundy = '#712B42';

type Part = (color: string, x: number, y: number, z: number, width: number, height: number, depth: number,
  parent?: TransformNode) => void;

function buildProp(scene: Scene, { kind, bounds, cabinet }: PublicProp, part: Part) {
  const { width: w, height: h, depth: d, yaw } = bounds;

  function legs(color: string, height: number, spread = d - 0.14) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) {
      part(color, x * (w / 2 - 0.085), 0, z * spread / 2, 0.09, height, 0.09);
    }
  }

  function monitor(x: number, base: number, z: number) {
    part(black, x, base, z, 0.24, 0.025, 0.17);
    part(black, x, base + 0.025, z, 0.07, 0.12, 0.06);
    part(black, x, base + 0.14, z, 0.53, 0.29, 0.045);
    part(glass, x, base + 0.165, z + 0.024, 0.47, 0.24, 0.009);
  }

  function plant(x: number, base: number, z: number, blossom = false) {
    const size = blossom ? 0.2 : 0.36;
    part(blossom ? chalk : walnut, x, base, z, size, size, size);
    part(leaf, x, base + size, z, size * 0.17, size * 1.2, size * 0.17);
    part(leaf, x - size * 0.24, base + size * 1.27, z, size * 0.47, size * 0.3, size * 0.44);
    part(blossom ? red : leaf, x + size * 0.08, base + size * 1.86, z, size * 0.77, size * 0.56, size * 0.7);
  }

  switch (kind) {
    case 'motelCounter':
      part('#514641', 0, 0.04, 0, w - 0.12, h - 0.14, d - 0.08);
      part('#DDD0BB', 0, h - 0.1, 0, w, 0.1, d);
      for (const x of [-1.24, -0.62, 0, 0.62, 1.24]) part('#66534B', x, 0.27, 0.39, 0.035, 0.76, 0.045);
      monitor(-0.78, h, -0.1);
      plant(1.18, h, -0.1, true);
      break;
    case 'motelBath':
      part('#6E5040', 0, 0, 0, w, 0.2, d);
      part('#88705A', 0, 0.2, 0, w - 0.24, 0.16, d - 0.23);
      part('#596D67', 0, 0.39, 0, w - 0.63, 0.06, d - 0.65);
      part('#829994', 0, 0.447, 0, w - 0.72, 0.025, d - 0.67);
      for (const side of [-1, 1]) {
        part('#997B61', side * (w / 2 - 0.25), 0.35, 0, 0.25, h - 0.35, d - 0.27);
        part('#997B61', 0, 0.35, side * (d / 2 - 0.24), w - 0.75, h - 0.35, 0.21);
        part('#A0B4AD', side * 0.42, 0.472, side * 0.16, 0.19, 0.007, 0.09);
      }
      break;
    case 'motelBed':
      part('#A98767', 0, 0, 0, w - 0.08, 0.44, d - 0.06);
      part(chalk, 0, 0.44, 0, w - 0.12, 0.15, d - 0.1);
      part('#8C6852', 0, 0.59, 0.25, w - 0.12, 0.055, d - 0.64);
      part('#9D795C', 0, 0.16, -d / 2 + 0.08, w, h - 0.16, 0.15);
      for (const side of [-1, 1]) part(chalk, side * w * 0.23, 0.59, -d * 0.32, w * 0.39, 0.085, 0.39);
      break;
    case 'motelSofa':
      part('#D5C6AA', 0, 0.13, 0, w, 0.44, d - 0.1);
      part(chalk, 0, 0.5, -d / 2 + 0.1, w - 0.13, h - 0.5, 0.19);
      for (const side of [-1, 1]) {
        part('#EAE0CB', side * (w / 2 - 0.09), 0.52, 0.04, 0.18, 0.28, d - 0.07);
        part(chalk, side * w / 4, 0.56, 0.09, w / 2 - 0.18, 0.08, d - 0.32);
      }
      break;
    case 'motelTv':
      part(chalk, 0, 0, 0, w, 0.53, d);
      part('#D6CDBD', 0, 0.42, 0.03, w - 0.08, 0.13, d - 0.04);
      part(black, 0, 0.73, -0.04, w - 0.24, h - 0.73, 0.09);
      part('#363B42', 0, 0.78, 0.011, w - 0.36, h - 0.85, 0.018);
      break;
    case 'cinemaScreen':
      part(black, 0, 0, -0.025, w, h, d - 0.05);
      part(chalk, 0, 0.86, d / 2 - 0.045, w - 0.66, 1.91, 0.045);
      for (const side of [-1, 1]) {
        for (const pleat of [0.085, 0.19]) {
          part(burgundy, side * (w / 2 - pleat), 0.32, d / 2 - 0.1, 0.1, 2.76, 0.18);
        }
      }
      part(burgundy, 0, h - 0.23, d / 2 - 0.1, w, 0.23, 0.18);
      break;
    case 'cinemaPoster':
      part(black, 0, 0.94, 0, w, h - 0.94, d);
      part('#353859', 0, 0.99, d / 2, w - 0.08, h - 1.04, 0.012);
      part(gold, 0.37, 1.82, d / 2 + 0.01, 0.18, 0.17, 0.018);
      part(chalk, -0.27, 1.47, d / 2 + 0.01, 0.17, 0.48, 0.018);
      part(blue, -0.27, 1.58, d / 2 + 0.022, 0.27, 0.19, 0.014);
      break;
    case 'popcornCounter':
      part(burgundy, 0, 0, 0, w - 0.065, h - 0.075, d - 0.08);
      part(walnut, 0, h - 0.075, 0, w, 0.075, d);
      part(red, -0.33, h, -0.12, 0.69, 0.09, 0.52);
      part(red, -0.33, h + 0.51, -0.12, 0.69, 0.10, 0.52);
      part(glass, -0.33, h + 0.09, -0.35, 0.62, 0.42, 0.035);
      for (const side of [-1, 1]) {
        part(red, -0.33 + side * 0.31, h + 0.09, -0.12, 0.044, 0.42, 0.48);
      }
      part('#F6DA8D', -0.33, h + 0.09, -0.14, 0.52, 0.16, 0.37);
      part(chalk, -0.32, h + 0.25, -0.19, 0.22, 0.058, 0.21);
      break;
    case 'cinemaSeat':
      part(black, 0, 0, 0, w - 0.12, 0.135, d - 0.05);
      part(burgundy, 0, 0.135, -0.035, w - 0.13, 0.35, d - 0.13);
      part(red, 0, 0.485, 0.035, w - 0.14, 0.075, d - 0.15);
      part(burgundy, 0, 0.49, -d / 2 + 0.09, w - 0.09, h - 0.49, 0.17);
      for (const side of [-1, 1]) {
        part(black, side * (w / 2 - 0.06), 0.13, -0.01, 0.115, 0.6, d - 0.13);
      }
      break;
    case 'bakery':
    case 'butcher': {
      const bread = kind === 'bakery';
      part(bread ? oak : metal, 0, 0, 0, w, 0.67, d);
      part(chalk, 0, 0.67, 0, w, 0.06, d);
      part(bread ? walnut : red, 0, 0.45, d / 2, w, 0.14, 0.02);
      for (const side of [-1, 1]) part(steel, side * (w / 2 - 0.04), 0.73, 0, 0.06, 0.44, d);
      part(glass, 0, 1.17, 0, w, 0.03, d);
      for (const x of [-0.46, 0, 0.46]) {
        part(bread ? gold : red, x, 0.73, 0, 0.36, 0.12, 0.58);
        part(bread ? '#E9C881' : '#EFAC9F', x, 0.85, 0, 0.26, 0.055, 0.46);
      }
      break;
    }
    case 'chair':
    case 'clinicChair':
    case 'officeChair': {
      const color = kind === 'clinicChair' ? blue : kind === 'officeChair' ? black : red;
      legs(steel, 0.52);
      part(color, 0, 0.49, 0, w - 0.05, 0.08, d - 0.12);
      part(color, 0, 0.55, -d / 2 + 0.07, w - 0.05, h - 0.55, 0.13);
      for (const side of [-1, 1]) {
        part(steel, side * (w / 2 - 0.047), 0.56, -0.19, 0.07, 0.22, 0.07);
        part(color, side * (w / 2 - 0.046), 0.74, -0.10, 0.09, 0.065, d * 0.64);
      }
      break;
    }
    case 'bed':
    case 'dentalChair':
    case 'clinicBed': {
      const clinical = kind !== 'bed';
      const frame = clinical ? metal : walnut;
      legs(frame, 0.43);
      part(frame, 0, 0.37, 0, w, 0.13, d - 0.1);
      part(chalk, 0, 0.5, 0, w - 0.06, 0.09, d - 0.13);
      part(clinical ? blue : gold, 0, 0.59, d * 0.15, w - 0.055, 0.045, d * 0.62);
      part(chalk, 0, 0.59, -d * 0.32, w * 0.7, 0.095, d * 0.21);
      part(frame, 0, 0.36, -d / 2 + 0.045, w, h - 0.36, 0.09);
      if (clinical) {
        for (const side of [-1, 1]) part(metal, side * (w / 2 - 0.035), 0.68, 0.05, 0.055, 0.094, 0.89);
      }
      break;
    }
    case 'curtain':
      part(metal, 0, h - 0.06, 0, w, 0.06, d);
      for (const z of [-1, 1]) part(metal, 0, 0, z * (d / 2 - 0.035), 0.07, h, 0.07);
      for (const [i, z] of [-0.375, -0.125, 0.125, 0.375].entries()) {
        part(i % 2 ? blue : '#8295A6', (i % 2 - 0.5) * w * 0.27, 0.25, z * d,
          w * 0.56, h - 0.32, d * 0.251);
      }
      break;
    case 'desk':
    case 'schoolDesk':
    case 'computer':
    case 'artDesk':
    case 'labBench': {
      const lab = kind === 'labBench';
      const classroom = kind === 'schoolDesk';
      const level = kind === 'desk' || classroom ? h : 0.79;
      legs(steel, level - 0.07);
      part(lab ? slate : classroom ? chalk : oak, 0, level - 0.08, 0, w, 0.08, d);
      part(lab || classroom ? metal : walnut, 0, level - 0.31, -d * 0.25, w - 0.14, 0.24, 0.06);
      if (kind === 'computer') {
        monitor(w * 0.16, level, -0.17);
        part(black, w * 0.16, level, 0.17, 0.39, 0.035, 0.14);
      }
      if (kind === 'artDesk') {
        for (const sign of [-1, 1]) part(walnut, sign * 0.24, level, -0.12, 0.045, 0.69, 0.06);
        part(chalk, 0, 0.9, -0.06, 0.57, 0.51, 0.045);
        part(blue, -0.055, 1.06, -0.033, 0.23, 0.16, 0.008);
        part(red, 0.07, 0.95, -0.032, 0.18, 0.2, 0.009);
      }
      if (lab) {
        for (const [i, color] of [blue, leaf, gold].entries()) {
          part(color, (i - 1) * 0.19 - 0.27, level, -0.06, 0.11, 0.22 - i * 0.032, 0.1);
          part(chalk, (i - 1) * 0.19 - 0.27, level + 0.22 - i * 0.032, -0.06, 0.07, 0.035, 0.07);
        }
        part(metal, 0.42, level, -0.12, 0.06, 0.22, 0.06);
        part(metal, 0.42, level + 0.2, -0.05, 0.06, 0.05, 0.16);
      }
      break;
    }
    case 'reception':
    case 'clinicDesk': {
      const clinic = kind === 'clinicDesk';
      part(oak, 0, 0.045, 0, w - 0.15, 0.55, d - 0.075);
      part(clinic ? chalk : slate, 0, 0.59, 0, w - 0.12, 0.47, d - 0.075);
      part(chalk, 0, 1.06, 0, w, 0.08, d);
      monitor(-w * 0.27, 1.14, -0.11);
      if (clinic) monitor(w * 0.06, 1.14, -0.11);
      if (clinic) plant(w * 0.35, 1.14, 0.14, true);
      break;
    }
    case 'whiteboard':
      part(steel, 0, 1.08, -0.025, w, h - 1.08, 0.075);
      part('#F8F7F4', 0, 1.13, 0.019, w - 0.09, h - 1.22, 0.018);
      part(metal, 0, 1.085, 0.04, w, 0.035, d - 0.06);
      break;
    case 'blackboard':
      part(walnut, 0, 0.94, 0, w, h - 0.94, 0.12);
      part('#466765', 0, 0.985, 0.065, w - 0.09, h - 1.04, 0.023);
      part(walnut, 0, 0.93, 0.05, w, 0.04, d);
      part(chalk, w * 0.22, 0.97, 0.075, 0.11, 0.02, 0.025);
      break;
    case 'shelves':
    case 'bookcase': {
      const books = kind === 'bookcase';
      const body = books ? walnut : steel;
      part(body, 0, 0, -d / 2 + 0.018, w, h, 0.036);
      for (const side of [-1, 1]) part(body, side * (w / 2 - 0.033), 0, 0, 0.066, h, d);
      for (const [row, y] of [0.085, 0.55, 1.02, 1.47, h - 0.065].entries()) {
        part(body, 0, y, 0, w, 0.065, d);
        if (y > h - 0.1) continue;
        for (const [i, color] of [gold, blue, red, chalk].entries()) {
          const width = books ? 0.085 : 0.18;
          part(color, (i - 1.5) * (width + 0.038) + (row % 2 - 0.5) * w * 0.29, y + 0.065, 0.02,
            width, 0.25 - i * 0.023, d * (books ? 0.64 : 0.76));
        }
      }
      break;
    }
    case 'display':
      part(slate, 0, 0, 0, w, 0.69, d);
      part(metal, 0, 0.69, 0, w, 0.06, d);
      part(glass, 0, 0.75, -d / 2 + 0.04, w, 0.42, 0.045);
      part(glass, 0, 1.16, 0, w, 0.035, d);
      for (const sign of [-1, 1]) part(chalk, sign * w * 0.24, 0.75, 0.04, w * 0.24, 0.23, d * 0.54);
      break;
    case 'lockers':
    case 'wardrobe': {
      const locker = kind === 'lockers';
      const color = locker ? red : walnut;
      const inside = locker ? '#772934' : '#5E4236';
      const bodyDepth = 0.38;
      const front = -d / 2 + bodyDepth;
      part(inside, 0, 0, -d / 2 + 0.025, w, h, 0.05);
      for (const x of [-1, 1]) part(color, x * (w / 2 - 0.028), 0, (front - d / 2) / 2, 0.055, h, bodyDepth);
      for (const y of [0, 0.86, h - 0.055]) part(color, 0, y, (front - d / 2) / 2, w, 0.055, bodyDepth);
      part(color, 0, 0.055, front - 0.018, w - 0.115, 0.50, 0.038);

      const leafWidth = (w - 0.12) / 2;
      const updates = [-1, 1].map(sign => {
        const hinge = new TransformNode(`${cabinet!.id}-hinge-${sign}`, scene);
        const at = localBox(bounds)(sign * (w / 2 - 0.061), 0, front - 0.018, 0, 0, 0);
        hinge.position.set(at.x, at.y, at.z);
        hinge.rotation.y = yaw;
        const middle = -sign * leafWidth / 2;
        part(color, middle, 0.92, 0, leafWidth - 0.018, h - 0.985, 0.043, hinge);
        part(locker ? metal : gold, -sign * (leafWidth - 0.072), 1.32, 0.038, 0.047, 0.13, 0.034, hinge);
        if (locker) {
          for (const y of [1.57, 1.63, 1.69]) part(inside, middle, y, 0.025, leafWidth * 0.49, 0.017, 0.01, hinge);
        }
        return { hinge, sign };
      });
      const drawer = new TransformNode(`${cabinet!.id}-drawer-model`, scene);
      drawer.rotation.y = yaw;
      part(color, 0, 0.57, 0, w - 0.12, 0.28, 0.048, drawer);
      part(locker ? metal : gold, w * 0.27, 0.7, 0.042, 0.16, 0.035, 0.04, drawer);
      part(inside, 0, 0.57, -0.17, w - 0.13, 0.042, 0.36, drawer);
      const at = localBox(bounds);
      const [door, tray] = cabinet!.targets;
      return { nodes: [...updates.map(({ hinge }) => hinge), drawer], sync: () => {
        for (const { hinge, sign } of updates) hinge.rotation.y = yaw + sign * Math.PI * 0.35 * door.progress;
        const { x, y, z } = at(0, 0, front + 0.29 * tray.progress, 0, 0, 0);
        drawer.position.set(x, y, z);
      } };
    }
    case 'clothing':
      part(steel, 0, 0, 0, w, 0.075, d);
      for (const side of [-1, 1]) part(steel, side * (w / 2 - 0.04), 0.07, -0.05, 0.07, h - 0.07, 0.07);
      part(steel, 0, h - 0.07, -0.05, w, 0.07, 0.07);
      for (const [i, color] of [red, blue, oak, leaf, gold].entries()) {
        const x = (i - 2) * w / 6;
        part(color, x, 0.74 + i % 2 * 0.085, 0, 0.11, 0.78, d * 0.66);
      }
      break;
    case 'kitchen':
    case 'workbench': {
      const kitchen = kind === 'kitchen';
      part(kitchen ? chalk : steel, 0, 0.09, 0, w - 0.07, 0.78, d - 0.07);
      part(kitchen ? metal : oak, 0, 0.87, 0, w, 0.078, d);
      for (const x of [-w / 4, w / 4]) {
        part(kitchen ? metal : slate, x, 0.16, d / 2 - 0.024, w / 2 - 0.09, 0.65, 0.041);
        part(kitchen ? steel : metal, x, 0.69, d / 2 + 0.007, 0.18, 0.04, 0.04);
      }
      if (kitchen) {
        part(steel, w * 0.21, 0.949, -0.035, w * 0.34, 0.014, d * 0.55);
        part(metal, w * 0.21, 0.95, -d * 0.32, 0.06, 0.24, 0.06);
        part(metal, w * 0.21, 1.17, -d * 0.23, 0.06, 0.04, 0.19);
      } else {
        part(walnut, 0, 0.95, -d / 2 + 0.055, w, h - 0.95, 0.11);
        for (const x of [-w / 3, -w / 7, w / 7, w / 3]) part(metal, x, 1.03, -d / 2 + 0.13, 0.06, 0.34, 0.065);
      }
      break;
    }
    case 'washer':
      part(chalk, 0, 0, -0.025, w, h, d - 0.05);
      part(steel, 0, 0.32, d / 2 - 0.05, w * 0.7, 0.56, 0.09);
      part(glass, 0, 0.375, d / 2 + 0.003, w * 0.55, 0.45, 0.02);
      part(steel, -w * 0.26, 0.985, d / 2 - 0.024, 0.16, 0.07, 0.052);
      part(gold, w * 0.28, 0.985, d / 2 - 0.024, 0.07, 0.07, 0.052);
      break;
    case 'arcade':
      part(slate, 0, 0, -0.035, w, h, d - 0.16);
      part(red, 0, h - 0.22, d / 2 - 0.095, w - 0.08, 0.17, 0.069);
      part(glass, 0, 0.99, d / 2 - 0.105, w - 0.15, 0.43, 0.091);
      part(black, 0, 0.86, 0.08, w - 0.06, 0.105, d - 0.16);
      part(gold, -0.18, 0.96, 0.22, 0.052, 0.075, 0.057);
      for (const x of [0.1, 0.23]) part(red, x, 0.96, 0.22, 0.063, 0.027, 0.067);
      break;
    case 'mirror':
      part(metal, 0, 0.68, -d / 2 + 0.09, w, h - 0.68, 0.08);
      part('#B1C8D1', 0, 0.73, -d / 2 + 0.14, w - 0.09, h - 0.78, 0.025);
      part(oak, 0, 0.71, 0, w, 0.055, d);
      break;
    case 'gym':
      part(steel, 0, 0, 0, w, 0.14, d);
      part(black, 0, 0.14, 0.11, w - 0.13, 0.05, d - 0.25);
      for (const side of [-1, 1]) part(steel, side * (w / 2 - 0.05), 0.13, -d / 2 + 0.19, 0.08, 1.04, 0.08);
      part(slate, 0, 1.1, -d / 2 + 0.21, w, 0.11, 0.27);
      break;
    case 'stableRack':
      legs(walnut, 0.67);
      part(oak, 0, 0.55, 0, w, 0.17, d);
      part(gold, 0, 0.72, 0, w * 0.84, 0.33, d * 0.8);
      part(oak, 0, 1.03, -d / 2 + 0.07, w, 0.35, 0.11);
      break;
    case 'toyBox':
      part(blue, 0, 0, 0, w, 0.47, d);
      for (const [i, color] of [gold, leaf, red].entries()) {
        part(color, (i - 1) * 0.26, 0.46, 0.02, 0.24, 0.23 - i * 0.038, 0.22);
      }
      break;
    case 'planter':
      plant(0, 0, 0);
      break;
  }
}

export function buildPublicFurniture(scene: Scene, groups: readonly PublicFurnishings[]) {
  const signs: Parameters<typeof buildLabels>[2][number][] = [];
  const palette = new Map<string, StandardMaterial>();
  const tableUpdates = new Map<CarryItem, (held: CarryItem | undefined) => void>();
  let previousHeld: CarryItem | undefined;

  function material(color: string) {
    let paint = palette.get(color);
    if (!paint) {
      paint = new StandardMaterial(`public-furniture-${color}`, scene);
      paint.diffuseColor = Color3.FromHexString(color);
      paint.specularColor = Color3.Black();
      palette.set(color, paint);
    }
    return paint;
  }

  function buildPopcorn(item: CarryItem, root: TransformNode) {
    const hand = scene.getTransformNodeByName('rightArm');
    const node = new TransformNode(item.id, scene);
    const bucket = CreateCylinder('popcorn-bucket',
      { height: 0.28, diameterTop: 0.31, diameterBottom: 0.22, tessellation: 10 }, scene);
    bucket.parent = node;
    bucket.position.y = 0.14;
    bucket.material = material(red);
    bucket.isPickable = false;
    const rim = CreateCylinder('popcorn-rim', { height: 0.035, diameter: 0.317, tessellation: 10 }, scene);
    rim.parent = node;
    rim.position.y = 0.28;
    rim.material = material(chalk);
    rim.isPickable = false;
    for (const [x, z, y] of [[-0.07, -0.05, 0.30], [0.06, -0.045, 0.31], [0, 0.055, 0.31], [0.02, 0.0, 0.35]]) {
      const kernel = CreateBox('popcorn-kernel', { size: 0.095 }, scene);
      kernel.parent = node;
      kernel.position.set(x, y, z);
      kernel.rotation.y = x * 5;
      kernel.material = material('#F6DA8D');
      kernel.isPickable = false;
    }
    function sync(held?: CarryItem) {
      if (held === item && hand) {
        node.parent = hand;
        node.rotation.set(Math.PI / 2, 0, 0);
        node.position.set(0, -0.84, -0.12);
      } else {
        node.parent = root;
        node.rotation.set(0, item.collider.yaw, 0);
        node.position.set(item.x, item.y, item.z);
      }
    }
    sync();
    return sync;
  }

  const models = groups.map(({ building, rooms, tables }) => {
    const root = new TransformNode(`${building.id}-furniture`, scene);
    const batches = new Map<string, Mesh[]>();
    const storageUpdates: (() => void)[] = [];

    function batch(mesh: Mesh, color: string) {
      const pending = batches.get(color) ?? [];
      pending.push(mesh);
      batches.set(color, pending);
    }

    for (const { id, props } of rooms) for (const prop of props) {
      const box = localBox(prop.bounds);
      if (prop.kind === 'bakery' || prop.kind === 'butcher' || prop.kind === 'clinicDesk') {
        const clinic = prop.kind === 'clinicDesk';
        const sign = box(0, 2.05, -prop.bounds.depth / 2, clinic ? 2.55 : 1.48, 0.37, 0);
        signs.push({ ...sign, yaw: sign.yaw + Math.PI, background: clinic ? chalk : slate,
          color: clinic ? '#227FA5' : chalk,
          label: clinic ? '✚  ГОРОДСКАЯ БОЛЬНИЦА' : prop.kind === 'bakery' ? 'ВЫПЕЧКА' : 'МЯСНОЙ ОТДЕЛ' });
      } else if (prop.kind === 'cinemaPoster' || prop.kind === 'popcornCounter') {
        const poster = prop.kind === 'cinemaPoster';
        const sign = box(0, poster ? 1.045 : 0.42, prop.bounds.depth / 2, poster ? 1.29 : 1.18, 0.28, 0);
        signs.push({ ...sign, yaw: sign.yaw + Math.PI, background: burgundy, color: chalk,
          label: poster ? 'ЗВЁЗДНЫЙ РЕЙС' : 'ПОПКОРН' });
      }
      function piece(color: string, x: number, y: number, z: number, width: number, height: number, depth: number,
        parent?: TransformNode) {
        const mesh = CreateBox(`${id}-${prop.kind}`, { width, height, depth }, scene);
        mesh.material = material(color);
        mesh.isPickable = false;
        if (parent) {
          mesh.parent = parent;
          mesh.position.set(x, y + height / 2, z);
        } else {
          const pose = box(x, y, z, width, height, depth);
          mesh.position.set(pose.x, pose.y + height / 2, pose.z);
          mesh.rotation.y = pose.yaw;
          batch(mesh, color);
        }
      }
      const dynamic = buildProp(scene, prop, piece);
      if (dynamic) {
        for (const node of dynamic.nodes) node.parent = root;
        storageUpdates.push(dynamic.sync);
      }
    }

    for (const set of tables) {
      const { items: [item] } = set;
      if (item.kind === 'popcorn') {
        tableUpdates.set(item, buildPopcorn(item, root));
        continue;
      }
      const i = scene.transformNodes.length;
      const sync = buildCarry(scene, set);
      const stand = scene.transformNodes[i];
      for (const mesh of stand.getChildMeshes(true)) {
        if (mesh instanceof Mesh) batch(mesh, (mesh.material as StandardMaterial).diffuseColor.toHexString());
      }
      const node = scene.getTransformNodeByName(item.id)!;
      node.parent = root;
      tableUpdates.set(item, held => {
        sync(held);
        if (held !== item) node.parent = root;
      });
    }

    // Статика объединяется по цвету в пределах здания, чтобы повторяющиеся
    // стулья, шкафчики и полки не создавали вызов отрисовки для каждой детали.
    for (const [color, meshes] of batches) {
      const mesh = meshes.length === 1 ? meshes[0] : Mesh.MergeMeshes(meshes, true, true);
      if (!mesh) continue;
      mesh.name = `${building.id}-furniture-${color}`;
      mesh.setParent(root);
      mesh.material = material(color);
      mesh.isPickable = false;
      mesh.freezeWorldMatrix();
    }
    root.setEnabled(false);
    return { building, root, storageUpdates, sin: Math.sin(building.yaw), cos: Math.cos(building.yaw) };
  });

  buildLabels(scene, 'counter-signs', signs);
  return (player: Pose, held?: CarryItem) => {
    if (held !== previousHeld) {
      if (previousHeld) tableUpdates.get(previousHeld)?.(held);
      if (held) tableUpdates.get(held)?.(held);
      previousHeld = held;
    }
    for (const { building, root, storageUpdates, sin, cos } of models) {
      const dx = player.x - building.x;
      const dz = player.z - building.z;
      const nearby = Math.abs(dx * cos - dz * sin) <= building.width / 2 + 6
        && Math.abs(dx * sin + dz * cos) <= building.depth / 2 + 6;
      if (root.isEnabled() !== nearby) root.setEnabled(nearby);
      if (nearby) for (const sync of storageUpdates) sync();
    }
  };
}
