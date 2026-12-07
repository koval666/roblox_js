import { expect, test } from 'vitest';
import { createWorld, currentTarget, step } from './game';
import { residentialHomes } from './homes';
import { islandSurface, isletHome } from './island';
import { plots, roadSurfaces } from './roads';
import { homeTerrace, localBox } from './structures';

test('жилые дома и их террасы на суше, проезды и тротуары свободны', () => {
  const { asphalt, sidewalks, yellow, white } = roadSurfaces();
  const pavement = [...asphalt, ...sidewalks, ...yellow, ...white];
  const homes = residentialHomes([...plots, isletHome]);
  for (const home of homes) {
    const box = localBox(home);
    const right = home.width / 2 + (home.layout === 'garage' ? 5.6 : 0);
    const footprint = box((right - home.width / 2) / 2, 0, 0, right + home.width / 2, 0, home.depth);
    const terrace = homeTerrace(home);
    for (const part of [footprint, ...(terrace ? [terrace.floor] : [])]) {
      const partBox = localBox(part);
      const corners = [-1, 1].flatMap(side => [-1, 1].map(end =>
        partBox(side * part.width / 2, 0, end * part.depth / 2, 0, 0, 0)));
      for (const corner of corners) {
        expect(islandSurface(corner), home.id).toBe(home.id === isletHome.id ? 'islet' : 'mainland');
      }
      const xs = corners.map(corner => corner.x);
      const zs = corners.map(corner => corner.z);
      const [minX, maxX, minZ, maxZ] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
      expect(pavement.filter(rect => rect.minX < maxX && rect.maxX > minX
        && rect.minZ < maxZ && rect.maxZ > minZ), home.id).toEqual([]);
    }
  }
});

test('от всех 22 подъездов можно войти через дверь и выйти обратно', () => {
  const world = createWorld('island');
  const homes = world.map.objects.filter(o => o.type === 'house').filter(o => o.layout);
  expect(homes.map(h => h.id).sort()).toEqual([...plots, isletHome].map(p => p.id).sort());
  for (const home of homes) {
    const terrace = homeTerrace(home);
    if (!terrace) continue;
    expect(world.surfaces).toContainEqual(terrace.floor);
    expect(world.walls).toEqual(expect.arrayContaining(terrace.rails));
  }
  const idle = { moveX: 0, moveZ: 0, look: 0, tilt: 0, interactions: 0 };
  for (const plot of plots) {
    const start = localBox({ ...plot, y: 0 })(0, 0, -6, 0, 0, 0);
    Object.assign(world.player, { x: start.x, y: 0, z: start.z, yaw: plot.yaw });
    world.yaw = plot.yaw;
    expect(currentTarget(world)?.id, plot.id).toBe(plot.id);
    step(world, { ...idle, interactions: 1 }, 0.5);
    step(world, { ...idle, moveZ: 1 }, 1.5);
    expect(Math.hypot(world.player.x - plot.x, world.player.z - plot.z), plot.id).toBeLessThan(0.01);
    step(world, { ...idle, moveZ: -1 }, 1.5);
    expect(Math.hypot(world.player.x - start.x, world.player.z - start.z), plot.id).toBeLessThan(0.01);
  }
  expect(world.resets).toBe(0);
});
