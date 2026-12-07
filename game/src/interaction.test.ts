import { expect, test } from 'vitest';
import { doorTarget, findInteraction } from './interaction';
import { loadMap } from './map';
import { houseWalls } from './structures';

const player = { x: 0, y: 0, z: 0, yaw: 0 };
const item = { id: 'item', x: 0, y: 1.2, z: 1 };
const wall = { x: 0, y: 0, z: 0.7, width: 0.4, height: 2, depth: 0.1, yaw: 0.3 };

test('выбирает ближайшее действие впереди, при равенстве сохраняет порядок карты', () => {
  const far = { ...item, id: 'far', z: 2 };
  const behind = { ...item, id: 'behind', z: -0.5 };
  const side = { ...item, id: 'side', x: 0.5, z: 0.1 };
  const targets = [far, behind, side, item, { ...item, id: 'equal' }];
  expect(findInteraction(player, targets, [])).toBe(item);
  expect(findInteraction({ ...player, yaw: Math.PI }, targets, [])).toBe(behind);
  expect(findInteraction({ ...player, yaw: Math.PI / 2 }, targets, [])).toBe(side);
});

test('дальность проверяется заново с учётом высоты и положения игрока', () => {
  expect(findInteraction(player, [item], [])).toBe(item);
  expect(findInteraction({ ...player, z: -2 }, [item], [])).toBeUndefined();
  expect(findInteraction({ ...player, y: 3 }, [item], [])).toBeUndefined();
  expect(findInteraction(player, [{ ...item, y: 3.2, z: 2 }], [])).toBeUndefined();
});

test('за преградой действие скрыто, но видимый сосед остаётся доступным', () => {
  const visible = { ...item, id: 'visible', x: 1, z: 1.5 };
  expect(findInteraction(player, [item], [wall])).toBeUndefined();
  expect(findInteraction(player, [item, visible], [wall])).toBe(visible);
  expect(findInteraction(player, [item], [{ ...wall, height: 0.5 }])).toBe(item);
});

test('собственная граница предмета не мешает выбору, чужая преграда учитывается', () => {
  const collider = { ...wall, z: item.z };
  const solid = { ...item, collider };
  expect(findInteraction(player, [solid], [collider])).toBe(solid);
  expect(findInteraction(player, [solid], [collider, wall])).toBeUndefined();
});

const houses = loadMap().objects.filter(object => object.type === 'house');
test.each(houses)('$id — проём доступен с улицы и из дома', house => {
  const target = doorTarget(house);
  const walls = houseWalls(house);
  expect(target.id).toBe(house.id);
  for (const side of [-1, 1]) {
    const offset = -house.depth / 2 + side * 1.5;
    const pose = {
      x: house.x + offset * Math.sin(house.yaw),
      y: house.y,
      z: house.z + offset * Math.cos(house.yaw),
      yaw: house.yaw + (side > 0 ? Math.PI : 0),
    };
    expect(findInteraction(pose, [target], walls)).toBe(target);
  }
});
