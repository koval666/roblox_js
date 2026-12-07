import { expect, test } from 'vitest';
import { loadMap } from './map';
import street from './street.json';

const house = street.objects.find(object => object.type === 'house')!;
const sidewalk = street.objects.find(object => object.type === 'sidewalk')!;

test('улица загружается как есть, включая ссылку на дорогу ниже по списку', () => {
  const map = loadMap();
  expect(map).toEqual(street);
  expect(map.objects.filter(object => object.type === 'house')).toHaveLength(2);
  map.spawn.x++;
  map.objects[0].width++;
  expect(loadMap()).toEqual(street);
  expect(map).not.toEqual(street);
});

test('повтор ID запрещён даже для объектов разных типов', () => {
  const duplicate = { ...house, id: sidewalk.id };
  expect(() => loadMap({ ...street, objects: [...street.objects, duplicate] }))
    .toThrow(`Повтор ID: ${sidewalk.id}`);
});

test('неизвестный тип назван в ошибке', () => {
  expect(() => loadMap({ ...street, objects: [{ id: 'park', type: 'tree' }] }))
    .toThrow('park: неизвестный тип объекта tree');
});

test.each([
  ['width', 0], ['height', -1], ['depth', Infinity], ['doorWidth', '1'],
  ['wallThickness', house.depth / 2], ['yaw', NaN], ['color', 'green'], ['roof', 'unknown'], ['floors', 3],
] as const)('неверное поле дома %s отмечено вместе с ID', (key, value) => {
  const objects = [{ ...house, [key]: value }];
  expect(() => loadMap({ ...street, objects })).toThrow(`${house.id}.${key}`);
});

test('проверяются высота склона и место для лестницы', () => {
  const slope = street.objects.find(object => object.type === 'slope')!;
  expect(() => loadMap({ ...street, objects: [{ ...slope, height: slope.width }] }))
    .toThrow(`${slope.id}.height`);
  expect(() => loadMap({ ...street, objects: [{ ...house, floors: 2 }] })).toThrow(`${house.id}.floors`);
});

test.each([{ doorWidth: house.width }, { doorHeight: house.height }])(
  'проём %o не должен занимать весь фасад', dimensions => {
    const objects = [{ ...house, ...dimensions }];
    expect(() => loadMap({ ...street, objects })).toThrow('дверной проём');
  },
);

test.each(['missing', house.id])('тротуару нужна ссылка на существующую дорогу (%s)', roadId => {
  const objects = [house, { ...sidewalk, roadId }];
  expect(() => loadMap({ ...street, objects })).toThrow(`${sidewalk.id}.roadId: не найдена дорога ${roadId}`);
});

test('точка появления должна содержать координаты и направление', () => {
  expect(() => loadMap({ ...street, spawn: { x: 0, y: 0, z: 0 } })).toThrow('spawn.yaw');
});
