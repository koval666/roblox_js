import { expect, test } from 'vitest';
import { createWorld, currentTarget, step } from './game';
import { islandSurface, isletHome } from './island';
import { plots, roadSurfaces } from './roads';
import { localBox } from './structures';

test('каждый жилой дом на суше, проезд и тротуар свободны', () => {
  const world = createWorld('island');
  const { asphalt, sidewalks, yellow, white } = roadSurfaces();
  const pavement = [...asphalt, ...sidewalks, ...yellow, ...white];
  const homes = world.map.objects.filter(o => o.type === 'house').filter(o => o.layout);
  expect(homes.map(h => h.id).sort()).toEqual([...plots, isletHome].map(p => p.id).sort());
  for (const home of homes) {
    const box = localBox(home);
    const right = home.width / 2 + (home.layout === 'garage' ? 5.6 : 0);
    const a = box(-home.width / 2, 0, -home.depth / 2, 0, 0, 0);
    const b = box(right, 0, home.depth / 2, 0, 0, 0);
    const minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x);
    const minZ = Math.min(a.z, b.z), maxZ = Math.max(a.z, b.z);
    for (const x of [minX, maxX]) for (const z of [minZ, maxZ]) {
      expect(islandSurface({ x, z }), home.id).toBe(home.id === isletHome.id ? 'islet' : 'mainland');
    }
    expect(pavement.filter(rect => rect.minX < maxX && rect.maxX > minX
      && rect.minZ < maxZ && rect.maxZ > minZ), home.id).toEqual([]);
  }
});

test('от всех 22 подъездов можно войти через дверь и выйти обратно', () => {
  const world = createWorld('island');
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
