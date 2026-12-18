import { CARPORT_PARK, STREET_COORDS } from './villaConfig';

export const BASE_TIME_SPEED = 0.04; // sim-hours per real second at 1x
export const CONSTANT_WALK_SPEED_MPS = 1.8; // constant realistic walking speed (units/s at 1x)
const WALK_UNITS_PER_SIM_HOUR = CONSTANT_WALK_SPEED_MPS / BASE_TIME_SPEED; // 45.0 units/sim-hr

export const DAY_NAMES = [
  'Pazartesi',
  'Salı',
  'Çarşamba',
  'Perşembe',
  'Cuma',
  'Cumartesi',
  'Pazar',
] as const;

export const DAY_SHORT_NAMES = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;

export type DoorId =
  | 'frontDoor'
  | 'utilityDoor'
  | 'kitchenDoor'
  | 'guestDoor'
  | 'salonDoor'
  | 'groundBathDoor'
  | 'terraceLandingDoor'
  | 'terraceMasterDoor'
  | 'kidsDoor'
  | 'officeDoor'
  | 'masterDoor'
  | 'masterBathDoor';

export interface Waypoint {
  h: number; // hour in [0, 24)
  pos: [number, number, number];
  state:
    | 'idle'
    | 'walk'
    | 'sit'
    | 'eat'
    | 'cook'
    | 'carry'
    | 'sleep'
    | 'swim'
    | 'shower'
    | 'hidden';
  facing?: number; // radians, optional override when idle/sit/eat/cook/sleep/swim/shower
  routeDoors?: DoorId[];
}

export interface CharacterFrame {
  pos: [number, number, number];
  rotationY: number;
  isWalking: boolean;
  isSitting: boolean;
  isEating: boolean;
  isCooking: boolean;
  isCarryingPlates: boolean;
  isSleeping: boolean;
  isSwimming: boolean;
  isShowering: boolean;
  showBackpack: boolean;
  visible: boolean;
  activeRouteDoors: DoorId[];
}

export interface VehicleFrame {
  pos: [number, number, number];
  rotationY: number;
  visible: boolean;
  hazardsOn: boolean;
  headlightsOn: boolean;
  needsSlidingGate?: boolean;
}

export interface RoutineSnapshot {
  phaseLabel: string;
  tablePlatesVisible: boolean;
  guestTablePlateVisible: boolean;
  cookingActive: boolean;
  showerActive: boolean;
  laundryPhase: 'none' | 'washer' | 'dryer';
  guestRoomOccupied: boolean;
  baba: CharacterFrame;
  anne: CharacterFrame;
  cocuk: CharacterFrame;
  misafir: CharacterFrame;
  misafirAnne: CharacterFrame;
  dadCar: VehicleFrame;
  guestCar: VehicleFrame;
  schoolBus: VehicleFrame;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeInQuad(t: number): number {
  return t * t;
}

function easeOutQuad(t: number): number {
  return 1 - (1 - t) * (1 - t);
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * t) - 1) / 2;
}

function lerpAngle(a: number, b: number, t: number): number {
  let diff = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return a + diff * t;
}

// ======================= NAVIGATION GRAPH (ZERO WALL/FURNITURE CLIPPING) =======================
const NAV_NODES = {
  // Outdoor
  busDoor: [-0.2, 0.0, 16.4] as [number, number, number],
  pedGate: [-0.2, 0.0, 14.0] as [number, number, number],
  walkwayMid: [-0.2, 0.0, 9.0] as [number, number, number],
  frontOutside: [-0.25, 0.0, 4.6] as [number, number, number],
  porchAnne: [-1.25, 0.0, 4.65] as [number, number, number],
  porchCocuk: [-0.15, 0.0, 4.95] as [number, number, number],
  porchMisafir: [0.15, 0.0, 6.05] as [number, number, number],
  porchMisafirAnne: [1.15, 0.0, 5.45] as [number, number, number],
  drivewayFront: [-7.8, 0.0, 4.6] as [number, number, number],
  carDoor: [-9.2, 0.0, -0.8] as [number, number, number],
  poolDeckWest: [4.0, 0.0, 7.6] as [number, number, number],
  poolEdgeEntry: [4.85, 0.0, 8.5] as [number, number, number],

  // Ground Floor Hall & Doors
  frontDoor: [-0.25, 0.21, 3.5] as [number, number, number],
  hallFront: [-0.55, 0.21, 2.2] as [number, number, number],
  hallMid: [-0.55, 0.21, 1.2] as [number, number, number],
  hallBack: [-0.55, 0.21, -2.5] as [number, number, number],

  // Ground Bathroom & Shower Cabin
  groundBathDoor: [-0.3, 0.21, -3.5] as [number, number, number],
  groundBathIn: [0.25, 0.21, -4.8] as [number, number, number],
  showerCabin: [0.75, 0.27, -6.25] as [number, number, number],

  // Guest Room (Ground Floor East Rear)
  guestDoor: [1.5, 0.21, -3.0] as [number, number, number],
  guestIn: [2.6, 0.21, -3.5] as [number, number, number],
  guestBedSide: [3.65, 0.21, -5.2] as [number, number, number],

  // Staircase (treads along X=0.78 from Z=+0.7 to Z=-2.1, flush with tread tops)
  stairBot: [0.78, 0.21, 0.94] as [number, number, number],
  stairMid: [0.78, 2.0, -0.7] as [number, number, number],
  stairTop: [0.78, 3.61, -2.22] as [number, number, number],

  // Kitchen (clear of table [-4.2, 1.4], chairs, and fridge [-2.6, -1.02])
  kitchenDoor: [-2.0, 0.21, 1.2] as [number, number, number],
  kitchenNorthSide: [-2.7, 0.21, 0.15] as [number, number, number],
  kitchenNorthChair: [-4.2, 0.21, 0.25] as [number, number, number],
  kitchenCounter: [-5.7, 0.21, -0.15] as [number, number, number],
  kitchenSouthSide: [-2.7, 0.21, 2.65] as [number, number, number],
  kitchenSouthChair: [-4.2, 0.21, 2.65] as [number, number, number],

  // Utility
  utilityDoor: [-2.0, 0.21, -2.5] as [number, number, number],
  utilityIn: [-3.8, 0.21, -4.4] as [number, number, number],
  utilityMachines: [-5.4, 0.21, -5.4] as [number, number, number],

  // Salon (clear of chaise [2.45, 0.55], main sofa [4.25, 1.75], coffee table [4.35, 0.25])
  salonDoor: [1.5, 0.21, 2.0] as [number, number, number],
  salonBackWest: [2.05, 0.21, 2.8] as [number, number, number],
  salonBackEast: [5.95, 0.21, 2.8] as [number, number, number],
  salonSofaFrontEast: [5.95, 0.21, 1.05] as [number, number, number],
  salonSofaFrontCenter: [4.25, 0.21, 1.05] as [number, number, number],
  salonChaiseFront: [3.2, 0.21, 0.95] as [number, number, number],

  // Upper Landing & Rooms (staying clear of stairwell opening X in [0.1, 1.45], Z in [-2.3, 0.9])
  landingRear: [0.78, 3.61, -2.8] as [number, number, number],
  landingWestRear: [-0.65, 3.61, -2.8] as [number, number, number],
  landingWestMid: [-0.65, 3.61, -0.8] as [number, number, number],

  // Master Suite
  masterDoor: [1.5, 3.61, -2.8] as [number, number, number],
  masterIn: [2.45, 3.61, -2.8] as [number, number, number],
  masterWestSide: [2.7, 3.61, -1.2] as [number, number, number],
  masterFootWest: [2.5, 3.61, 0.2] as [number, number, number],
  masterFootEast: [5.9, 3.61, 0.2] as [number, number, number],
  masterEastSide: [5.9, 3.61, -1.2] as [number, number, number],

  // Kids Room
  kidsDoor: [-2.0, 3.61, -3.0] as [number, number, number],
  kidsIn: [-3.1, 3.61, -3.2] as [number, number, number],
  kidsPlayRug: [-4.3, 3.61, -3.8] as [number, number, number],
  kidsBedSide: [-4.2, 3.61, -4.9] as [number, number, number],
  kidsDeskApproach: [-2.6, 3.61, -5.2] as [number, number, number],

  // Office
  officeDoor: [-2.0, 3.61, -0.8] as [number, number, number],
  officeIn: [-3.5, 3.61, -0.1] as [number, number, number],
  officeChairFront: [-4.05, 3.61, 1.2] as [number, number, number],
} as const;

export type NavNodeId = keyof typeof NAV_NODES;

const NAV_GRAPH: Record<NavNodeId, NavNodeId[]> = {
  busDoor: ['pedGate'],
  pedGate: ['busDoor', 'walkwayMid'],
  walkwayMid: ['pedGate', 'frontOutside', 'porchMisafir', 'porchMisafirAnne'],
  frontOutside: [
    'walkwayMid',
    'porchAnne',
    'porchCocuk',
    'porchMisafir',
    'porchMisafirAnne',
    'frontDoor',
    'drivewayFront',
    'poolDeckWest',
  ],
  porchAnne: ['frontOutside'],
  porchCocuk: ['frontOutside'],
  porchMisafir: ['frontOutside', 'walkwayMid'],
  porchMisafirAnne: ['frontOutside', 'walkwayMid'],
  drivewayFront: ['frontOutside', 'carDoor'],
  carDoor: ['drivewayFront'],
  poolDeckWest: ['frontOutside', 'poolEdgeEntry'],
  poolEdgeEntry: ['poolDeckWest'],

  frontDoor: ['frontOutside', 'hallFront'],
  hallFront: ['frontDoor', 'hallMid', 'salonDoor'],
  hallMid: ['hallFront', 'hallBack', 'kitchenDoor', 'stairBot', 'salonDoor'],
  hallBack: ['hallMid', 'utilityDoor', 'groundBathDoor', 'guestDoor'],

  groundBathDoor: ['hallBack', 'groundBathIn'],
  groundBathIn: ['groundBathDoor', 'showerCabin'],
  showerCabin: ['groundBathIn'],

  guestDoor: ['hallBack', 'guestIn'],
  guestIn: ['guestDoor', 'guestBedSide'],
  guestBedSide: ['guestIn'],

  stairBot: ['hallMid', 'stairMid'],
  stairMid: ['stairBot', 'stairTop'],
  stairTop: ['stairMid', 'landingRear'],

  kitchenDoor: ['hallMid', 'kitchenNorthSide', 'kitchenSouthSide'],
  kitchenNorthSide: ['kitchenDoor', 'kitchenCounter', 'kitchenNorthChair'],
  kitchenNorthChair: ['kitchenNorthSide'],
  kitchenCounter: ['kitchenNorthSide'],
  kitchenSouthSide: ['kitchenDoor', 'kitchenSouthChair'],
  kitchenSouthChair: ['kitchenSouthSide'],

  utilityDoor: ['hallBack', 'utilityIn'],
  utilityIn: ['utilityDoor', 'utilityMachines'],
  utilityMachines: ['utilityIn'],

  salonDoor: ['hallFront', 'hallMid', 'salonBackWest'],
  salonBackWest: ['salonDoor', 'salonBackEast'],
  salonBackEast: ['salonBackWest', 'salonSofaFrontEast'],
  salonSofaFrontEast: ['salonBackEast', 'salonSofaFrontCenter'],
  salonSofaFrontCenter: ['salonSofaFrontEast', 'salonChaiseFront'],
  salonChaiseFront: ['salonSofaFrontCenter'],

  landingRear: ['stairTop', 'landingWestRear', 'masterDoor'],
  landingWestRear: ['landingRear', 'landingWestMid', 'kidsDoor'],
  landingWestMid: ['landingWestRear', 'officeDoor'],

  masterDoor: ['landingRear', 'masterIn'],
  masterIn: ['masterDoor', 'masterWestSide', 'masterFootWest'],
  masterWestSide: ['masterIn', 'masterFootWest'],
  masterFootWest: ['masterIn', 'masterWestSide', 'masterFootEast'],
  masterFootEast: ['masterFootWest', 'masterEastSide'],
  masterEastSide: ['masterFootEast'],

  kidsDoor: ['landingWestRear', 'kidsIn'],
  kidsIn: ['kidsDoor', 'kidsPlayRug', 'kidsBedSide', 'kidsDeskApproach'],
  kidsPlayRug: ['kidsIn'],
  kidsBedSide: ['kidsIn'],
  kidsDeskApproach: ['kidsIn'],

  officeDoor: ['landingWestMid', 'officeIn'],
  officeIn: ['officeDoor', 'officeChairFront'],
  officeChairFront: ['officeIn'],
};

function findNavPath(from: NavNodeId, to: NavNodeId): NavNodeId[] {
  if (from === to) return [from];
  const queue: NavNodeId[][] = [[from]];
  const visited = new Set<NavNodeId>([from]);
  while (queue.length > 0) {
    const path = queue.shift()!;
    const tail = path[path.length - 1];
    for (const nbr of NAV_GRAPH[tail]) {
      if (visited.has(nbr)) continue;
      const nextPath = [...path, nbr];
      if (nbr === to) return nextPath;
      visited.add(nbr);
      queue.push(nextPath);
    }
  }
  return [from, to];
}

const DOOR_NAV_NODE_MAP: Partial<Record<NavNodeId, DoorId>> = {
  frontDoor: 'frontDoor',
  utilityDoor: 'utilityDoor',
  kitchenDoor: 'kitchenDoor',
  guestDoor: 'guestDoor',
  salonDoor: 'salonDoor',
  groundBathDoor: 'groundBathDoor',
  kidsDoor: 'kidsDoor',
  officeDoor: 'officeDoor',
  masterDoor: 'masterDoor',
};

function appendWalkRoute(
  track: Waypoint[],
  startHour: number,
  fromNode: NavNodeId,
  toNode: NavNodeId,
  opts?: {
    standUpFrom?: {
      pos: [number, number, number];
      state: Waypoint['state'];
      facing: number;
      standDelay?: number;
    };
    finalPos?: [number, number, number];
    finalState?: Waypoint['state'];
    finalFacing?: number;
    carry?: boolean;
    hideAtEnd?: boolean;
  }
): number {
  const nodeIds = findNavPath(fromNode, toNode);
  const routeDoors: DoorId[] = [];
  for (const nid of nodeIds) {
    const did = DOOR_NAV_NODE_MAP[nid];
    if (did && !routeDoors.includes(did)) {
      routeDoors.push(did);
    }
  }
  const activeDoors = routeDoors.length > 0 ? routeDoors : undefined;

  let walkStartH = startHour;
  if (opts?.standUpFrom) {
    track.push({
      h: startHour,
      pos: opts.standUpFrom.pos,
      state: opts.standUpFrom.state,
      facing: opts.standUpFrom.facing,
    });
    const sPos = NAV_NODES[fromNode];
    const standDist = Math.hypot(
      sPos[0] - opts.standUpFrom.pos[0],
      sPos[1] - opts.standUpFrom.pos[1],
      sPos[2] - opts.standUpFrom.pos[2]
    );
    const standDur = Math.max(
      opts.standUpFrom.standDelay ?? 0.015,
      standDist / WALK_UNITS_PER_SIM_HOUR
    );
    walkStartH = startHour + standDur;
    track.push({
      h: walkStartH,
      pos: sPos,
      state: opts?.carry ? 'carry' : 'walk',
      routeDoors: activeDoors,
    });
  }

  const points: [number, number, number][] = nodeIds.map((id) => NAV_NODES[id]);
  if (opts?.finalPos) {
    const last = points[points.length - 1];
    if (
      Math.hypot(last[0] - opts.finalPos[0], last[2] - opts.finalPos[2]) > 0.05 ||
      Math.abs(last[1] - opts.finalPos[1]) > 0.05
    ) {
      points.push(opts.finalPos);
    }
  }

  const dists: number[] = [];
  let totalDist = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const d = Math.hypot(
      points[i + 1][0] - points[i][0],
      points[i + 1][1] - points[i][1],
      points[i + 1][2] - points[i][2]
    );
    const seg = Math.max(0.05, d);
    dists.push(seg);
    totalDist += seg;
  }

  // Strictly constant physical walking speed (totalDist / WALK_UNITS_PER_SIM_HOUR)
  const walkDuration = totalDist > 0.01 ? totalDist / WALK_UNITS_PER_SIM_HOUR : 0.01;
  const walkEndH = walkStartH + walkDuration;

  let acc = 0;
  for (let i = 0; i < points.length; i++) {
    const isLast = i === points.length - 1;
    const frac = totalDist > 0 ? acc / totalDist : 1;
    const h = walkStartH + frac * walkDuration;
    track.push({
      h,
      pos: points[i],
      state: isLast ? (opts?.finalState ?? 'idle') : opts?.carry ? 'carry' : 'walk',
      facing: isLast ? opts?.finalFacing : undefined,
      routeDoors: !isLast ? activeDoors : undefined,
    });
    if (i < dists.length) acc += dists[i];
  }

  if (opts?.hideAtEnd && opts.finalPos) {
    const hideH = walkEndH + 0.005;
    track.push({
      h: hideH,
      pos: opts.finalPos,
      state: 'hidden',
    });
    return hideH;
  }
  return walkEndH;
}

function sampleTrack(
  track: Waypoint[],
  hour: number,
  isKid = false,
  dayOfWeek = 0
): CharacterFrame {
  const h = ((hour % 24) + 24) % 24;
  if (track.length === 0) {
    return {
      pos: [0, 0, 0],
      rotationY: 0,
      isWalking: false,
      isSitting: false,
      isEating: false,
      isCooking: false,
      isCarryingPlates: false,
      isSleeping: false,
      isSwimming: false,
      isShowering: false,
      showBackpack: false,
      visible: false,
      activeRouteDoors: [],
    };
  }

  let prev = track[0];
  let next = track[track.length - 1];
  for (let i = 0; i < track.length - 1; i++) {
    if (h >= track[i].h && h <= track[i + 1].h) {
      prev = track[i];
      next = track[i + 1];
      break;
    }
  }
  if (h > track[track.length - 1].h) {
    prev = track[track.length - 1];
    next = track[track.length - 1];
  }

  const span = Math.max(0.0001, next.h - prev.h);
  const t = Math.min(1, Math.max(0, (h - prev.h) / span));

  const isHidden = prev.state === 'hidden' || (next.state === 'hidden' && t > 0.92);
  const x = lerp(prev.pos[0], next.pos[0], t);
  const y = lerp(prev.pos[1], next.pos[1], t);
  const z = lerp(prev.pos[2], next.pos[2], t);

  const dx = next.pos[0] - prev.pos[0];
  const dy = next.pos[1] - prev.pos[1];
  const dz = next.pos[2] - prev.pos[2];
  const moved = Math.hypot(dx, dz) > 0.03 || Math.abs(dy) > 0.03;

  const isSleeping = !isHidden && !moved && prev.state === 'sleep' && next.state === 'sleep';
  const isSwimming = !isHidden && !moved && prev.state === 'swim' && next.state === 'swim';
  const isShowering = !isHidden && !moved && prev.state === 'shower' && next.state === 'shower';
  const isCooking = !isHidden && !moved && prev.state === 'cook' && next.state === 'cook';
  const isCarryingPlates =
    !isHidden &&
    !isSleeping &&
    !isSwimming &&
    !isShowering &&
    !isCooking &&
    (prev.state === 'carry' || (moved && next.state === 'carry'));
  const isWalking =
    !isHidden &&
    !isSleeping &&
    !isSwimming &&
    !isShowering &&
    !isCooking &&
    (moved || prev.state === 'walk' || prev.state === 'carry');
  const isEating =
    !isWalking && !isSleeping && !isSwimming && !isShowering && !isCooking && prev.state === 'eat';
  const isSitting =
    !isWalking &&
    !isSleeping &&
    !isSwimming &&
    !isShowering &&
    !isCooking &&
    (prev.state === 'sit' || prev.state === 'eat');

  let rotY = prev.facing ?? 0;
  if (moved && !isHidden && !isSleeping && !isSwimming && !isShowering) {
    rotY = Math.atan2(dx, dz);
  } else if (prev.facing !== undefined && next.facing !== undefined) {
    rotY = lerpAngle(prev.facing, next.facing, t);
  }

  const isWeekday = dayOfWeek < 5;
  const showBackpack =
    isWeekday &&
    isKid &&
    !isSleeping &&
    !isSwimming &&
    !isShowering &&
    !isCooking &&
    ((h >= 8.08 && h <= 8.35) || (h >= 16.68 && h <= 17.02));

  const activeRouteDoors: DoorId[] = isWalking
    ? (prev.routeDoors ?? next.routeDoors ?? [])
    : [];

  return {
    pos: [x, y, z],
    rotationY: rotY,
    isWalking,
    isSitting,
    isEating,
    isCooking,
    isCarryingPlates,
    isSleeping,
    isSwimming,
    isShowering,
    showBackpack,
    visible: !isHidden,
    activeRouteDoors,
  };
}

// ======================= CONST POSES =======================
const BABA_BED_POS: [number, number, number] = [4.9, 4.14, -0.56];
const ANNE_BED_POS: [number, number, number] = [3.9, 4.14, -0.65];
const COCUK_BED_POS: [number, number, number] = [-5.4, 4.1, -4.91];
const MISAFIR_BED_POS: [number, number, number] = [4.8, 0.67, -5.12];

const BABA_DINING_POS: [number, number, number] = [-3.25, 0.21, 1.4];
const ANNE_DINING_POS: [number, number, number] = [-5.15, 0.21, 1.4];
const COCUK_DINING_POS: [number, number, number] = [-4.2, 0.21, 2.15];
const MISAFIR_DINING_POS: [number, number, number] = [-4.2, 0.21, 0.65];

const BABA_SOFA_POS: [number, number, number] = [3.45, 0.21, 1.65];
const ANNE_SOFA_POS: [number, number, number] = [4.25, 0.21, 1.65];
const COCUK_SOFA_POS: [number, number, number] = [5.05, 0.21, 1.65];
const MISAFIR_SOFA_POS: [number, number, number] = [2.45, 0.21, 0.65];

const OFFICE_CHAIR_POS: [number, number, number] = [-4.72, 3.61, 1.2];
const KIDS_DESK_CHAIR_POS: [number, number, number] = [-3.2, 3.61, -5.65];

const BABA_POOL_SWIM: [number, number, number] = [7.8, -1.15, 7.6];
const ANNE_POOL_SWIM: [number, number, number] = [10.3, -1.15, 9.2];
const COCUK_POOL_SWIM: [number, number, number] = [12.1, -1.15, 7.8];
const MISAFIR_POOL_SWIM: [number, number, number] = [9.1, -1.15, 7.1];

// ======================= BUILD WEEKDAY TRACKS =======================
function buildBabaWeekday(officeEvening: boolean): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: BABA_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 7.02, 'masterEastSide', 'kitchenDoor', {
    standUpFrom: { pos: BABA_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: BABA_DINING_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 7.68, pos: BABA_DINING_POS, state: 'sit', facing: -Math.PI / 2 });
  t.push({ h: 7.69, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });
  // 08:50 walk calmly to garage car; board before 08:89 engine start
  appendWalkRoute(t, 8.5, 'kitchenDoor', 'carDoor', {
    standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: NAV_NODES.carDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 18.29, pos: NAV_NODES.carDoor, state: 'hidden' });
  appendWalkRoute(t, 18.3, 'carDoor', 'kitchenDoor', {
    finalPos: BABA_DINING_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 18.73, pos: BABA_DINING_POS, state: 'sit', facing: -Math.PI / 2 });
  t.push({ h: 18.74, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });

  if (officeEvening) {
    appendWalkRoute(t, 18.96, 'kitchenDoor', 'officeChairFront', {
      standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
      finalPos: OFFICE_CHAIR_POS,
      finalState: 'sit',
      finalFacing: -Math.PI / 2,
    });
    appendWalkRoute(t, 21.7, 'officeChairFront', 'salonSofaFrontCenter', {
      standUpFrom: { pos: OFFICE_CHAIR_POS, state: 'sit', facing: -Math.PI / 2, standDelay: 0.02 },
      finalPos: BABA_SOFA_POS,
      finalState: 'sit',
      finalFacing: Math.PI,
    });
  } else {
    const showerEnd = appendWalkRoute(t, 18.96, 'kitchenDoor', 'showerCabin', {
      standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
      finalPos: NAV_NODES.showerCabin,
      finalState: 'shower',
      finalFacing: 0,
    });
    appendWalkRoute(t, Math.max(19.34, showerEnd + 0.16), 'showerCabin', 'salonSofaFrontCenter', {
      standUpFrom: { pos: NAV_NODES.showerCabin, state: 'shower', facing: 0, standDelay: 0.015 },
      finalPos: BABA_SOFA_POS,
      finalState: 'sit',
      finalFacing: Math.PI,
    });
  }

  appendWalkRoute(t, 22.5, 'salonSofaFrontCenter', 'masterEastSide', {
    standUpFrom: { pos: BABA_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.masterEastSide,
    finalState: 'idle',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 23.72, pos: NAV_NODES.masterEastSide, state: 'idle', facing: -Math.PI / 2 });
  t.push({ h: 23.75, pos: BABA_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: BABA_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildAnneWeekday(isLaundryDay: boolean): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: ANNE_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 6.98, 'masterWestSide', 'kitchenCounter', {
    standUpFrom: { pos: ANNE_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: NAV_NODES.kitchenCounter,
    finalState: 'cook',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 7.62, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 7.625, pos: NAV_NODES.kitchenCounter, state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 7.68, pos: [-5.45, 0.21, 1.4], state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 7.69, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  t.push({ h: 8.35, pos: ANNE_DINING_POS, state: 'sit', facing: Math.PI / 2 });
  appendWalkRoute(t, 9.0, 'kitchenSouthSide', 'officeChairFront', {
    standUpFrom: { pos: ANNE_DINING_POS, state: 'sit', facing: Math.PI / 2, standDelay: 0.02 },
    finalPos: OFFICE_CHAIR_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  appendWalkRoute(t, 11.4, 'officeChairFront', 'poolDeckWest', {
    standUpFrom: { pos: OFFICE_CHAIR_POS, state: 'sit', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: NAV_NODES.poolDeckWest,
    finalState: 'idle',
    finalFacing: Math.PI / 2,
  });

  if (isLaundryDay) {
    const utilEnd = appendWalkRoute(t, 14.0, 'poolDeckWest', 'utilityMachines', {
      finalPos: NAV_NODES.utilityMachines,
      finalState: 'idle',
      finalFacing: Math.PI,
    });
    appendWalkRoute(t, Math.max(14.48, utilEnd + 0.1), 'utilityMachines', 'kitchenCounter', {
      finalPos: NAV_NODES.kitchenCounter,
      finalState: 'idle',
      finalFacing: -Math.PI / 2,
    });
  } else {
    appendWalkRoute(t, 14.0, 'poolDeckWest', 'kitchenCounter', {
      finalPos: NAV_NODES.kitchenCounter,
      finalState: 'idle',
      finalFacing: -Math.PI / 2,
    });
  }

  t.push({ h: 18.39, pos: NAV_NODES.kitchenCounter, state: 'idle', facing: -Math.PI / 2 });
  t.push({ h: 18.4, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 18.67, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 18.675, pos: NAV_NODES.kitchenCounter, state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 18.73, pos: [-5.45, 0.21, 1.4], state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 18.74, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  t.push({ h: 19.01, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  appendWalkRoute(t, 19.024, 'kitchenSouthSide', 'salonSofaFrontCenter', {
    standUpFrom: { pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2, standDelay: 0.02 },
    finalPos: ANNE_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  const utilNightEnd = appendWalkRoute(t, 22.532, 'salonSofaFrontCenter', 'utilityIn', {
    standUpFrom: { pos: ANNE_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.utilityIn,
    finalState: 'idle',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, Math.max(22.92, utilNightEnd + 0.12), 'utilityIn', 'masterWestSide', {
    finalPos: NAV_NODES.masterWestSide,
    finalState: 'idle',
    finalFacing: Math.PI / 2,
  });
  t.push({ h: 23.72, pos: NAV_NODES.masterWestSide, state: 'idle', facing: Math.PI / 2 });
  t.push({ h: 23.75, pos: ANNE_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: ANNE_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildCocukWeekday(showerEvening: boolean): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: COCUK_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 7.06, 'kidsBedSide', 'kitchenSouthChair', {
    standUpFrom: { pos: COCUK_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: COCUK_DINING_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  t.push({ h: 7.68, pos: COCUK_DINING_POS, state: 'sit', facing: Math.PI });
  t.push({ h: 7.69, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });
  appendWalkRoute(t, 7.98, 'kitchenSouthChair', 'busDoor', {
    standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.busDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 16.68, pos: NAV_NODES.busDoor, state: 'hidden' });
  appendWalkRoute(t, 16.7, 'busDoor', 'kidsDeskApproach', {
    finalPos: KIDS_DESK_CHAIR_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 18.2, 'kidsDeskApproach', 'kitchenSouthChair', {
    standUpFrom: { pos: KIDS_DESK_CHAIR_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: COCUK_DINING_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  t.push({ h: 18.73, pos: COCUK_DINING_POS, state: 'sit', facing: Math.PI });
  t.push({ h: 18.74, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });

  if (showerEvening) {
    const showerEnd = appendWalkRoute(t, 18.96, 'kitchenSouthChair', 'showerCabin', {
      standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
      finalPos: NAV_NODES.showerCabin,
      finalState: 'shower',
      finalFacing: 0,
    });
    appendWalkRoute(t, Math.max(19.34, showerEnd + 0.16), 'showerCabin', 'salonSofaFrontCenter', {
      standUpFrom: { pos: NAV_NODES.showerCabin, state: 'shower', facing: 0, standDelay: 0.015 },
      finalPos: COCUK_SOFA_POS,
      finalState: 'sit',
      finalFacing: Math.PI,
    });
  } else {
    appendWalkRoute(t, 18.992, 'kitchenSouthChair', 'salonSofaFrontCenter', {
      standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
      finalPos: COCUK_SOFA_POS,
      finalState: 'sit',
      finalFacing: Math.PI,
    });
  }

  appendWalkRoute(t, 22.564, 'salonSofaFrontCenter', 'kidsBedSide', {
    standUpFrom: { pos: COCUK_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.kidsBedSide,
    finalState: 'idle',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 23.22, pos: NAV_NODES.kidsBedSide, state: 'idle', facing: -Math.PI / 2 });
  t.push({ h: 23.25, pos: COCUK_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: COCUK_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

// ======================= SATURDAY TRACKS (NO POOL! Outing -> Dinner -> Guest Car Drop-Off ~19:00) =======================
function buildBabaSaturday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: BABA_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 9.16, 'masterEastSide', 'kitchenDoor', {
    standUpFrom: { pos: BABA_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: BABA_DINING_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 9.82, pos: BABA_DINING_POS, state: 'sit', facing: -Math.PI / 2 });
  t.push({ h: 9.83, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });
  appendWalkRoute(t, 11.15, 'kitchenDoor', 'salonSofaFrontCenter', {
    standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: BABA_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 12.6, 'salonSofaFrontCenter', 'carDoor', {
    standUpFrom: { pos: BABA_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.carDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 17.24, pos: NAV_NODES.carDoor, state: 'hidden' });
  // Family returns 17:25 -> Dinner served at 17:99-18:62
  appendWalkRoute(t, 17.25, 'carDoor', 'kitchenDoor', {
    finalPos: BABA_DINING_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 17.98, pos: BABA_DINING_POS, state: 'sit', facing: -Math.PI / 2 });
  t.push({ h: 17.99, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });
  t.push({ h: 18.49, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });
  // Salon 18:50-22:83
  appendWalkRoute(t, 18.5, 'kitchenDoor', 'salonSofaFrontCenter', {
    standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: BABA_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 22.832, 'salonSofaFrontCenter', 'masterEastSide', {
    standUpFrom: { pos: BABA_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.masterEastSide,
    finalState: 'idle',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 23.72, pos: NAV_NODES.masterEastSide, state: 'idle', facing: -Math.PI / 2 });
  t.push({ h: 23.75, pos: BABA_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: BABA_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildAnneSaturday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: ANNE_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 9.12, 'masterWestSide', 'kitchenCounter', {
    standUpFrom: { pos: ANNE_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: NAV_NODES.kitchenCounter,
    finalState: 'cook',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 9.76, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 9.765, pos: NAV_NODES.kitchenCounter, state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 9.82, pos: [-5.45, 0.21, 1.4], state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 9.83, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  appendWalkRoute(t, 11.182, 'kitchenSouthSide', 'salonSofaFrontCenter', {
    standUpFrom: { pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2, standDelay: 0.02 },
    finalPos: ANNE_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 12.632, 'salonSofaFrontCenter', 'carDoor', {
    standUpFrom: { pos: ANNE_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.carDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 17.27, pos: NAV_NODES.carDoor, state: 'hidden' });
  // Return 17:282 -> Kitchen counter -> Cook & Serve Dinner
  appendWalkRoute(t, 17.282, 'carDoor', 'kitchenCounter', {
    finalPos: NAV_NODES.kitchenCounter,
    finalState: 'cook',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 17.92, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 17.925, pos: NAV_NODES.kitchenCounter, state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 17.98, pos: [-5.45, 0.21, 1.4], state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 17.99, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  t.push({ h: 18.52, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  // Salon -> Walk 2.0s AFTER Cocuk (19:11) to dedicated porchAnne spot
  appendWalkRoute(t, 18.532, 'kitchenSouthSide', 'salonSofaFrontCenter', {
    standUpFrom: { pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2, standDelay: 0.02 },
    finalPos: ANNE_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 19.11, 'salonSofaFrontCenter', 'porchAnne', {
    standUpFrom: { pos: ANNE_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.porchAnne,
    finalState: 'idle',
    finalFacing: 0.45,
  });
  t.push({ h: 19.59, pos: NAV_NODES.porchAnne, state: 'idle', facing: 0.45 });
  // Sequential return 0.8s after Misafir
  appendWalkRoute(t, 19.604, 'porchAnne', 'salonSofaFrontCenter', {
    finalPos: ANNE_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 22.864, 'salonSofaFrontCenter', 'masterWestSide', {
    standUpFrom: { pos: ANNE_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.masterWestSide,
    finalState: 'idle',
    finalFacing: Math.PI / 2,
  });
  t.push({ h: 23.72, pos: NAV_NODES.masterWestSide, state: 'idle', facing: Math.PI / 2 });
  t.push({ h: 23.75, pos: ANNE_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: ANNE_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildCocukSaturday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: COCUK_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 9.2, 'kidsBedSide', 'kitchenSouthChair', {
    standUpFrom: { pos: COCUK_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: COCUK_DINING_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  t.push({ h: 9.82, pos: COCUK_DINING_POS, state: 'sit', facing: Math.PI });
  t.push({ h: 9.83, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });
  appendWalkRoute(t, 11.214, 'kitchenSouthChair', 'salonSofaFrontCenter', {
    standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
    finalPos: COCUK_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, 12.664, 'salonSofaFrontCenter', 'carDoor', {
    standUpFrom: { pos: COCUK_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.carDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 17.3, pos: NAV_NODES.carDoor, state: 'hidden' });
  // Return 17:314 -> Dinner
  appendWalkRoute(t, 17.314, 'carDoor', 'kitchenSouthChair', {
    finalPos: COCUK_DINING_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  t.push({ h: 17.98, pos: COCUK_DINING_POS, state: 'sit', facing: Math.PI });
  t.push({ h: 17.99, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });
  t.push({ h: 18.55, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });
  appendWalkRoute(t, 18.564, 'kitchenSouthChair', 'salonSofaFrontCenter', {
    standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
    finalPos: COCUK_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  // 19:03 FIRST rises to greet Cousin at dedicated porchCocuk spot (2.0s before Anne)
  appendWalkRoute(t, 19.03, 'salonSofaFrontCenter', 'porchCocuk', {
    standUpFrom: { pos: COCUK_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.porchCocuk,
    finalState: 'idle',
    finalFacing: 0.15,
  });
  t.push({ h: 19.53, pos: NAV_NODES.porchCocuk, state: 'idle', facing: 0.15 });
  // Escort first into Kids Room at 19:54
  appendWalkRoute(t, 19.54, 'porchCocuk', 'kidsDeskApproach', {
    finalPos: KIDS_DESK_CHAIR_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  // Join parents in Salon 20:55-22:80
  appendWalkRoute(t, 20.55, 'kidsDeskApproach', 'salonSofaFrontCenter', {
    standUpFrom: { pos: KIDS_DESK_CHAIR_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: COCUK_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  const cocukSatBedWalkEnd = appendWalkRoute(t, 22.8, 'salonSofaFrontCenter', 'kidsBedSide', {
    standUpFrom: { pos: COCUK_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.kidsBedSide,
    finalState: 'idle',
    finalFacing: -Math.PI / 2,
  });
  t.push({
    h: Math.max(23.35, cocukSatBedWalkEnd + 0.04),
    pos: COCUK_BED_POS,
    state: 'sleep',
    facing: 0,
  });
  t.push({ h: 24.0, pos: COCUK_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

// ======================= SUNDAY TRACKS =======================
function buildBabaSunday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: BABA_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 8.76, 'masterEastSide', 'kitchenDoor', {
    standUpFrom: { pos: BABA_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: BABA_DINING_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 9.42, pos: BABA_DINING_POS, state: 'sit', facing: -Math.PI / 2 });
  t.push({ h: 9.43, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });
  appendWalkRoute(t, 10.3, 'kitchenDoor', 'officeChairFront', {
    standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: OFFICE_CHAIR_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  appendWalkRoute(t, 15.25, 'officeChairFront', 'poolEdgeEntry', {
    standUpFrom: { pos: OFFICE_CHAIR_POS, state: 'sit', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: BABA_POOL_SWIM,
    finalState: 'swim',
    finalFacing: 0.4,
  });
  const bShowerEnd = appendWalkRoute(t, 17.44, 'poolEdgeEntry', 'showerCabin', {
    standUpFrom: { pos: BABA_POOL_SWIM, state: 'swim', facing: 0.4, standDelay: 0.035 },
    finalPos: NAV_NODES.showerCabin,
    finalState: 'shower',
    finalFacing: 0,
  });
  appendWalkRoute(t, Math.max(17.95, bShowerEnd + 0.12), 'showerCabin', 'kitchenDoor', {
    standUpFrom: { pos: NAV_NODES.showerCabin, state: 'shower', facing: 0, standDelay: 0.015 },
    finalPos: BABA_DINING_POS,
    finalState: 'sit',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 18.34, pos: BABA_DINING_POS, state: 'sit', facing: -Math.PI / 2 });
  t.push({ h: 18.35, pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2 });
  appendWalkRoute(t, 18.92, 'kitchenDoor', 'salonSofaFrontCenter', {
    standUpFrom: { pos: BABA_DINING_POS, state: 'eat', facing: -Math.PI / 2, standDelay: 0.02 },
    finalPos: BABA_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  const babaSunBedEnd = appendWalkRoute(t, 21.432, 'salonSofaFrontCenter', 'masterEastSide', {
    standUpFrom: { pos: BABA_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.masterEastSide,
    finalState: 'idle',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: babaSunBedEnd + 0.04, pos: BABA_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: BABA_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildAnneSunday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: ANNE_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 8.72, 'masterWestSide', 'kitchenCounter', {
    standUpFrom: { pos: ANNE_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: NAV_NODES.kitchenCounter,
    finalState: 'cook',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 9.36, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 9.365, pos: NAV_NODES.kitchenCounter, state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 9.42, pos: [-5.45, 0.21, 1.4], state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 9.43, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });

  // Sunday Laundry + Morning Pool
  const utilSunEnd = appendWalkRoute(t, 10.35, 'kitchenSouthSide', 'utilityMachines', {
    standUpFrom: { pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2, standDelay: 0.015 },
    finalPos: NAV_NODES.utilityMachines,
    finalState: 'idle',
    finalFacing: Math.PI,
  });
  appendWalkRoute(t, Math.max(10.65, utilSunEnd + 0.12), 'utilityMachines', 'poolEdgeEntry', {
    finalPos: ANNE_POOL_SWIM,
    finalState: 'swim',
    finalFacing: -0.6,
  });
  // 14:70 (+2.0s after Cocuk) Exit pool to dedicated porchAnne spot for goodbye
  appendWalkRoute(t, 14.7, 'poolEdgeEntry', 'porchAnne', {
    standUpFrom: { pos: ANNE_POOL_SWIM, state: 'swim', facing: -0.6, standDelay: 0.035 },
    finalPos: NAV_NODES.porchAnne,
    finalState: 'idle',
    finalFacing: 0.45,
  });
  t.push({ h: 15.37, pos: NAV_NODES.porchAnne, state: 'idle', facing: 0.45 });
  // Back to afternoon pool swim 15:38 (+2.0s after Cocuk)
  appendWalkRoute(t, 15.38, 'porchAnne', 'poolEdgeEntry', {
    finalPos: ANNE_POOL_SWIM,
    finalState: 'swim',
    finalFacing: -0.6,
  });
  appendWalkRoute(t, 17.65, 'poolEdgeEntry', 'kitchenCounter', {
    standUpFrom: { pos: ANNE_POOL_SWIM, state: 'swim', facing: -0.6, standDelay: 0.035 },
    finalPos: NAV_NODES.kitchenCounter,
    finalState: 'cook',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: 18.28, pos: NAV_NODES.kitchenCounter, state: 'cook', facing: -Math.PI / 2 });
  t.push({ h: 18.285, pos: NAV_NODES.kitchenCounter, state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 18.34, pos: [-5.45, 0.21, 1.4], state: 'carry', facing: Math.PI / 2 });
  t.push({ h: 18.35, pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2 });
  appendWalkRoute(t, 18.952, 'kitchenSouthSide', 'salonSofaFrontCenter', {
    standUpFrom: { pos: ANNE_DINING_POS, state: 'eat', facing: Math.PI / 2, standDelay: 0.02 },
    finalPos: ANNE_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  const anneSunBedEnd = appendWalkRoute(t, 21.464, 'salonSofaFrontCenter', 'masterWestSide', {
    standUpFrom: { pos: ANNE_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.masterWestSide,
    finalState: 'idle',
    finalFacing: Math.PI / 2,
  });
  t.push({ h: anneSunBedEnd + 0.04, pos: ANNE_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: ANNE_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildCocukSunday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: COCUK_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 8.8, 'kidsBedSide', 'kitchenSouthChair', {
    standUpFrom: { pos: COCUK_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: COCUK_DINING_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  t.push({ h: 9.42, pos: COCUK_DINING_POS, state: 'sit', facing: Math.PI });
  t.push({ h: 9.43, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });
  appendWalkRoute(t, 10.35, 'kitchenSouthChair', 'poolEdgeEntry', {
    standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
    finalPos: COCUK_POOL_SWIM,
    finalState: 'swim',
    finalFacing: -Math.PI * 0.7,
  });
  // 14:62 Walk FIRST to porchCocuk to say goodbye to Cousin
  appendWalkRoute(t, 14.62, 'poolEdgeEntry', 'porchCocuk', {
    standUpFrom: { pos: COCUK_POOL_SWIM, state: 'swim', facing: -Math.PI * 0.7, standDelay: 0.035 },
    finalPos: NAV_NODES.porchCocuk,
    finalState: 'idle',
    finalFacing: 0.15,
  });
  t.push({ h: 15.29, pos: NAV_NODES.porchCocuk, state: 'idle', facing: 0.15 });
  // Back to pool until shower 17:20
  appendWalkRoute(t, 15.3, 'porchCocuk', 'poolEdgeEntry', {
    finalPos: COCUK_POOL_SWIM,
    finalState: 'swim',
    finalFacing: -Math.PI * 0.7,
  });
  const cShowerEnd = appendWalkRoute(t, 17.2, 'poolEdgeEntry', 'showerCabin', {
    standUpFrom: { pos: COCUK_POOL_SWIM, state: 'swim', facing: -Math.PI * 0.7, standDelay: 0.035 },
    finalPos: NAV_NODES.showerCabin,
    finalState: 'shower',
    finalFacing: 0,
  });
  appendWalkRoute(t, Math.max(17.7, cShowerEnd + 0.14), 'showerCabin', 'kitchenSouthChair', {
    standUpFrom: { pos: NAV_NODES.showerCabin, state: 'shower', facing: 0, standDelay: 0.015 },
    finalPos: COCUK_DINING_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  t.push({ h: 18.34, pos: COCUK_DINING_POS, state: 'sit', facing: Math.PI });
  t.push({ h: 18.35, pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI });
  appendWalkRoute(t, 18.984, 'kitchenSouthChair', 'salonSofaFrontCenter', {
    standUpFrom: { pos: COCUK_DINING_POS, state: 'eat', facing: Math.PI, standDelay: 0.02 },
    finalPos: COCUK_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI,
  });
  const cocukSunBedEnd = appendWalkRoute(t, 21.4, 'salonSofaFrontCenter', 'kidsBedSide', {
    standUpFrom: { pos: COCUK_SOFA_POS, state: 'sit', facing: Math.PI, standDelay: 0.02 },
    finalPos: NAV_NODES.kidsBedSide,
    finalState: 'idle',
    finalFacing: -Math.PI / 2,
  });
  t.push({ h: cocukSunBedEnd + 0.04, pos: COCUK_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: COCUK_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

// ======================= WEEKEND GUEST & GUEST MOM TRACKS =======================
const HIDDEN_TRACK: Waypoint[] = [
  { h: 0.0, pos: NAV_NODES.busDoor, state: 'hidden' },
  { h: 24.0, pos: NAV_NODES.busDoor, state: 'hidden' },
];

function buildMisafirSaturday(): Waypoint[] {
  const t: Waypoint[] = [
    { h: 0.0, pos: NAV_NODES.busDoor, state: 'hidden' },
    { h: 19.03, pos: NAV_NODES.busDoor, state: 'hidden' },
  ];
  // 19:04 Exits Guest Car -> stands at dedicated porchMisafir (>=1.0m apart from Cocuk & Anne)
  appendWalkRoute(t, 19.04, 'busDoor', 'porchMisafir', {
    finalPos: NAV_NODES.porchMisafir,
    finalState: 'idle',
    finalFacing: Math.PI,
  });
  t.push({ h: 19.56, pos: NAV_NODES.porchMisafir, state: 'idle', facing: Math.PI });
  // 19:572 Walks inside 0.8s after Cocuk -> Kids Room playtime
  appendWalkRoute(t, 19.572, 'porchMisafir', 'kidsPlayRug', {
    finalPos: NAV_NODES.kidsPlayRug,
    finalState: 'sit',
    finalFacing: 0.4,
  });
  // 20:582 Moves downstairs 0.8s after Cocuk to Salon Chaise
  appendWalkRoute(t, 20.582, 'kidsPlayRug', 'salonChaiseFront', {
    standUpFrom: { pos: NAV_NODES.kidsPlayRug, state: 'sit', facing: 0.4, standDelay: 0.02 },
    finalPos: MISAFIR_SOFA_POS,
    finalState: 'sit',
    finalFacing: Math.PI * 0.65,
  });
  // 22:35 Walks to Guest Room & sleeps
  const misSatBedEnd = appendWalkRoute(t, 22.35, 'salonChaiseFront', 'guestBedSide', {
    standUpFrom: { pos: MISAFIR_SOFA_POS, state: 'sit', facing: Math.PI * 0.65, standDelay: 0.02 },
    finalPos: NAV_NODES.guestBedSide,
    finalState: 'idle',
    finalFacing: Math.PI / 2,
  });
  t.push({ h: misSatBedEnd + 0.02, pos: NAV_NODES.guestBedSide, state: 'idle', facing: Math.PI / 2 });
  t.push({ h: misSatBedEnd + 0.06, pos: MISAFIR_BED_POS, state: 'sleep', facing: 0 });
  t.push({ h: 24.0, pos: MISAFIR_BED_POS, state: 'sleep', facing: 0 });
  return t;
}

function buildMisafirAnneSaturday(): Waypoint[] {
  const t: Waypoint[] = [
    { h: 0.0, pos: NAV_NODES.busDoor, state: 'hidden' },
    { h: 19.06, pos: NAV_NODES.busDoor, state: 'hidden' },
  ];
  appendWalkRoute(t, 19.072, 'busDoor', 'porchMisafirAnne', {
    finalPos: NAV_NODES.porchMisafirAnne,
    finalState: 'idle',
    finalFacing: -Math.PI * 0.75,
  });
  t.push({ h: 19.54, pos: NAV_NODES.porchMisafirAnne, state: 'idle', facing: -Math.PI * 0.75 });
  // Hands child off, walks back to Guest Car & leaves
  appendWalkRoute(t, 19.55, 'porchMisafirAnne', 'busDoor', {
    finalPos: NAV_NODES.busDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 24.0, pos: NAV_NODES.busDoor, state: 'hidden' });
  return t;
}

function buildMisafirSunday(): Waypoint[] {
  const t: Waypoint[] = [{ h: 0.0, pos: MISAFIR_BED_POS, state: 'sleep', facing: 0 }];
  appendWalkRoute(t, 8.84, 'guestBedSide', 'kitchenNorthChair', {
    standUpFrom: { pos: MISAFIR_BED_POS, state: 'sleep', facing: 0, standDelay: 0.02 },
    finalPos: MISAFIR_DINING_POS,
    finalState: 'sit',
    finalFacing: 0,
  });
  t.push({ h: 9.42, pos: MISAFIR_DINING_POS, state: 'sit', facing: 0 });
  t.push({ h: 9.43, pos: MISAFIR_DINING_POS, state: 'eat', facing: 0 });
  appendWalkRoute(t, 10.382, 'kitchenNorthChair', 'poolEdgeEntry', {
    standUpFrom: { pos: MISAFIR_DINING_POS, state: 'eat', facing: 0, standDelay: 0.02 },
    finalPos: MISAFIR_POOL_SWIM,
    finalState: 'swim',
    finalFacing: 0.9,
  });
  // 14:652 (+0.8s after Cocuk) Exits pool -> porchMisafir goodbye -> boards Guest Car
  appendWalkRoute(t, 14.652, 'poolEdgeEntry', 'porchMisafir', {
    standUpFrom: { pos: MISAFIR_POOL_SWIM, state: 'swim', facing: 0.9, standDelay: 0.035 },
    finalPos: NAV_NODES.porchMisafir,
    finalState: 'idle',
    finalFacing: -0.25,
  });
  t.push({ h: 15.27, pos: NAV_NODES.porchMisafir, state: 'idle', facing: -0.25 });
  appendWalkRoute(t, 15.28, 'porchMisafir', 'busDoor', {
    finalPos: NAV_NODES.busDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 24.0, pos: NAV_NODES.busDoor, state: 'hidden' });
  return t;
}

function buildMisafirAnneSunday(): Waypoint[] {
  const t: Waypoint[] = [
    { h: 0.0, pos: NAV_NODES.busDoor, state: 'hidden' },
    { h: 14.92, pos: NAV_NODES.busDoor, state: 'hidden' },
  ];
  appendWalkRoute(t, 14.93, 'busDoor', 'porchMisafirAnne', {
    finalPos: NAV_NODES.porchMisafirAnne,
    finalState: 'idle',
    finalFacing: -Math.PI * 0.75,
  });
  t.push({ h: 15.3, pos: NAV_NODES.porchMisafirAnne, state: 'idle', facing: -Math.PI * 0.75 });
  appendWalkRoute(t, 15.312, 'porchMisafirAnne', 'busDoor', {
    finalPos: NAV_NODES.busDoor,
    finalState: 'walk',
    hideAtEnd: true,
  });
  t.push({ h: 24.0, pos: NAV_NODES.busDoor, state: 'hidden' });
  return t;
}

const BABA_WEEKDAY_MOVIE = buildBabaWeekday(false);
const BABA_WEEKDAY_OFFICE = buildBabaWeekday(true);
const ANNE_WEEKDAY_STD = buildAnneWeekday(false);
const ANNE_WEEKDAY_LAUNDRY = buildAnneWeekday(true);
const COCUK_WEEKDAY_STD = buildCocukWeekday(false);
const COCUK_WEEKDAY_SHOWER = buildCocukWeekday(true);

const BABA_SATURDAY = buildBabaSaturday();
const ANNE_SATURDAY = buildAnneSaturday();
const COCUK_SATURDAY = buildCocukSaturday();
const MISAFIR_SATURDAY = buildMisafirSaturday();
const MISAFIR_ANNE_SATURDAY = buildMisafirAnneSaturday();

const BABA_SUNDAY = buildBabaSunday();
const ANNE_SUNDAY = buildAnneSunday();
const COCUK_SUNDAY = buildCocukSunday();
const MISAFIR_SUNDAY = buildMisafirSunday();
const MISAFIR_ANNE_SUNDAY = buildMisafirAnneSunday();

export function computeDadCarFrame(hour: number, dayOfWeek = 0): VehicleFrame {
  const h = ((hour % 24) + 24) % 24;
  const isDark = h < 6.8 || h >= 18.5;

  if (dayOfWeek === 6) {
    return {
      pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
      rotationY: 0,
      visible: true,
      hazardsOn: false,
      headlightsOn: false,
      needsSlidingGate: false,
    };
  }

  // Saturday: engine on 13:10 -> calm exit 13:18-13:48 -> cruise 13:48-13:92 -> return 16:65-17:24
  if (dayOfWeek === 5) {
    if (h < 13.1) {
      return {
        pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
        rotationY: 0,
        visible: true,
        hazardsOn: false,
        headlightsOn: false,
        needsSlidingGate: false,
      };
    }
    if (h >= 13.1 && h < 13.18) {
      // Baba started engine; gate slides open BEFORE car rolls
      return {
        pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
        rotationY: 0,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
        needsSlidingGate: true,
      };
    }
    if (h >= 13.18 && h < 13.48) {
      const k = (h - 13.18) / 0.3;
      const moveZ = easeInOutSine(k);
      const z = lerp(CARPORT_PARK.z, STREET_COORDS.nearLaneZ, moveZ);
      const turnT = k > 0.72 ? easeInOutSine((k - 0.72) / 0.28) : 0;
      return {
        pos: [CARPORT_PARK.x, 0, z],
        rotationY: lerp(0, Math.PI / 2, turnT),
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
        needsSlidingGate: z < 17.5,
      };
    }
    if (h >= 13.48 && h < 13.92) {
      const k = easeInOutSine((h - 13.48) / 0.44);
      return {
        pos: [lerp(CARPORT_PARK.x, 72, k), 0, STREET_COORDS.nearLaneZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
        needsSlidingGate: false,
      };
    }
    if (h >= 13.92 && h < 16.65) {
      return {
        pos: [80, 0, STREET_COORDS.nearLaneZ],
        rotationY: Math.PI / 2,
        visible: false,
        hazardsOn: false,
        headlightsOn: false,
        needsSlidingGate: false,
      };
    }
    if (h >= 16.65 && h < 17.02) {
      const k = easeOutQuad((h - 16.65) / 0.37);
      return {
        pos: [lerp(-70, CARPORT_PARK.x, k), 0, STREET_COORDS.nearLaneZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
        needsSlidingGate: h >= 16.94,
      };
    }
    if (h >= 17.02 && h < 17.24) {
      const k = (h - 17.02) / 0.22;
      const moveZ = easeInOutSine(k);
      const z = lerp(STREET_COORDS.nearLaneZ, CARPORT_PARK.z, moveZ);
      const turnT = k < 0.28 ? easeInOutSine(k / 0.28) : 1;
      return {
        pos: [CARPORT_PARK.x, 0, z],
        rotationY: lerp(Math.PI / 2, Math.PI, turnT),
        visible: true,
        hazardsOn: false,
        headlightsOn: isDark || true,
        needsSlidingGate: z > 8.5,
      };
    }
    return {
      pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
      rotationY: Math.PI,
      visible: true,
      hazardsOn: false,
      headlightsOn: false,
      needsSlidingGate: false,
    };
  }

  // Weekdays: engine on 08:53 (8.89) -> calm exit 08:59-09:17 -> cruise 09:17-09:45 -> return 17:42-18:18
  if (h < 8.89) {
    return {
      pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
      rotationY: 0,
      visible: true,
      hazardsOn: false,
      headlightsOn: false,
      needsSlidingGate: false,
    };
  }

  if (h >= 8.89 && h < 8.98) {
    return {
      pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
      rotationY: 0,
      visible: true,
      hazardsOn: false,
      headlightsOn: true,
      needsSlidingGate: true,
    };
  }

  if (h >= 8.98 && h < 9.28) {
    const k = (h - 8.98) / 0.3;
    const moveZ = easeInOutSine(k);
    const z = lerp(CARPORT_PARK.z, STREET_COORDS.nearLaneZ, moveZ);
    const turnT = k > 0.72 ? easeInOutSine((k - 0.72) / 0.28) : 0;
    return {
      pos: [CARPORT_PARK.x, 0, z],
      rotationY: lerp(0, Math.PI / 2, turnT),
      visible: true,
      hazardsOn: false,
      headlightsOn: true,
      needsSlidingGate: z < 17.5,
    };
  }

  if (h >= 9.28 && h < 9.75) {
    const k = easeInOutSine((h - 9.28) / 0.47);
    return {
      pos: [lerp(CARPORT_PARK.x, 72, k), 0, STREET_COORDS.nearLaneZ],
      rotationY: Math.PI / 2,
      visible: true,
      hazardsOn: false,
      headlightsOn: true,
      needsSlidingGate: false,
    };
  }

  if (h >= 9.75 && h < 17.7) {
    return {
      pos: [80, 0, STREET_COORDS.nearLaneZ],
      rotationY: Math.PI / 2,
      visible: false,
      hazardsOn: false,
      headlightsOn: false,
      needsSlidingGate: false,
    };
  }

  if (h >= 17.7 && h < 18.08) {
    const k = easeOutQuad((h - 17.7) / 0.38);
    return {
      pos: [lerp(-70, CARPORT_PARK.x, k), 0, STREET_COORDS.nearLaneZ],
      rotationY: Math.PI / 2,
      visible: true,
      hazardsOn: false,
      headlightsOn: true,
      needsSlidingGate: h >= 18.0,
    };
  }

  if (h >= 18.08 && h < 18.3) {
    const k = (h - 18.08) / 0.22;
    const moveZ = easeInOutSine(k);
    const z = lerp(STREET_COORDS.nearLaneZ, CARPORT_PARK.z, moveZ);
    const turnT = k < 0.28 ? easeInOutSine(k / 0.28) : 1;
    return {
      pos: [CARPORT_PARK.x, 0, z],
      rotationY: lerp(Math.PI / 2, Math.PI, turnT),
      visible: true,
      hazardsOn: false,
      headlightsOn: isDark || true,
      needsSlidingGate: z > 8.5,
    };
  }

  return {
    pos: [CARPORT_PARK.x, 0, CARPORT_PARK.z],
    rotationY: Math.PI,
    visible: true,
    hazardsOn: false,
    headlightsOn: false,
    needsSlidingGate: false,
  };
}

export function computeGuestCarFrame(hour: number, dayOfWeek = 0): VehicleFrame {
  const h = ((hour % 24) + 24) % 24;
  const curbZ = STREET_COORDS.busStopZ + 0.9; // 17.8

  // Saturday evening Guest Drop-Off (18:51 -> 20:02)
  if (dayOfWeek === 5) {
    if (h >= 18.85 && h < 19.02) {
      const k = easeOutQuad((h - 18.85) / 0.17);
      return {
        pos: [lerp(-70, -0.2, k), 0, curbZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
      };
    }
    if (h >= 19.02 && h <= 19.86) {
      return {
        pos: [-0.2, 0, curbZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: true,
        headlightsOn: true,
      };
    }
    if (h > 19.86 && h <= 20.04) {
      const k = easeInQuad((h - 19.86) / 0.18);
      return {
        pos: [lerp(-0.2, 72, k), 0, curbZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
      };
    }
  }

  // Sunday afternoon Guest Pick-Up (14:45 -> 15:53)
  if (dayOfWeek === 6) {
    if (h >= 14.75 && h < 14.92) {
      const k = easeOutQuad((h - 14.75) / 0.17);
      return {
        pos: [lerp(-70, -0.2, k), 0, curbZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
      };
    }
    if (h >= 14.92 && h <= 15.7) {
      return {
        pos: [-0.2, 0, curbZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: true,
        headlightsOn: true,
      };
    }
    if (h > 15.7 && h <= 15.88) {
      const k = easeInQuad((h - 15.7) / 0.18);
      return {
        pos: [lerp(-0.2, 72, k), 0, curbZ],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
      };
    }
  }

  return {
    pos: [-80, 0, curbZ],
    rotationY: Math.PI / 2,
    visible: false,
    hazardsOn: false,
    headlightsOn: false,
  };
}

export function computeSchoolBusFrame(hour: number, dayOfWeek = 0): VehicleFrame {
  if (dayOfWeek >= 5) {
    return {
      pos: [-80, 0, STREET_COORDS.busStopZ + 1.4],
      rotationY: Math.PI / 2,
      visible: false,
      hazardsOn: false,
      headlightsOn: false,
    };
  }

  const h = ((hour % 24) + 24) % 24;

  if (h >= 8.0 && h <= 8.58) {
    const arriveEnd = 8.12;
    const departStart = 8.44;
    if (h < arriveEnd) {
      const t = (h - 8.0) / (arriveEnd - 8.0);
      return {
        pos: [lerp(-65, STREET_COORDS.busStopX, t), 0, STREET_COORDS.busStopZ + 1.4],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
      };
    }
    if (h <= departStart) {
      return {
        pos: [STREET_COORDS.busStopX, 0, STREET_COORDS.busStopZ + 1.4],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: true,
        headlightsOn: true,
      };
    }
    const t = (h - departStart) / (8.58 - departStart);
    return {
      pos: [lerp(STREET_COORDS.busStopX, 68, t), 0, STREET_COORDS.busStopZ + 1.4],
      rotationY: Math.PI / 2,
      visible: true,
      hazardsOn: false,
      headlightsOn: true,
    };
  }

  if (h >= 16.5 && h <= 17.08) {
    const arriveEnd = 16.62;
    const departStart = 16.72;
    if (h < arriveEnd) {
      const t = (h - 16.5) / (arriveEnd - 16.5);
      return {
        pos: [lerp(-65, STREET_COORDS.busStopX, t), 0, STREET_COORDS.busStopZ + 1.4],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: false,
        headlightsOn: true,
      };
    }
    if (h <= departStart) {
      return {
        pos: [STREET_COORDS.busStopX, 0, STREET_COORDS.busStopZ + 1.4],
        rotationY: Math.PI / 2,
        visible: true,
        hazardsOn: true,
        headlightsOn: true,
      };
    }
    const t = (h - departStart) / (17.08 - departStart);
    return {
      pos: [lerp(STREET_COORDS.busStopX, 68, t), 0, STREET_COORDS.busStopZ + 1.4],
      rotationY: Math.PI / 2,
      visible: true,
      hazardsOn: false,
      headlightsOn: true,
    };
  }

  return {
    pos: [-80, 0, STREET_COORDS.busStopZ + 1.4],
    rotationY: Math.PI / 2,
    visible: false,
    hazardsOn: false,
    headlightsOn: false,
  };
}

function getLaundryPhase(hour: number, dayOfWeek: number): 'none' | 'washer' | 'dryer' {
  const h = ((hour % 24) + 24) % 24;
  if (dayOfWeek === 2) {
    if (h >= 14.22 && h < 15.15) return 'washer';
    if (h >= 15.15 && h < 16.05) return 'dryer';
  }
  if (dayOfWeek === 6) {
    if (h >= 10.46 && h < 11.45) return 'washer';
    if (h >= 11.45 && h < 12.45) return 'dryer';
  }
  return 'none';
}

export function getRoutinePhaseLabel(hour: number, dayOfWeek = 0): string {
  const h = ((hour % 24) + 24) % 24;
  const day = DAY_NAMES[dayOfWeek] ?? 'Pazartesi';

  if (dayOfWeek === 5) {
    if (h < 9.12) return `${day} • Hafta Sonu Geç Uyku`;
    if (h < 11.2) return `${day} • Uzun Aile Kahvaltısı`;
    if (h < 13.1) return `${day} • Salonda Gezi Hazırlığı`;
    if (h < 17.25) return `${day} • Ailece Dışarıda Gezi`;
    if (h < 18.68) return `${day} • Aile Akşam Yemeği`;
    if (h < 19.85) return `${day} • Misafir Ailesi Arabayla Geldi (Kapıda Karşılama)`;
    if (h < 20.6) return `${day} • Çocuklar Oyun Odasında Vakit Geçiriyor`;
    if (h < 22.4) return `${day} • Akşam Salonda Aile & Misafir Sohbeti`;
    return `${day} • Gece Uyku (Misafir Odada)`;
  }

  if (dayOfWeek === 6) {
    if (h < 8.72) return `${day} • Dinlenme Günü Uykusu (Misafir Odada)`;
    if (h < 10.35) return `${day} • Misafirli Pazar Kahvaltısı`;
    if (h < 12.45) return `${day} • Çamaşır/Kurutma & Havuz Keyfi`;
    if (h < 14.75) return `${day} • Havuzda Yüzme Keyfi`;
    if (h < 15.65) return `${day} • Misafir Ailesi Geldi (Kapıda Vedalaşma)`;
    if (h < 17.95) return `${day} • Öğleden Sonra Havuz & Duş Rutini`;
    if (h < 19.0) return `${day} • Erken Akşam Yemeği`;
    if (h < 21.75) return `${day} • Sakin Akşam Dinlenmesi`;
    return `${day} • Erken Uyku & Güvenlik`;
  }

  if (h < 7.0) return `${day} • Uyku & Güvenlik Modu`;
  if (h < 8.0) return `${day} • Sabah Uyanış & Kahvaltı`;
  if (h < 8.55) return `${day} • Çocuk Okul Servisine Biniyor`;
  if (h < 9.75) return `${day} • Baba İşe Gidiyor`;
  if (dayOfWeek === 2 && h >= 14.15 && h < 16.05) {
    return `${day} • Teknik Oda: Çamaşır & Kurutma Rutini`;
  }
  if (h < 16.5) return `${day} • Anne Gündüz Rutini & Otomasyon`;
  if (h < 17.05) return `${day} • Çocuk Okuldan Dönüyor`;
  if (h < 17.9) return `${day} • Akşam Üstü Hazırlığı`;
  if (h < 18.55) return `${day} • Baba Eve Dönüyor`;
  if (h < 19.02) return `${day} • Akşam Yemeği`;
  if (h >= 19.02 && h < 19.4) return `${day} • Akşam Banyo & Duş Rutini`;
  if (h < 22.5) {
    if (dayOfWeek === 2 || dayOfWeek === 4) {
      return `${day} • Baba Ofiste Çalışıyor, Aile Salonda`;
    }
    return `${day} • Salonda Ailece Film / TV Akşamı`;
  }
  return `${day} • Gece Hazırlığı & Uyku`;
}

export function getRoutineSnapshot(hour: number, dayOfWeek = 0): RoutineSnapshot {
  const h = ((hour % 24) + 24) % 24;

  let babaTrack = BABA_WEEKDAY_MOVIE;
  let anneTrack = ANNE_WEEKDAY_STD;
  let cocukTrack = COCUK_WEEKDAY_STD;
  let misafirTrack = HIDDEN_TRACK;
  let misafirAnneTrack = HIDDEN_TRACK;
  let tablePlatesVisible = (h >= 7.68 && h <= 8.35) || (h >= 18.73 && h <= 19.04);

  if (dayOfWeek === 5) {
    babaTrack = BABA_SATURDAY;
    anneTrack = ANNE_SATURDAY;
    cocukTrack = COCUK_SATURDAY;
    misafirTrack = MISAFIR_SATURDAY;
    misafirAnneTrack = MISAFIR_ANNE_SATURDAY;
    tablePlatesVisible = (h >= 9.82 && h <= 11.2) || (h >= 17.98 && h <= 18.68);
  } else if (dayOfWeek === 6) {
    babaTrack = BABA_SUNDAY;
    anneTrack = ANNE_SUNDAY;
    cocukTrack = COCUK_SUNDAY;
    misafirTrack = MISAFIR_SUNDAY;
    misafirAnneTrack = MISAFIR_ANNE_SUNDAY;
    tablePlatesVisible = (h >= 9.42 && h <= 10.35) || (h >= 18.34 && h <= 18.96);
  } else if (dayOfWeek === 2 || dayOfWeek === 4) {
    babaTrack = BABA_WEEKDAY_OFFICE;
    cocukTrack = COCUK_WEEKDAY_SHOWER;
    if (dayOfWeek === 2) {
      anneTrack = ANNE_WEEKDAY_LAUNDRY;
    }
  }

  const baba = sampleTrack(babaTrack, h, false, dayOfWeek);
  const anne = sampleTrack(anneTrack, h, false, dayOfWeek);
  const cocuk = sampleTrack(cocukTrack, h, true, dayOfWeek);
  const misafir = sampleTrack(misafirTrack, h, false, dayOfWeek);
  const misafirAnne = sampleTrack(misafirAnneTrack, h, false, dayOfWeek);

  const cookingActive = anne.isCooking;
  const guestTablePlateVisible = dayOfWeek === 6 && h >= 9.42 && h <= 10.35;
  const showerActive =
    baba.isShowering || anne.isShowering || cocuk.isShowering || misafir.isShowering;
  const laundryPhase = getLaundryPhase(h, dayOfWeek);
  const guestRoomOccupied =
    (dayOfWeek === 5 && h >= 22.35) || (dayOfWeek === 6 && h < 9.06);

  return {
    phaseLabel: getRoutinePhaseLabel(h, dayOfWeek),
    tablePlatesVisible,
    guestTablePlateVisible,
    cookingActive,
    showerActive,
    laundryPhase,
    guestRoomOccupied,
    baba,
    anne,
    cocuk,
    misafir,
    misafirAnne,
    dadCar: computeDadCarFrame(h, dayOfWeek),
    guestCar: computeGuestCarFrame(h, dayOfWeek),
    schoolBus: computeSchoolBusFrame(h, dayOfWeek),
  };
}

export type RoutineMilestoneKey =
  | 'wd_sleep'
  | 'wd_morning'
  | 'wd_bus_am'
  | 'wd_dad_go'
  | 'wd_day'
  | 'wd_bus_pm'
  | 'wd_dad_home'
  | 'wd_evening_movie'
  | 'wd_evening_office'
  | 'wd_night'
  | 'sat_sleep'
  | 'sat_morning'
  | 'sat_outing'
  | 'sat_evening'
  | 'sat_night'
  | 'sun_sleep'
  | 'sun_day'
  | 'sun_evening'
  | 'sun_night';

export function getMilestoneForHour(hour: number, dayOfWeek = 0): RoutineMilestoneKey {
  const h = ((hour % 24) + 24) % 24;

  if (dayOfWeek === 5) {
    if (h < 9.15) return 'sat_sleep';
    if (h < 13.06) return 'sat_morning';
    if (h < 17.24) return 'sat_outing';
    if (h < 23.0) return 'sat_evening';
    return 'sat_night';
  }

  if (dayOfWeek === 6) {
    if (h < 8.75) return 'sun_sleep';
    if (h < 18.0) return 'sun_day';
    if (h < 21.6) return 'sun_evening';
    return 'sun_night';
  }

  if (h < 7.0) return 'wd_sleep';
  if (h < 8.13) return 'wd_morning';
  if (h < 8.53) return 'wd_bus_am';
  if (h < 9.75) return 'wd_dad_go';
  if (h < 16.6) return 'wd_day';
  if (h < 17.0) return 'wd_bus_pm';
  if (h < 18.55) return 'wd_dad_home';
  if (h < 22.5) {
    return dayOfWeek === 2 || dayOfWeek === 4 ? 'wd_evening_office' : 'wd_evening_movie';
  }
  return 'wd_night';
}
