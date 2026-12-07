import { TargetCamera } from '@babylonjs/core/Cameras/targetCamera';
import type { AbstractEngine } from '@babylonjs/core/Engines/abstractEngine';
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight';
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight';
import { SpotLight } from '@babylonjs/core/Lights/spotLight';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { CreateGround } from '@babylonjs/core/Meshes/Builders/groundBuilder';
import { CreateBox } from '@babylonjs/core/Meshes/Builders/boxBuilder';
import { CreateIcoSphere } from '@babylonjs/core/Meshes/Builders/icoSphereBuilder';
import { Scene } from '@babylonjs/core/scene';
import { buildAvatar } from './avatar';
import { buildRestPlaces } from './restView';
import { buildCabinets } from './cabinetView';
import { buildCarry } from './carryView';
import { buildFurnishings } from './furnishingsView';
import { buildVehicles } from './vehicleView';
import { vehiclePoint } from './vehicles';
import { segmentFraction } from './collision';
import { buildStreet } from './streetView';
import { buildIsland } from './islandView';
import { buildTerrain } from './terrainView';
import { buildRoads } from './roadsView';
import { buildJunctions } from './junctionsView';
import { buildBlocks } from './blocksView';
import { buildHelicopters, buildRoofs } from './roofsView';
import { buildPlatforms } from './platformView';
import { buildMetroEntrances } from './metroEntrancesView';
import { buildPublicRooms } from './publicRoomsView';
import { buildPublicFurniture } from './publicFurnitureView';
import { buildOutdoors } from './outdoorsView';
import { buildStops } from './stopsView';
import { buildPrison } from './prisonView';
import { atticEntry } from './attic';
import { buildPoliceAttic, buildPoliceCell } from './atticView';
import { buildBunker } from './bunkerView';
import { buildHospitalPassage, buildXray } from './hospitalView';
import { buildCemetery, buildCemeteryCoffin } from './cemeteryView';
import { buildPark } from './parkView';
import { buildDoors } from './doorView';
import { currentTarget, enclosedArea, type World } from './game';
import { schoolStageCurtainColor, schoolStageDeckColor, schoolStageSwitchId } from './school';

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

  // Геометрия подземной станции нужна только с первого спуска на неё.
  const platforms = new Map<string, ReturnType<typeof buildPlatforms>>();
  let builtAttic = false;
  let builtHospitalPassage = false;
  if (world.location === 'island') {
    buildIsland(scene);
    buildTerrain(scene);
    buildRoads(scene);
    buildJunctions(scene);
    buildBlocks(scene);
    buildRoofs(scene);
    buildMetroEntrances(scene);
    buildPublicRooms(scene);
    buildPoliceCell(scene);
    buildXray(scene, world);
    buildOutdoors(scene);
    buildStops(scene);
    buildPrison(scene);
    buildPark(scene);
    buildCemetery(scene);
    buildCemeteryCoffin(scene);
    scene.fogStart = 60;
    scene.fogEnd = 185;
  } else {
    const ground = CreateGround('ground', { width: groundSize, height: groundSize }, scene);
    ground.material = matte('grass', '#83CC68');
    buildHills();
  }

  buildStreet(scene, world.map);
  const syncBunker = world.bunker && buildBunker(scene, world.bunker);
  const syncDoors = buildDoors(scene, world.doors);
  const syncVehicles = buildVehicles(scene, world.vehicles, world.surfaces);
  const syncHelicopters = buildHelicopters(scene, world.helicopters, world.walls);
  const syncAvatar = buildAvatar(scene, matte);
  const syncHomes = buildFurnishings(scene, world.furnished);
  const syncPublic = buildPublicFurniture(scene, world.publicFurnished);
  const groups = [...world.furnished, ...world.publicFurnished];
  const standalone = <T>(items: T[], select: (home: typeof groups[number]) => T[]) => {
    const indoors = new Set(groups.flatMap(select));
    return items.filter(item => !indoors.has(item));
  };
  buildRestPlaces(scene, standalone(world.places, home => home.places));
  const syncCabinets = buildCabinets(scene, standalone(world.cabinets, home => home.cabinets));
  const tables = standalone(world.tables, home => home.tables).map(set => buildCarry(scene, set));
  const off = matte('lamp-off', '#58627A');
  const on = matte('lamp-on', '#FFF2B0');
  on.emissiveColor = Color3.FromHexString('#FFCA67');
  const plate = matte('switch-plate', '#344052');
  const lamps = world.switches.map(control => {
    const box = (name: string, bounds: typeof control.lamp) => {
      const mesh = CreateBox(name, bounds, scene);
      mesh.position.set(bounds.x, bounds.y + bounds.height / 2, bounds.z);
      mesh.rotation.y = bounds.yaw;
      return mesh;
    };
    box(control.id, control).material = plate;
    const button = box(control.id + '-key', { ...control, width: 0.13, depth: 0.15, height: 0.16, y: control.y + 0.07 });
    const light = box(control.id + '-lamp', control.lamp);
    const spot = control.id === schoolStageSwitchId
      ? new SpotLight('town-school-stage-spot', light.position.clone(), Vector3.Down(), 1.15, 1, scene)
      : undefined;
    if (spot) {
      spot.diffuse = Color3.FromHexString('#FFDA9B');
      spot.intensity = 1.38;
      spot.range = 5;
      spot.includedOnlyMeshes = scene.meshes.filter(mesh => [schoolStageDeckColor, schoolStageCurtainColor]
        .some(color => mesh.name === `town-school-interior-public-room-${color}`));
      spot.setEnabled(false);
    }
    return () => {
      const material = control.on ? on : off;
      if (light.material === material) return;
      light.material = button.material = material;
      button.rotation.x = control.on ? 0.23 : -0.23;
      spot?.setEnabled(control.on);
    };
  });

  function buildHills() {
    const hill = CreateIcoSphere('hill', { subdivisions: 2 }, scene);
    hill.material = matte('hills', '#49A881');
    for (let i = 0; i < 14; i++) {
      const angle = i * Math.PI / 7;
      const mesh = i === 0 ? hill : hill.clone('hill');
      mesh.position.set(35 * Math.cos(angle), -2, 35 * Math.sin(angle));
      mesh.scaling.set(11, 6 + (i * 3) % 7, 11);
    }
  }

  const camera = new TargetCamera('camera', Vector3.Zero(), scene);
  camera.fov = 0.85;
  // Повышаем точность глубины вдали, сохраняя ближнюю плоскость внутри зазора камеры (0,2 м).
  camera.minZ = 0.15;
  const target = Vector3.Zero();
  let previousResets = world.resets;
  let wasOnFoot = false;
  function sync(focus = currentTarget(world), seconds = 0) {
    const { station, ride } = world.metro;
    if (world.hospitalRoom && !builtHospitalPassage) {
      buildHospitalPassage(scene);
      builtHospitalPassage = true;
    }
    if (world.attic && !builtAttic) {
      buildPoliceAttic(scene);
      builtAttic = true;
    }
    const closed = ride ? Math.min(1, ride.progress * 6, (1 - ride.progress) * 6) : 0;
    if (station) {
      let syncPlatform = platforms.get(station.id);
      if (!syncPlatform) {
        syncPlatform = buildPlatforms(scene, [station]);
        platforms.set(station.id, syncPlatform);
      }
      syncPlatform(station.id, closed);
    }
    syncBunker?.();
    syncDoors();
    syncVehicles();
    syncHelicopters();
    syncHomes(player, player.held);
    syncPublic(player, player.held);
    syncCabinets();
    for (const syncCarry of tables) syncCarry(player.held);
    for (const syncLamp of lamps) syncLamp();
    const car = world.driving;
    const radius = world.piloting ? 13 : 8.2;
    const { x, y, z } = car ? vehiclePoint(car, 0, 1, 0) : world.piloting ?? player;
    target.set(x, car ? y : y + (station && player.rest ? 1.48 : 1), z);
    // Учитываем часть уклона вдоль взгляда, оставляя горизонт ровным.
    const angle = car ? world.yaw - car.yaw : 0;
    const grade = car ? car.pitch * Math.cos(angle) + car.roll * Math.sin(angle) : 0;
    const pitch = Math.min(1.4, world.pitch - 0.6 * grade);
    const horizontal = radius * Math.cos(pitch);
    // При работе с предметами смотрим через плечо, чтобы герой не заслонял ручки.
    const shoulder = focus && !player.rest && focus.kind !== 'door' && focus.kind !== 'vehicle'
      && focus.kind !== 'ladder' && focus.kind !== 'helicopter' && focus.kind !== 'metro'
      && focus.kind !== 'attic' && focus.kind !== 'cemetery' && focus.kind !== 'hospital' && !station ? 0.5 : 0;
    camera.position.set(
      x - horizontal * Math.sin(world.yaw - shoulder),
      target.y + radius * Math.sin(pitch),
      z - horizontal * Math.cos(world.yaw - shoulder),
    );
    if (car) camera.position.y = Math.max(0.2, camera.position.y);
    // Оставляем место для ближней плоскости даже при косом взгляде вдоль стены.
    const own = world.driving ?? world.piloting ?? player.rest;
    const walls = enclosedArea(world)?.walls ?? world.walls;
    const obstacles = own ? walls.filter(wall => wall !== own.collider) : walls;
    const fraction = segmentFraction(target, camera.position, obstacles, 0.2);
    Vector3.LerpToRef(target, camera.position, fraction, camera.position);
    // При появлении и смене позы направление задаёт точка размещения героя.
    const onFoot = !world.driving && !world.piloting && !player.rest;
    const animate = onFoot && wasOnFoot && previousResets === world.resets;
    // У стены рюкзак закрывает обзор. При взгляде сверху герой занимает меньше места.
    const hideDistance = 0.8 + 1.8 * Math.cos(world.pitch) ** 2;
    const showAvatar = !world.driving && focus !== atticEntry && radius * fraction > hideDistance;
    syncAvatar(player, showAvatar, animate ? seconds : undefined, onFoot, !!world.piloting);
    previousResets = world.resets;
    wasOnFoot = onFoot;
    if (shoulder) {
      target.x += Math.sin(world.yaw) * 0.85;
      target.z += Math.cos(world.yaw) * 0.85;
      target.y += 0.32;
    }
    camera.setTarget(target);
  }
  sync();
  return { scene, sync };
}
