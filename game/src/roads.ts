import { islandPoint } from './island';

type Point = ReturnType<typeof islandPoint>;
type Profile = { width: number; lanes: 0 | 2 | 4; sidewalk: number };

export type Road = Profile & {
  id: string;
  points: readonly [Point, Point, ...Point[]];
};

const point = (x: number, z: number): Point => ({ x, z });

export const roadNodes = {
  'town-cross': islandPoint(274, 270),
  'town-bank-junction': point(-30, -16),
  'town-hospital-junction': point(27, 58),
  'town-hall-junction': point(27, 58),
  'town-garage-junction': point(74, -16),
  'town-airport-access': point(27, -74),
  'town-maple-school': point(-30, 58),
  'town-school-end': point(-59, 58),
  'arch-hospital': point(27, 109),
  'arch-airport': point(27, -120),
  'tunnel-brookhaven-street': point(100, -16),
  'ring-rise-seam': islandPoint(290, 145),
  'ring-tunnel-seam': islandPoint(290, 397),
  'ring-airport-seam': islandPoint(127, 243),
  'ring-hospital-seam': islandPoint(420, 243),
  'ring-rise-junction': islandPoint(274, 145),
  'ring-tunnel-junction': islandPoint(274, 397),
  'ring-airport-junction': islandPoint(127, 270),
  'ring-hospital-junction': islandPoint(420, 270),
  'ring-pier-junction': islandPoint(420, 310),
  'ring-rise-airport-corner': islandPoint(127, 145),
  'ring-rise-hospital-corner': islandPoint(420, 145),
  'ring-tunnel-airport-corner': islandPoint(127, 397),
  'ring-tunnel-hospital-corner': islandPoint(420, 397),
  'outer-rise-end': islandPoint(274, 8),
  'outer-tunnel-end': islandPoint(274, 519),
  'rise-edge-junction': islandPoint(274, 19),
  'rise-edge-end': islandPoint(438, 59),
  'shore-pier': islandPoint(538, 310),
};

const avenue: Profile = { width: 12, lanes: 4, sidewalk: 2.5 };
const local: Profile = { width: 7, lanes: 2, sidewalk: 2.5 };
const ring: Profile = { width: 9, lanes: 2, sidewalk: 1.5 };
const access: Profile = { width: 6, lanes: 0, sidewalk: 0 };
const driveway: Profile = { width: 4, lanes: 0, sidewalk: 0 };

const n = roadNodes;
function road(id: string, profile: Profile, ...points: Road['points']): Road {
  return { id, ...profile, points };
}

type MapPoint = [u: number, v: number];
const plotsRows: [id: string, center: MapPoint, join: MapPoint][] = [
  ['plot-01', [80, 48], [80, 84]],
  ['plot-02', [151, 62], [151, 84]],
  ['plot-03', [150, 108], [150, 84]],
  ['plot-04', [210, 11], [210, 28]],
  ['plot-05', [49, 153], [66, 153]],
  ['plot-06', [100, 178], [100, 196]],
  ['plot-07', [47, 235], [66, 235]],
  ['plot-08', [100, 207], [100, 196]],
  ['plot-09', [54, 300], [127, 300]],
  ['plot-10', [154, 355], [127, 355]],
  ['plot-11', [239, 455], [274, 455]],
  ['plot-12', [232, 510], [274, 510]],
  ['plot-13', [326, 510], [274, 510]],
  ['plot-14', [382, 448], [382, 397]],
  ['plot-15', [454, 383], [420, 383]],
  ['plot-16', [505, 353], [483, 353]],
  ['plot-17', [505, 392], [483, 392]],
  ['plot-18', [535, 366], [535, 310]],
  ['plot-19', [518, 460], [518, 441]],
  ['plot-20', [540, 92], [526, 92]],
  ['lake-plot', [317, 105], [317, 145]],
  ['woods-plot', [45, 430], [127, 430]],
];

const plotApproaches = plotsRows.map(([id, mapCenter, mapJoin]) => {
  const center = islandPoint(...mapCenter);
  const join = islandPoint(...mapJoin);
  const dx = Math.sign(join.x - center.x);
  const dz = Math.sign(join.z - center.z);
  const end = point(center.x + 6 * dx, center.z + 6 * dz);
  return {
    plot: { id, ...center, yaw: Math.atan2(-dx, -dz) },
    driveway: road(`driveway-${id}`, driveway, join, end),
  };
});

export const plots = plotApproaches.map(({ plot }) => plot);

// Стыки окраин привязаны к схеме M02. Ширина местных дорог и положение боковых
// улиц центра проектные до сверки. Рельеф и дорожные сооружения относятся к G04.
export const roads: readonly Road[] = [
  road('town-avenue', avenue,
    n['town-airport-access'], n['town-cross'], n['town-hospital-junction'], point(27, 89)),
  road('town-street', avenue,
    n['town-bank-junction'], n['town-cross'], n['town-garage-junction'], n['tunnel-brookhaven-street']),
  road('town-maple-drive', local, n['town-bank-junction'], n['town-maple-school']),
  road('town-school-street', local, n['town-school-end'], n['town-maple-school'], n['town-hospital-junction']),
  // Короткие боковые проезды до неподтверждённых продолжений.
  road('town-hall-junction', local, n['town-hall-junction'], point(54, 58)),
  road('town-garage-junction', local, n['town-garage-junction'], point(74, 18)),
  road('town-airport-access', local, n['town-airport-access'], point(-2, -74)),
  road('ring-rise-airport', ring, n['ring-rise-airport-corner'], n['ring-rise-junction'], n['ring-rise-seam']),
  road('ring-rise-hospital', ring, n['ring-rise-seam'], n['ring-rise-hospital-corner']),
  road('ring-airport-rise', ring, n['ring-rise-airport-corner'], n['ring-airport-seam']),
  road('ring-airport-tunnel', ring, n['ring-airport-seam'], n['ring-airport-junction'], n['ring-tunnel-airport-corner']),
  road('ring-hospital-rise', ring, n['ring-rise-hospital-corner'], n['ring-hospital-seam']),
  road('ring-hospital-tunnel', ring,
    n['ring-hospital-seam'], n['ring-hospital-junction'], n['ring-pier-junction'], n['ring-tunnel-hospital-corner']),
  road('ring-tunnel-airport', ring, n['ring-tunnel-airport-corner'], n['ring-tunnel-junction'], n['ring-tunnel-seam']),
  road('ring-tunnel-hospital', ring, n['ring-tunnel-seam'], n['ring-tunnel-hospital-corner']),
  road('outer-street-rise', avenue,
    n['town-bank-junction'], n['ring-rise-junction'], n['rise-edge-junction'], n['outer-rise-end']),
  road('outer-street-tunnel', avenue,
    n['tunnel-brookhaven-street'], n['ring-tunnel-junction'], n['outer-tunnel-end']),
  road('outer-avenue-airport', avenue, n['town-airport-access'], n['arch-airport'], n['ring-airport-junction']),
  road('outer-avenue-hospital', avenue, point(27, 89), n['arch-hospital'], n['ring-hospital-junction']),
  road('rise-edge-road', access, n['rise-edge-junction'], islandPoint(438, 19), n['rise-edge-end']),
  road('pier-road', access, n['ring-pier-junction'], n['shore-pier']),
  road('plot-roads-rise-airport', access, islandPoint(274, 84), islandPoint(80, 84)),
  road('plot-roads-rise-airport-upper', access, islandPoint(274, 28), islandPoint(210, 28)),
  road('plot-roads-rise-airport-west', access, islandPoint(127, 196), islandPoint(66, 196)),
  road('plot-roads-rise-airport-coast', access, islandPoint(66, 153), islandPoint(66, 235)),
  road('plot-roads-rise-hospital', access, n['rise-edge-end'], islandPoint(526, 59), islandPoint(526, 92)),
  road('plot-roads-tunnel-airport', access, n['ring-tunnel-airport-corner'], islandPoint(127, 430)),
  road('plot-roads-tunnel-hospital', access, islandPoint(483, 310), islandPoint(483, 441), islandPoint(518, 441)),
  ...plotApproaches.map(({ driveway: approach }) => approach),
];

type Axis = 'x' | 'z';
type Segment = Profile & { axis: Axis; line: number; start: number; end: number };
export type RoadRect = { minX: number; maxX: number; minZ: number; maxZ: number };

const segments: Segment[] = roads.flatMap(({ width, lanes, sidewalk, points }) =>
  points.slice(1).map((b, index) => {
    const a = points[index];
    const axis = a.x === b.x ? 'z' : 'x';
    return {
      width, lanes, sidewalk, axis, line: axis === 'x' ? a.z : a.x,
      start: Math.min(a[axis], b[axis]), end: Math.max(a[axis], b[axis]),
    };
  }));

function along(segment: Segment, start: number, end: number, left: number, right: number): RoadRect {
  return segment.axis === 'x'
    ? { minX: start, maxX: end, minZ: left, maxZ: right }
    : { minX: left, maxX: right, minZ: start, maxZ: end };
}

function halfWidth(segment: Segment, sidewalk: boolean) {
  return segment.width / 2 + (sidewalk ? segment.sidewalk : 0);
}

function bendPadding(segment: Segment, at: number, sidewalk: boolean) {
  const continuations = segments.filter(other => other !== segment &&
    (other.axis === segment.axis
      ? other.line === segment.line && other.start <= at && other.end >= at
      : other.line === at && other.start <= segment.line && other.end >= segment.line));
  const other = continuations[0];
  return continuations.length === 1 && other.axis !== segment.axis &&
    (other.start === segment.line || other.end === segment.line)
    ? halfWidth(other, sidewalk)
    : 0;
}

function strip(segment: Segment, sidewalk: boolean) {
  const half = halfWidth(segment, sidewalk);
  return along(segment,
    segment.start - bendPadding(segment, segment.start, sidewalk),
    segment.end + bendPadding(segment, segment.end, sidewalk),
    segment.line - half, segment.line + half);
}

function subtract(rect: RoadRect, cut: RoadRect): RoadRect[] {
  const minX = Math.max(rect.minX, cut.minX);
  const maxX = Math.min(rect.maxX, cut.maxX);
  const minZ = Math.max(rect.minZ, cut.minZ);
  const maxZ = Math.min(rect.maxZ, cut.maxZ);
  if (minX >= maxX || minZ >= maxZ) return [rect];
  const pieces: RoadRect[] = [];
  if (rect.minX < minX) pieces.push({ ...rect, maxX: minX });
  if (maxX < rect.maxX) pieces.push({ ...rect, minX: maxX });
  if (rect.minZ < minZ) pieces.push({ minX, maxX, minZ: rect.minZ, maxZ: minZ });
  if (maxZ < rect.maxZ) pieces.push({ minX, maxX, minZ: maxZ, maxZ: rect.maxZ });
  return pieces;
}

function subtractAll(rect: RoadRect, cuts: readonly RoadRect[]) {
  let pieces = [rect];
  for (const cut of cuts) {
    pieces = pieces.flatMap(piece => subtract(piece, cut));
    if (pieces.length === 0) break;
  }
  return pieces;
}

function union(rects: readonly RoadRect[]) {
  const result: RoadRect[] = [];
  for (const rect of rects) result.push(...subtractAll(rect, result));
  return result;
}

function straightRuns() {
  const byProfile = new Map<string, Segment[]>();
  for (const segment of segments) {
    if (segment.lanes === 0) continue;
    const key = `${segment.axis}/${segment.line}/${segment.width}/${segment.lanes}`;
    const list = byProfile.get(key) ?? [];
    list.push(segment);
    byProfile.set(key, list);
  }
  const runs: Segment[] = [];
  for (const list of byProfile.values()) {
    list.sort((a, b) => a.start - b.start);
    let run = { ...list[0] };
    for (const next of list.slice(1)) {
      if (next.start > run.end) {
        runs.push(run);
        run = { ...next };
      } else {
        run.end = Math.max(run.end, next.end);
      }
    }
    runs.push(run);
  }
  return runs;
}

function markingCuts(run: Segment) {
  const clearance = 0.75;
  return segments.filter(segment => segment.axis !== run.axis).map(segment => strip(segment, false))
    .filter(rect => run.axis === 'x'
      ? rect.minZ <= run.line && rect.maxZ >= run.line
      : rect.minX <= run.line && rect.maxX >= run.line)
    .map(rect => run.axis === 'x'
      ? { minX: rect.minX - clearance, maxX: rect.maxX + clearance, minZ: -Infinity, maxZ: Infinity }
      : { minX: -Infinity, maxX: Infinity, minZ: rect.minZ - clearance, maxZ: rect.maxZ + clearance });
}

export function roadSurfaces() {
  const asphalt = union(segments.map(segment => strip(segment, false)));
  const sidewalks = union(segments.filter(segment => segment.sidewalk > 0)
    .map(segment => strip(segment, true)))
    .flatMap(rect => subtractAll(rect, asphalt));
  const yellow: RoadRect[] = [];
  const white: RoadRect[] = [];
  for (const run of straightRuns()) {
    const cuts = markingCuts(run);
    const start = run.start + 1;
    const end = run.end - 1;
    function paint(patches: RoadRect[], from: number, to: number, offset: number) {
      if (from >= to) return;
      patches.push(...subtractAll(along(run, from, to, run.line + offset - 0.09, run.line + offset + 0.09), cuts));
    }
    if (run.lanes === 4) {
      paint(yellow, start, end, -0.2);
      paint(yellow, start, end, 0.2);
    }
    for (let from = start; from < end; from += 6) {
      const to = Math.min(from + 3, end);
      if (run.lanes === 4) {
        paint(white, from, to, -run.width / 4);
        paint(white, from, to, run.width / 4);
      } else {
        paint(yellow, from, to, 0);
      }
    }
  }
  // Разметка занимает часть поверхности асфальта, чтобы поверхности не мерцали издалека.
  return {
    asphalt: asphalt.flatMap(rect => subtractAll(rect, [...yellow, ...white])),
    sidewalks,
    yellow,
    white,
  };
}
