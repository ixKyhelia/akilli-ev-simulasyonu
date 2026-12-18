import { create } from 'zustand';
import {
  ActiveCameraSelection,
  computeOutdoorTemp,
  computeSolarWatts,
  DEVICE_WATTS,
  FRONT_DOOR_COORDS,
  GAS_PRICE_TL_PER_M3,
  GATE_COORDS,
  getActiveTariff,
  MONTHLY_CONSUMPTION_PROFILE,
  ROOM_CONFIGS,
  ROOM_ORDER,
  RoomId,
  SEASON_DEFAULT_MONTH_INDEX,
  WEEKLY_CONSUMPTION_PROFILE,
} from '../config/villaConfig';
import {
  BASE_TIME_SPEED,
  getMilestoneForHour,
  getRoutineSnapshot,
  RoutineMilestoneKey,
} from '../config/routineSchedule';
import { LIVE_ACTORS, type ActorName } from '../config/liveActors';
import {
  pushInitialStateIfEmpty,
  type RemoteControlPatch,
  setApplyingRemote,
  subscribeToVillaSync,
  syncContinuousThrottled,
  syncDiscreteChange,
  syncVillaPatch,
} from '../services/firebaseSync';
import type {
  DoorsState,
  EnergyHistoryState,
  HvacState,
  RoomsState,
  Season,
  VillaState,
} from '../types/villa';

export type ViewMode = 'exterior' | 'upper' | 'ground';
export type SidebarTab = 'rooms' | 'garden' | 'cameras' | 'energy';

const PED_GATE_CENTER = { x: -0.2, z: GATE_COORDS.frontZ };
const SLIDING_GATE_CENTER = { x: -10.0, z: GATE_COORDS.frontZ };

let gateMotorCountdown = 0;
let prevNearPedGate = false;
let prevNearSlidingGate = false;
let frontDoorAutoOpen = false;
let frontDoorClearTimer = 1.5;
let prevShowerActive = false;
let prevCookingActive = false;
let prevLaundryPhase: 'none' | 'washer' | 'dryer' = 'none';
let prevGuestRoomOccupied = false;
let prevGuestAwakeLight = false;

const INDOOR_ROOM_IDS: RoomId[] = ROOM_ORDER.filter((id) => id !== 'terrace');

export function getAverageIndoorTemp(roomTemps: Record<RoomId, number>): number {
  const sum = INDOOR_ROOM_IDS.reduce((acc, id) => acc + (roomTemps[id] ?? 22), 0);
  return Number((sum / INDOOR_ROOM_IDS.length).toFixed(1));
}

function clampModulation(diff: number): number {
  if (diff <= -0.3) return 0.2;
  if (diff >= 1.5) return 1.0;
  return Number((0.2 + ((diff + 0.3) / 1.8) * 0.8).toFixed(2));
}

function computeHvacModulations(
  rooms: RoomsState,
  hvac: Omit<HvacState, 'boilerModulation' | 'acSalonModulation' | 'acMasterModulation' | 'gasFlowM3h'>,
  showerActive = false
): Pick<HvacState, 'boilerModulation' | 'acSalonModulation' | 'acMasterModulation' | 'gasFlowM3h'> {
  const avgIndoor = getAverageIndoorTemp(hvac.roomTemps);
  const boilerModulation = rooms.utility.boiler
    ? showerActive
      ? 1.0
      : clampModulation(hvac.heatingTargetTemp - avgIndoor)
    : 0;
  const acSalonModulation = rooms.salon.climate
    ? clampModulation(Math.abs(hvac.roomTemps.salon - rooms.salon.temp))
    : 0;
  const acMasterModulation = rooms.master.climate
    ? clampModulation(Math.abs(hvac.roomTemps.master - rooms.master.temp))
    : 0;
  const gasFlowM3h = rooms.utility.boiler ? Number((1.45 * boilerModulation).toFixed(2)) : 0;

  return {
    boilerModulation,
    acSalonModulation,
    acMasterModulation,
    gasFlowM3h,
  };
}

function applyActivityRoomSignals(
  rooms: RoomsState,
  hvac: HvacState,
  hour: number,
  dayOfWeek: number,
  forceSync = false
): { rooms: RoomsState; showerActive: boolean; updated: boolean } {
  const snap = getRoutineSnapshot(hour, dayOfWeek);
  let nextRooms = rooms;
  let updated = false;

  const ensureCopy = () => {
    if (nextRooms === rooms) {
      nextRooms = {
        ...rooms,
        kitchen: { ...rooms.kitchen },
        groundBath: { ...rooms.groundBath },
        utility: { ...rooms.utility },
        guest: { ...rooms.guest },
      };
    }
  };

  if (forceSync || snap.cookingActive !== prevCookingActive) {
    ensureCopy();
    nextRooms.kitchen.oven = snap.cookingActive;
    nextRooms.kitchen.hood = snap.cookingActive;
    prevCookingActive = snap.cookingActive;
    updated = true;
  }

  if (forceSync || snap.showerActive !== prevShowerActive) {
    if (snap.showerActive) {
      ensureCopy();
      nextRooms.groundBath.light = true;
      nextRooms.utility.boiler = true;
      updated = true;
    } else if (prevShowerActive || forceSync) {
      ensureCopy();
      nextRooms.groundBath.light = false;
      if (hvac.outdoorTemp >= 16) {
        nextRooms.utility.boiler = false;
      }
      updated = true;
    }
    prevShowerActive = snap.showerActive;
  }

  if (forceSync || snap.laundryPhase !== prevLaundryPhase) {
    if (snap.laundryPhase === 'washer') {
      ensureCopy();
      nextRooms.utility.washer = true;
      nextRooms.utility.dryer = false;
      updated = true;
    } else if (snap.laundryPhase === 'dryer') {
      ensureCopy();
      nextRooms.utility.washer = false;
      nextRooms.utility.dryer = true;
      updated = true;
    } else if (prevLaundryPhase !== 'none' || (forceSync && hour < 22.3)) {
      ensureCopy();
      nextRooms.utility.washer = false;
      nextRooms.utility.dryer = false;
      updated = true;
    }
    prevLaundryPhase = snap.laundryPhase;
  }

  const guestAwakeLight =
    (dayOfWeek === 5 && hour >= 22.5 && hour < 22.9) ||
    (dayOfWeek === 6 && hour >= 8.75 && hour < 9.06);
  if (forceSync || guestAwakeLight !== prevGuestAwakeLight) {
    ensureCopy();
    nextRooms.guest.light = guestAwakeLight;
    prevGuestAwakeLight = guestAwakeLight;
    updated = true;
  }

  if (forceSync || snap.guestRoomOccupied !== prevGuestRoomOccupied) {
    ensureCopy();
    nextRooms.guest.heating = snap.guestRoomOccupied && hvac.outdoorTemp < 15;
    prevGuestRoomOccupied = snap.guestRoomOccupied;
    updated = true;
  }

  return { rooms: nextRooms, showerActive: snap.showerActive, updated };
}

function computeStats(
  state: Omit<VillaState, 'stats'>,
  gateMotorActive = false
): VillaState['stats'] {
  let activeDevicesCount = 1; // Continuous standby system (modem, CCTV, hub)
  let totalWatts: number = DEVICE_WATTS.standby;

  const add = (on: boolean, watts: number) => {
    if (on && watts > 0) {
      activeDevicesCount += 1;
      totalWatts += watts;
    }
  };

  if (gateMotorActive) {
    activeDevicesCount += 1;
    totalWatts += DEVICE_WATTS.gateMotor;
  }

  const { rooms, pool, garden, hvac } = state;
  add(rooms.salon.light, DEVICE_WATTS.salon.light);
  add(rooms.salon.tv, DEVICE_WATTS.salon.tv);
  add(
    rooms.salon.climate,
    Math.round(DEVICE_WATTS.salon.climate * hvac.acSalonModulation)
  );
  add(rooms.salon.fireplace, DEVICE_WATTS.salon.fireplace);

  add(rooms.kitchen.light, DEVICE_WATTS.kitchen.light);
  add(rooms.kitchen.fridge, DEVICE_WATTS.kitchen.fridge);
  add(rooms.kitchen.oven, DEVICE_WATTS.kitchen.oven);
  add(rooms.kitchen.dishwasher, DEVICE_WATTS.kitchen.dishwasher);
  add(rooms.kitchen.hood, DEVICE_WATTS.kitchen.hood);

  add(rooms.guest.light, DEVICE_WATTS.guest.light);
  add(rooms.guest.heating, DEVICE_WATTS.guest.heating);

  add(rooms.utility.washer, DEVICE_WATTS.utility.washer);
  add(rooms.utility.dryer, DEVICE_WATTS.utility.dryer);
  add(
    rooms.utility.boiler,
    Math.round(DEVICE_WATTS.utility.boiler * hvac.boilerModulation)
  );

  add(rooms.groundBath.light, DEVICE_WATTS.groundBath.light);
  add(rooms.hall.light, DEVICE_WATTS.hall.light);

  add(rooms.master.light, DEVICE_WATTS.master.light);
  add(rooms.master.bedsideLamp, DEVICE_WATTS.master.bedsideLamp);
  add(rooms.master.bathLight, DEVICE_WATTS.master.bathLight);
  add(
    rooms.master.climate,
    Math.round(DEVICE_WATTS.master.climate * hvac.acMasterModulation)
  );

  add(rooms.kids.light, DEVICE_WATTS.kids.light);
  add(rooms.kids.heating, DEVICE_WATTS.kids.heating);

  add(rooms.office.light, DEVICE_WATTS.office.light);
  add(rooms.office.pc, DEVICE_WATTS.office.pc);

  add(rooms.terrace.light, DEVICE_WATTS.terrace.light);

  add(pool.light, DEVICE_WATTS.pool.light);
  add(pool.circulation, DEVICE_WATTS.pool.circulation);

  add(garden.lights, DEVICE_WATTS.garden.lights);
  add(garden.sprinklers, DEVICE_WATTS.garden.sprinklers);

  const currentWatts = Math.round(totalWatts);
  const currentKw = Number((currentWatts / 1000).toFixed(2));
  const solarWatts = computeSolarWatts(state.time.season, state.time.hour);
  const netWatts = currentWatts - solarWatts;
  const netKw = Number((netWatts / 1000).toFixed(2));
  const tariff = getActiveTariff(state.time.hour);
  const hourlyCostTl = Number((currentKw * tariff.rateTlPerKwh).toFixed(2));
  const netHourlyCostTl = Number((netKw * tariff.rateTlPerKwh).toFixed(2));
  const gasFlowM3h = hvac.gasFlowM3h;
  const gasHourlyCostTl = Number((gasFlowM3h * GAS_PRICE_TL_PER_M3).toFixed(2));
  const dailyKwh = Number((Math.max(0, netKw) * 24).toFixed(1));
  const monthlyCostTl = Math.max(
    0,
    Math.round((Math.max(0, netHourlyCostTl) + gasHourlyCostTl) * 24 * 30)
  );
  const yearlyCostTl = monthlyCostTl * 12;

  return {
    activeDevicesCount,
    currentWatts,
    currentKw,
    solarWatts,
    netWatts,
    netKw,
    hourlyCostTl,
    netHourlyCostTl,
    gasFlowM3h,
    gasHourlyCostTl,
    dailyKwh,
    monthlyCostTl,
    yearlyCostTl,
  };
}

function createInitialRooms(): RoomsState {
  return {
    salon: { light: false, tv: false, climate: false, temp: 23, fireplace: false, curtains: true },
    kitchen: { light: false, fridge: true, oven: false, dishwasher: false, hood: false },
    guest: { light: false, heating: false },
    utility: { washer: false, dryer: false, boiler: true },
    groundBath: { light: false },
    hall: { light: false },
    master: { light: false, bedsideLamp: false, bathLight: false, climate: false, temp: 22 },
    kids: { light: false, heating: false },
    office: { light: true, pc: true },
    terrace: { light: false },
  };
}

function createInitialHvac(season: Season, hour: number, rooms: RoomsState): HvacState {
  const outdoorTemp = computeOutdoorTemp(season, hour);
  const roomTemps: Record<RoomId, number> = {
    salon: 22.4,
    kitchen: 22.1,
    guest: 21.5,
    utility: 21.8,
    groundBath: 22.0,
    hall: 21.6,
    master: 22.2,
    kids: 22.0,
    office: 22.5,
    terrace: outdoorTemp,
  };
  const partial = {
    outdoorTemp,
    heatingTargetTemp: 22,
    roomTemps,
  };
  return {
    ...partial,
    ...computeHvacModulations(rooms, partial),
  };
}

function createInitialDoors(): DoorsState {
  return {
    frontDoor: false,
    frontDoorManual: null,
    closeAllSeq: 0,
  };
}

function createInitialVillaState(): VillaState {
  const initialRooms = createInitialRooms();
  const initialHour = 10.5;
  const initialSeason: Season = 'spring';
  const base: Omit<VillaState, 'stats'> = {
    gates: {
      slidingGate: false,
      pedestrianGate: false,
    },
    doors: createInitialDoors(),
    pool: {
      light: false,
      circulation: true,
      waterLevel: 85,
      action: 'idle',
    },
    garden: {
      lights: false,
      sprinklers: false,
      moisture: 48,
    },
    rooms: initialRooms,
    hvac: createInitialHvac(initialSeason, initialHour, initialRooms),
    time: {
      hour: initialHour,
      dayOfWeek: 0, // Pazartesi
      season: initialSeason,
      autoMode: true,
    },
  };
  return {
    ...base,
    stats: computeStats(base, false),
  };
}

function applyMilestonePreset(
  prev: VillaState,
  milestone: RoutineMilestoneKey
): VillaState {
  const rooms: RoomsState = {
    salon: { ...prev.rooms.salon },
    kitchen: { ...prev.rooms.kitchen },
    guest: { ...prev.rooms.guest },
    utility: { ...prev.rooms.utility },
    groundBath: { ...prev.rooms.groundBath },
    hall: { ...prev.rooms.hall },
    master: { ...prev.rooms.master },
    kids: { ...prev.rooms.kids },
    office: { ...prev.rooms.office },
    terrace: { ...prev.rooms.terrace },
  };
  const gates = { ...prev.gates };
  const doors = { ...prev.doors };
  const pool = { ...prev.pool };
  const garden = { ...prev.garden };
  const hvac = { ...prev.hvac, roomTemps: { ...prev.hvac.roomTemps } };

  const turnOffAllRooms = () => {
    rooms.salon.light = false;
    rooms.salon.tv = false;
    rooms.salon.fireplace = false;
    rooms.salon.climate = false;
    rooms.kitchen.light = false;
    rooms.kitchen.oven = false;
    rooms.kitchen.hood = false;
    rooms.kitchen.dishwasher = false;
    rooms.hall.light = false;
    rooms.guest.light = false;
    rooms.groundBath.light = false;
    rooms.utility.washer = false;
    rooms.utility.dryer = false;
    rooms.master.light = false;
    rooms.master.bedsideLamp = false;
    rooms.master.bathLight = false;
    rooms.master.climate = false;
    rooms.kids.light = false;
    rooms.office.light = false;
    rooms.office.pc = false;
    rooms.terrace.light = false;
  };

  switch (milestone) {
    case 'wd_sleep':
    case 'sat_sleep':
    case 'sun_sleep':
      garden.lights = true;
      pool.light = false;
      pool.circulation = false;
      if (doors.frontDoorManual === null) {
        doors.frontDoor = false;
        frontDoorAutoOpen = false;
        frontDoorClearTimer = 1.0;
      }
      turnOffAllRooms();
      rooms.salon.curtains = false;
      break;

    case 'wd_morning':
    case 'sat_morning':
      garden.lights = false;
      pool.light = false;
      rooms.salon.curtains = true;
      rooms.salon.light = false;
      rooms.kitchen.light = true;
      rooms.hall.light = true;
      rooms.master.light = true;
      rooms.master.bedsideLamp = false;
      rooms.kids.light = milestone === 'wd_morning';
      rooms.office.light = false;
      rooms.office.pc = false;
      break;

    case 'wd_bus_am':
      garden.lights = false;
      rooms.kitchen.light = true;
      rooms.hall.light = true;
      rooms.kids.light = false;
      rooms.master.light = false;
      break;

    case 'wd_dad_go':
      rooms.hall.light = true;
      rooms.kitchen.light = false;
      break;

    case 'wd_day':
      garden.lights = false;
      pool.light = false;
      rooms.salon.curtains = true;
      rooms.salon.light = false;
      rooms.salon.tv = false;
      rooms.salon.fireplace = false;
      rooms.kitchen.light = false;
      rooms.hall.light = false;
      rooms.master.light = false;
      rooms.kids.light = false;
      rooms.office.light = true;
      rooms.office.pc = true;
      break;

    case 'wd_bus_pm':
      rooms.hall.light = true;
      rooms.kids.light = true;
      rooms.kitchen.light = true;
      break;

    case 'wd_dad_home':
      garden.lights = prev.time.hour >= 18.4;
      pool.light = prev.time.hour >= 18.4;
      rooms.kitchen.light = true;
      rooms.kitchen.oven = false;
      rooms.kitchen.hood = false;
      rooms.hall.light = true;
      rooms.office.light = false;
      rooms.office.pc = false;
      break;

    case 'wd_evening_movie':
      garden.lights = true;
      pool.light = true;
      rooms.kitchen.oven = false;
      rooms.kitchen.hood = false;
      rooms.kitchen.light = false;
      rooms.salon.light = true;
      rooms.salon.tv = true;
      rooms.salon.fireplace = prev.time.season === 'winter';
      rooms.salon.curtains = false;
      rooms.hall.light = true;
      rooms.terrace.light = true;
      rooms.kids.light = false;
      rooms.office.light = false;
      rooms.office.pc = false;
      break;

    case 'wd_evening_office':
      garden.lights = true;
      pool.light = true;
      rooms.kitchen.oven = false;
      rooms.kitchen.hood = false;
      rooms.kitchen.light = false;
      rooms.salon.light = true;
      rooms.salon.tv = true;
      rooms.salon.fireplace = prev.time.season === 'winter';
      rooms.salon.curtains = false;
      rooms.hall.light = true;
      rooms.office.light = true;
      rooms.office.pc = true;
      break;

    case 'wd_night':
    case 'sat_night':
    case 'sun_night':
      garden.lights = true;
      pool.light = false;
      rooms.salon.light = false;
      rooms.salon.tv = false;
      rooms.salon.fireplace = false;
      rooms.salon.curtains = false;
      rooms.hall.light = false;
      rooms.terrace.light = false;
      rooms.office.light = false;
      rooms.office.pc = false;
      rooms.kitchen.dishwasher = true;
      rooms.utility.washer = true;
      rooms.master.bedsideLamp = true;
      rooms.master.light = false;
      rooms.kids.light = milestone === 'wd_night';
      break;

    case 'sat_outing':
      garden.lights = false;
      pool.light = false;
      turnOffAllRooms();
      rooms.salon.curtains = false;
      break;

    case 'sat_evening':
      garden.lights = true;
      pool.light = false;
      pool.circulation = false;
      rooms.salon.light = true;
      rooms.salon.fireplace = prev.time.season === 'winter';
      rooms.terrace.light = true;
      rooms.hall.light = true;
      rooms.kitchen.light = true;
      rooms.kids.light = true;
      break;

    case 'sun_day':
      garden.lights = false;
      pool.light = false;
      pool.circulation = true;
      rooms.salon.curtains = true;
      rooms.office.light = true;
      rooms.office.pc = true;
      rooms.kitchen.light = false;
      rooms.salon.light = false;
      break;

    case 'sun_evening':
      garden.lights = true;
      pool.light = true;
      rooms.salon.light = true;
      rooms.salon.tv = true;
      rooms.salon.fireplace = prev.time.season === 'winter';
      rooms.salon.curtains = false;
      rooms.office.light = false;
      rooms.office.pc = false;
      break;
  }

  const nextHvac: HvacState = {
    ...hvac,
    ...computeHvacModulations(rooms, hvac),
  };

  const nextBase = {
    gates,
    doors,
    pool,
    garden,
    rooms,
    hvac: nextHvac,
    time: prev.time,
  };
  return {
    ...nextBase,
    stats: computeStats(nextBase, gateMotorCountdown > 0),
  };
}

function evaluateRouteFrontDoor(hour: number, dayOfWeek: number, openDist = 1.6): boolean {
  const snap = getRoutineSnapshot(hour, dayOfWeek);
  const actors: Array<[ActorName, typeof snap.baba]> = [
    ['baba', snap.baba],
    ['anne', snap.anne],
    ['cocuk', snap.cocuk],
    ['misafir', snap.misafir],
    ['misafirAnne', snap.misafirAnne],
  ];
  return actors.some(([name, a]) => {
    const live = LIVE_ACTORS[name];
    const vis = live ? live.visible : a.visible;
    const walking = live ? live.isWalking : a.isWalking;
    const pos = live ? live.pos : a.pos;
    return (
      vis &&
      walking &&
      a.activeRouteDoors.includes('frontDoor') &&
      Math.abs(pos[1] - FRONT_DOOR_COORDS.y) < 1.2 &&
      Math.hypot(pos[0] - FRONT_DOOR_COORDS.x, pos[2] - FRONT_DOOR_COORDS.z) < openDist
    );
  });
}

function evaluateProximityGates(
  hour: number,
  dayOfWeek: number,
  pedDist = 2.5
): {
  nearPedGate: boolean;
  nearSlidingGate: boolean;
} {
  const snap = getRoutineSnapshot(hour, dayOfWeek);
  const actors: Array<[ActorName, typeof snap.baba]> = [
    ['baba', snap.baba],
    ['anne', snap.anne],
    ['cocuk', snap.cocuk],
    ['misafir', snap.misafir],
    ['misafirAnne', snap.misafirAnne],
  ];
  const nearPedGate = actors.some(([name, a]) => {
    const live = LIVE_ACTORS[name];
    const vis = live ? live.visible : a.visible;
    const walking = live ? live.isWalking : a.isWalking;
    const pos = live ? live.pos : a.pos;
    return (
      vis &&
      walking &&
      Math.hypot(pos[0] - PED_GATE_CENTER.x, pos[2] - PED_GATE_CENTER.z) < pedDist
    );
  });
  const nearSlidingGate =
    Boolean(snap.dadCar.needsSlidingGate) ||
    (snap.dadCar.visible &&
      Math.hypot(
        snap.dadCar.pos[0] - SLIDING_GATE_CENTER.x,
        snap.dadCar.pos[2] - SLIDING_GATE_CENTER.z
      ) < 4.5);

  return { nearPedGate, nearSlidingGate };
}

function stepThermodynamics(
  rooms: RoomsState,
  hvac: HvacState,
  season: Season,
  hour: number,
  frontDoorOpen: boolean,
  dt: number,
  showerActive = false
): HvacState {
  const outdoorTemp = computeOutdoorTemp(season, hour);
  const nextTemps: Record<RoomId, number> = { ...hvac.roomTemps };
  nextTemps.terrace = outdoorTemp;

  const avgIndoor = getAverageIndoorTemp(nextTemps);

  for (const id of INDOOR_ROOM_IDS) {
    let temp = nextTemps[id] ?? 22;
    const isFrontZone = id === 'hall' || id === 'salon' || id === 'kitchen';
    const lossMult = frontDoorOpen ? (isFrontZone ? 2.8 : 1.5) : 1.0;

    // Natural thermal drift toward outdoor temperature
    temp += (outdoorTemp - temp) * 0.012 * lossMult * dt;

    // Boiler central hydronic heating
    if (rooms.utility.boiler && temp < hvac.heatingTargetTemp + 0.6) {
      temp += 0.16 * hvac.boilerModulation * dt;
    }
    // Electric radiators boost in Guest & Kids
    if (id === 'guest' && rooms.guest.heating && temp < 25) {
      temp += 0.22 * dt;
    }
    if (id === 'kids' && rooms.kids.heating && temp < 25) {
      temp += 0.22 * dt;
    }
    // Salon fireplace gentle radiant heat
    if (id === 'salon' && rooms.salon.fireplace && temp < 26.5) {
      temp += 0.18 * dt;
    }
    // Salon & Master AC units
    if (id === 'salon' && rooms.salon.climate) {
      const diff = rooms.salon.temp - temp;
      temp += Math.sign(diff) * Math.min(Math.abs(diff), 0.35 * hvac.acSalonModulation * dt);
    }
    if (id === 'master' && rooms.master.climate) {
      const diff = rooms.master.temp - temp;
      temp += Math.sign(diff) * Math.min(Math.abs(diff), 0.35 * hvac.acMasterModulation * dt);
    }

    nextTemps[id] = Number(Math.min(38, Math.max(-5, temp)).toFixed(2));
  }

  // Keep slight realistic drift check unused variable tidy
  void avgIndoor;

  const partial = {
    outdoorTemp,
    heatingTargetTemp: hvac.heatingTargetTemp,
    roomTemps: nextTemps,
  };
  return {
    ...partial,
    ...computeHvacModulations(rooms, partial, showerActive),
  };
}

const MAX_CCTV_PAN = Math.PI / 3; // ±60 deg
const MAX_CCTV_TILT = (25 * Math.PI) / 180; // ±25 deg

export interface VillaStore {
  isAuthenticated: boolean;
  viewMode: ViewMode;
  focusedRoomId: RoomId | null;
  activeCctv: ActiveCameraSelection;
  cctvPan: number;
  cctvTilt: number;
  gateMotorActive: boolean;
  mobileCameraRequest: ActiveCameraSelection;
  sidebarOpen: boolean;
  activeTab: SidebarTab;
  isPlaying: boolean;
  timeSpeed: number;
  firebaseConnected: boolean;
  lastMilestone: RoutineMilestoneKey | null;
  villaState: VillaState;
  energyHistory: EnergyHistoryState;

  login: (email: string, password: string) => boolean;
  logout: () => void;
  setViewMode: (mode: ViewMode) => void;
  focusRoom: (roomId: RoomId | null) => void;
  setActiveCctv: (cam: ActiveCameraSelection) => void;
  adjustCctvPtz: (dPan: number, dTilt: number) => void;
  resetCctvPtz: () => void;
  setSidebarOpen: (open: boolean) => void;
  setActiveTab: (tab: SidebarTab) => void;
  setIsPlaying: (playing: boolean) => void;
  setTimeSpeed: (speed: number) => void;

  setManualHour: (hour: number) => void;
  setDayOfWeek: (day: number) => void;
  setSeason: (season: Season) => void;
  jumpToHour: (hour: number, dayOverride?: number) => void;
  setAutoMode: (enabled: boolean) => void;

  toggleGate: (gate: 'slidingGate' | 'pedestrianGate') => void;
  toggleFrontDoor: () => void;
  closeAllDoors: () => void;
  togglePoolLight: () => void;
  togglePoolCirculation: () => void;
  setPoolAction: (action: 'idle' | 'fill' | 'drain') => void;
  toggleGardenLights: () => void;
  toggleGardenSprinklers: () => void;

  toggleRoomDevice: <R extends keyof RoomsState>(
    room: R,
    device: keyof RoomsState[R]
  ) => void;
  setRoomTemp: (room: 'salon' | 'master', temp: number) => void;
  setHeatingTargetTemp: (temp: number) => void;

  triggerAwayMode: () => void;
  tickSimulation: (deltaSec: number) => void;
  initFirebaseSync: () => () => void;
}

const initialVillaState = createInitialVillaState();

function createInitialEnergyHistory(season: Season): EnergyHistoryState {
  return {
    activeMonthIndex: SEASON_DEFAULT_MONTH_INDEX[season],
    weeklyKwh: WEEKLY_CONSUMPTION_PROFILE.map((d) => d.kwh),
    weeklyCostTl: WEEKLY_CONSUMPTION_PROFILE.map((d) => d.costTl),
    monthlyKwh: MONTHLY_CONSUMPTION_PROFILE.map((m) => m.kwh),
    monthlyCostTl: MONTHLY_CONSUMPTION_PROFILE.map((m) => m.costTl),
  };
}

export const useVillaStore = create<VillaStore>((set, get) => ({
  isAuthenticated: false,
  viewMode: 'exterior',
  focusedRoomId: null,
  activeCctv: 'none',
  cctvPan: 0,
  cctvTilt: 0,
  gateMotorActive: false,
  mobileCameraRequest: 'none',
  sidebarOpen: true,
  activeTab: 'rooms',
  isPlaying: true,
  timeSpeed: 0.04,
  firebaseConnected: false,
  lastMilestone: getMilestoneForHour(
    initialVillaState.time.hour,
    initialVillaState.time.dayOfWeek
  ),
  villaState: initialVillaState,
  energyHistory: createInitialEnergyHistory(initialVillaState.time.season),

  login: (email, password) => {
    if (email.trim().toLowerCase() === 'md7370028@gmail.com' && password === 'M.D.4512') {
      set({ isAuthenticated: true });
      return true;
    }
    return false;
  },

  logout: () => {
    set({
      isAuthenticated: false,
      activeCctv: 'none',
      cctvPan: 0,
      cctvTilt: 0,
      focusedRoomId: null,
      viewMode: 'exterior',
    });
  },

  setViewMode: (mode) => {
    set({
      viewMode: mode,
      focusedRoomId: null,
      activeCctv: 'none',
    });
  },

  focusRoom: (roomId) => {
    if (!roomId) {
      set({ focusedRoomId: null, viewMode: 'exterior', activeCctv: 'none' });
      return;
    }
    const cfg = ROOM_CONFIGS[roomId];
    set({
      focusedRoomId: roomId,
      viewMode: cfg.floor,
      activeCctv: 'none',
    });
  },

  setActiveCctv: (cam) => {
    set({
      activeCctv: cam,
      cctvPan: 0,
      cctvTilt: 0,
    });
  },

  adjustCctvPtz: (dPan, dTilt) => {
    const { cctvPan, cctvTilt } = get();
    set({
      cctvPan: Math.min(MAX_CCTV_PAN, Math.max(-MAX_CCTV_PAN, cctvPan + dPan)),
      cctvTilt: Math.min(MAX_CCTV_TILT, Math.max(-MAX_CCTV_TILT, cctvTilt + dTilt)),
    });
  },

  resetCctvPtz: () => {
    set({ cctvPan: 0, cctvTilt: 0 });
  },

  setSidebarOpen: (open) => set({ sidebarOpen: open }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setIsPlaying: (playing) => set({ isPlaying: playing }),
  setTimeSpeed: (speed) => set({ timeSpeed: speed }),

  setManualHour: (hour) => {
    const wrapped = ((hour % 24) + 24) % 24;
    const prev = get().villaState;
    const day = prev.time.dayOfWeek;
    const outdoorTemp = computeOutdoorTemp(prev.time.season, wrapped);
    let next: VillaState = {
      ...prev,
      hvac: {
        ...prev.hvac,
        outdoorTemp,
        roomTemps: { ...prev.hvac.roomTemps, terrace: outdoorTemp },
      },
      time: { ...prev.time, hour: wrapped },
    };
    const milestone = getMilestoneForHour(wrapped, day);

    if (prev.time.autoMode) {
      if (milestone !== get().lastMilestone) {
        next = applyMilestonePreset(next, milestone);
      }
      const sig = applyActivityRoomSignals(next.rooms, next.hvac, wrapped, day, true);
      const nextHvac: HvacState = {
        ...next.hvac,
        ...computeHvacModulations(sig.rooms, next.hvac, sig.showerActive),
      };
      const { nearPedGate, nearSlidingGate } = evaluateProximityGates(wrapped, day);
      prevNearPedGate = nearPedGate;
      prevNearSlidingGate = nearSlidingGate;
      if (next.doors.frontDoorManual === null) {
        frontDoorAutoOpen = evaluateRouteFrontDoor(wrapped, day);
        frontDoorClearTimer = frontDoorAutoOpen ? 0 : 1.0;
        next = { ...next, doors: { ...next.doors, frontDoor: frontDoorAutoOpen } };
      }
      next = {
        ...next,
        rooms: sig.rooms,
        hvac: nextHvac,
        gates: {
          pedestrianGate: nearPedGate,
          slidingGate: nearSlidingGate,
        },
        stats: computeStats({ ...next, rooms: sig.rooms, hvac: nextHvac }, gateMotorCountdown > 0),
      };
      set({ villaState: next, lastMilestone: milestone });
      syncVillaPatch({
        gates: next.gates,
        doors: next.doors,
        pool: next.pool,
        garden: next.garden,
        rooms: next.rooms,
        hvac: next.hvac,
        time: next.time,
        stats: next.stats,
      });
    } else {
      next = { ...next, stats: computeStats(next, gateMotorCountdown > 0) };
      set({ villaState: next });
      syncContinuousThrottled(next);
    }
  },

  setDayOfWeek: (day) => {
    const clamped = ((Math.floor(day) % 7) + 7) % 7;
    const prev = get().villaState;
    const milestone = getMilestoneForHour(prev.time.hour, clamped);
    let next: VillaState = {
      ...prev,
      time: { ...prev.time, dayOfWeek: clamped },
    };
    if (next.time.autoMode) {
      next = applyMilestonePreset(next, milestone);
      const sig = applyActivityRoomSignals(next.rooms, next.hvac, next.time.hour, clamped, true);
      const nextHvac: HvacState = {
        ...next.hvac,
        ...computeHvacModulations(sig.rooms, next.hvac, sig.showerActive),
      };
      const { nearPedGate, nearSlidingGate } = evaluateProximityGates(next.time.hour, clamped);
      prevNearPedGate = nearPedGate;
      prevNearSlidingGate = nearSlidingGate;
      if (next.doors.frontDoorManual === null) {
        frontDoorAutoOpen = evaluateRouteFrontDoor(next.time.hour, clamped);
        frontDoorClearTimer = frontDoorAutoOpen ? 0 : 1.0;
        next = { ...next, doors: { ...next.doors, frontDoor: frontDoorAutoOpen } };
      }
      next = {
        ...next,
        rooms: sig.rooms,
        hvac: nextHvac,
        gates: {
          pedestrianGate: nearPedGate,
          slidingGate: nearSlidingGate,
        },
        stats: computeStats({ ...next, rooms: sig.rooms, hvac: nextHvac }, gateMotorCountdown > 0),
      };
    } else {
      next = { ...next, stats: computeStats(next, gateMotorCountdown > 0) };
    }
    set({ villaState: next, lastMilestone: milestone });
    syncVillaPatch({
      gates: next.gates,
      doors: next.doors,
      pool: next.pool,
      garden: next.garden,
      rooms: next.rooms,
      hvac: next.hvac,
      time: next.time,
      stats: next.stats,
    });
  },

  setSeason: (season) => {
    const prev = get().villaState;
    const outdoorTemp = computeOutdoorTemp(season, prev.time.hour);
    const nextRooms: RoomsState = {
      ...prev.rooms,
      salon: { ...prev.rooms.salon },
      utility: { ...prev.rooms.utility },
      guest: { ...prev.rooms.guest },
      kids: { ...prev.rooms.kids },
      master: { ...prev.rooms.master },
    };

    if (prev.time.autoMode) {
      const isEveningSalon =
        prev.time.dayOfWeek === 6
          ? prev.time.hour >= 18.8 && prev.time.hour < 21.6
          : prev.time.hour >= 18.8 && prev.time.hour < 22.8;
      nextRooms.salon.fireplace = season === 'winter' && isEveningSalon;

      if (season === 'winter') {
        nextRooms.utility.boiler = true;
        nextRooms.salon.climate = false;
        nextRooms.master.climate = false;
      } else if (season === 'summer') {
        nextRooms.utility.boiler = false;
        nextRooms.guest.heating = false;
        nextRooms.kids.heating = false;
        nextRooms.salon.fireplace = false;
        if (outdoorTemp > 27) {
          nextRooms.salon.climate = true;
        }
      } else {
        nextRooms.utility.boiler = outdoorTemp < 16;
        nextRooms.salon.climate = false;
        nextRooms.master.climate = false;
      }
    }

    const nextRoomTemps = { ...prev.hvac.roomTemps, terrace: outdoorTemp };
    const partial = {
      outdoorTemp,
      heatingTargetTemp: prev.hvac.heatingTargetTemp,
      roomTemps: nextRoomTemps,
    };
    const nextHvac: HvacState = {
      ...partial,
      ...computeHvacModulations(nextRooms, partial),
    };

    const nextBase = {
      ...prev,
      rooms: nextRooms,
      hvac: nextHvac,
      time: { ...prev.time, season },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set((s) => ({
      villaState: next,
      energyHistory: {
        ...s.energyHistory,
        activeMonthIndex: SEASON_DEFAULT_MONTH_INDEX[season],
      },
    }));
    syncVillaPatch({
      rooms: next.rooms,
      hvac: next.hvac,
      time: next.time,
      stats: next.stats,
    });
  },

  jumpToHour: (hour, dayOverride) => {
    const wrapped = ((hour % 24) + 24) % 24;
    const prev = get().villaState;
    const day =
      dayOverride !== undefined ? ((Math.floor(dayOverride) % 7) + 7) % 7 : prev.time.dayOfWeek;
    const outdoorTemp = computeOutdoorTemp(prev.time.season, wrapped);
    const milestone = getMilestoneForHour(wrapped, day);
    let next: VillaState = {
      ...prev,
      hvac: {
        ...prev.hvac,
        outdoorTemp,
        roomTemps: { ...prev.hvac.roomTemps, terrace: outdoorTemp },
      },
      time: { ...prev.time, hour: wrapped, dayOfWeek: day },
    };
    if (next.time.autoMode) {
      next = applyMilestonePreset(next, milestone);
      const sig = applyActivityRoomSignals(next.rooms, next.hvac, wrapped, day, true);
      const nextHvac: HvacState = {
        ...next.hvac,
        ...computeHvacModulations(sig.rooms, next.hvac, sig.showerActive),
      };
      const { nearPedGate, nearSlidingGate } = evaluateProximityGates(wrapped, day);
      prevNearPedGate = nearPedGate;
      prevNearSlidingGate = nearSlidingGate;
      if (next.doors.frontDoorManual === null) {
        frontDoorAutoOpen = evaluateRouteFrontDoor(wrapped, day);
        frontDoorClearTimer = frontDoorAutoOpen ? 0 : 1.0;
        next = { ...next, doors: { ...next.doors, frontDoor: frontDoorAutoOpen } };
      }
      next = {
        ...next,
        rooms: sig.rooms,
        hvac: nextHvac,
        gates: {
          pedestrianGate: nearPedGate,
          slidingGate: nearSlidingGate,
        },
        stats: computeStats({ ...next, rooms: sig.rooms, hvac: nextHvac }, gateMotorCountdown > 0),
      };
    } else {
      next = { ...next, stats: computeStats(next, gateMotorCountdown > 0) };
    }
    set({ villaState: next, lastMilestone: milestone });
    syncVillaPatch({
      gates: next.gates,
      doors: next.doors,
      pool: next.pool,
      garden: next.garden,
      rooms: next.rooms,
      hvac: next.hvac,
      time: next.time,
      stats: next.stats,
    });
  },

  setAutoMode: (enabled) => {
    const prev = get().villaState;
    let next: VillaState = {
      ...prev,
      time: { ...prev.time, autoMode: enabled },
    };
    const milestone = getMilestoneForHour(next.time.hour, next.time.dayOfWeek);
    if (enabled) {
      next = applyMilestonePreset(next, milestone);
      const { nearPedGate, nearSlidingGate } = evaluateProximityGates(
        next.time.hour,
        next.time.dayOfWeek
      );
      prevNearPedGate = nearPedGate;
      prevNearSlidingGate = nearSlidingGate;
      if (next.doors.frontDoorManual === null) {
        frontDoorAutoOpen = evaluateRouteFrontDoor(next.time.hour, next.time.dayOfWeek);
        frontDoorClearTimer = frontDoorAutoOpen ? 0 : 1.0;
        next = { ...next, doors: { ...next.doors, frontDoor: frontDoorAutoOpen } };
      }
      next = {
        ...next,
        gates: { pedestrianGate: nearPedGate, slidingGate: nearSlidingGate },
        stats: computeStats(next, gateMotorCountdown > 0),
      };
    }
    set({ villaState: next, lastMilestone: milestone });
    syncDiscreteChange('time/autoMode', enabled);
    if (enabled) {
      syncVillaPatch({
        gates: next.gates,
        doors: next.doors,
        pool: next.pool,
        garden: next.garden,
        rooms: next.rooms,
        hvac: next.hvac,
        stats: next.stats,
      });
    }
  },

  toggleGate: (gate) => {
    const prev = get().villaState;
    const nextVal = !prev.gates[gate];
    gateMotorCountdown = 2.6;
    const nextBase = {
      ...prev,
      gates: { ...prev.gates, [gate]: nextVal },
    };
    const next: VillaState = { ...nextBase, stats: computeStats(nextBase, true) };
    set({ villaState: next, gateMotorActive: true });
    syncDiscreteChange(`gates/${gate}`, nextVal);
    syncDiscreteChange('stats', next.stats);
  },

  toggleFrontDoor: () => {
    const prev = get().villaState;
    const nextVal = !prev.doors.frontDoor;
    frontDoorAutoOpen = nextVal;
    frontDoorClearTimer = nextVal ? 0 : 1.5;
    const next: VillaState = {
      ...prev,
      doors: {
        ...prev.doors,
        frontDoor: nextVal,
        frontDoorManual: nextVal,
      },
    };
    set({ villaState: next });
    syncDiscreteChange('doors/frontDoor', nextVal);
  },

  closeAllDoors: () => {
    const prev = get().villaState;
    frontDoorAutoOpen = false;
    frontDoorClearTimer = 1.5;
    prevNearPedGate = false;
    prevNearSlidingGate = false;
    gateMotorCountdown = 0;

    const nextBase: Omit<VillaState, 'stats'> = {
      ...prev,
      gates: {
        slidingGate: false,
        pedestrianGate: false,
      },
      doors: {
        frontDoor: false,
        frontDoorManual: null,
        closeAllSeq: prev.doors.closeAllSeq + 1,
      },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, false),
    };
    set({ villaState: next, gateMotorActive: false });
    syncVillaPatch({
      gates: next.gates,
      doors: next.doors,
      stats: next.stats,
    });
  },

  togglePoolLight: () => {
    const prev = get().villaState;
    const nextVal = !prev.pool.light;
    const nextBase = {
      ...prev,
      pool: { ...prev.pool, light: nextVal },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange('pool/light', nextVal);
    syncDiscreteChange('stats', next.stats);
  },

  togglePoolCirculation: () => {
    const prev = get().villaState;
    const nextVal = !prev.pool.circulation;
    const nextBase = {
      ...prev,
      pool: { ...prev.pool, circulation: nextVal },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange('pool/circulation', nextVal);
    syncDiscreteChange('stats', next.stats);
  },

  setPoolAction: (action) => {
    const prev = get().villaState;
    const nextBase = {
      ...prev,
      pool: { ...prev.pool, action },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange('pool/action', action);
  },

  toggleGardenLights: () => {
    const prev = get().villaState;
    const nextVal = !prev.garden.lights;
    const nextBase = {
      ...prev,
      garden: { ...prev.garden, lights: nextVal },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange('garden/lights', nextVal);
    syncDiscreteChange('stats', next.stats);
  },

  toggleGardenSprinklers: () => {
    const prev = get().villaState;
    const nextVal = !prev.garden.sprinklers;
    const nextBase = {
      ...prev,
      garden: { ...prev.garden, sprinklers: nextVal },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange('garden/sprinklers', nextVal);
    syncDiscreteChange('stats', next.stats);
  },

  toggleRoomDevice: (room, device) => {
    const prev = get().villaState;
    const currentRoom = prev.rooms[room];
    const currentVal = currentRoom[device];
    if (typeof currentVal !== 'boolean') return;
    const nextVal = !currentVal;
    const nextRooms: RoomsState = {
      ...prev.rooms,
      [room]: {
        ...currentRoom,
        [device]: nextVal,
      },
    };
    const nextHvac: HvacState = {
      ...prev.hvac,
      ...computeHvacModulations(nextRooms, prev.hvac),
    };
    const nextBase = { ...prev, rooms: nextRooms, hvac: nextHvac };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange(`rooms/${String(room)}/${String(device)}`, nextVal);
    syncDiscreteChange('stats', next.stats);
  },

  setRoomTemp: (room, temp) => {
    const clamped = Math.min(30, Math.max(16, Math.round(temp)));
    const prev = get().villaState;
    const nextRooms: RoomsState = {
      ...prev.rooms,
      [room]: {
        ...prev.rooms[room],
        temp: clamped,
      },
    };
    const nextHvac: HvacState = {
      ...prev.hvac,
      ...computeHvacModulations(nextRooms, prev.hvac),
    };
    const nextBase = { ...prev, rooms: nextRooms, hvac: nextHvac };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange(`rooms/${room}/temp`, clamped);
    syncDiscreteChange('stats', next.stats);
  },

  setHeatingTargetTemp: (temp) => {
    const clamped = Math.min(28, Math.max(16, Math.round(temp)));
    const prev = get().villaState;
    const partial = {
      outdoorTemp: prev.hvac.outdoorTemp,
      heatingTargetTemp: clamped,
      roomTemps: prev.hvac.roomTemps,
    };
    const nextHvac: HvacState = {
      ...partial,
      ...computeHvacModulations(prev.rooms, partial),
    };
    const nextBase = { ...prev, hvac: nextHvac };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncDiscreteChange('hvac/heatingTargetTemp', clamped);
    syncDiscreteChange('stats', next.stats);
  },

  triggerAwayMode: () => {
    const prev = get().villaState;
    frontDoorAutoOpen = false;
    frontDoorClearTimer = 1.5;
    const nextRooms: RoomsState = {
      salon: {
        ...prev.rooms.salon,
        light: false,
        tv: false,
        climate: false,
        fireplace: false,
        curtains: false,
      },
      kitchen: { ...prev.rooms.kitchen, light: false, oven: false, hood: false, dishwasher: false },
      guest: { light: false, heating: false },
      utility: { ...prev.rooms.utility, washer: false, dryer: false },
      groundBath: { light: false },
      hall: { light: false },
      master: {
        ...prev.rooms.master,
        light: false,
        bedsideLamp: false,
        bathLight: false,
        climate: false,
      },
      kids: { light: false, heating: false },
      office: { light: false, pc: false },
      terrace: { light: false },
    };
    const nextHvac: HvacState = {
      ...prev.hvac,
      ...computeHvacModulations(nextRooms, prev.hvac),
    };
    const nextBase: Omit<VillaState, 'stats'> = {
      gates: {
        slidingGate: false,
        pedestrianGate: false,
      },
      doors: {
        frontDoor: false,
        frontDoorManual: null,
        closeAllSeq: prev.doors.closeAllSeq + 1,
      },
      pool: {
        ...prev.pool,
        light: false,
      },
      garden: {
        ...prev.garden,
        lights: prev.time.hour < 6.5 || prev.time.hour >= 19.0,
        sprinklers: false,
      },
      rooms: nextRooms,
      hvac: nextHvac,
      time: {
        ...prev.time,
        autoMode: false,
      },
    };
    const next: VillaState = {
      ...nextBase,
      stats: computeStats(nextBase, gateMotorCountdown > 0),
    };
    set({ villaState: next });
    syncVillaPatch({
      gates: next.gates,
      doors: next.doors,
      pool: next.pool,
      garden: next.garden,
      rooms: next.rooms,
      hvac: next.hvac,
      time: next.time,
      stats: next.stats,
    });
  },

  tickSimulation: (deltaSec) => {
    const dt = Math.min(deltaSec, 0.2);
    const { isPlaying, timeSpeed, villaState, lastMilestone, gateMotorActive } = get();
    const speedMult = isPlaying ? Math.max(1, timeSpeed / BASE_TIME_SPEED) : 1;
    const simDt = isPlaying ? dt * Math.min(10, speedMult) : dt;
    const doorOpenDist = 1.6 + Math.min(1.4, (speedMult - 1) * 0.16);
    const pedOpenDist = 2.5 + Math.min(1.5, (speedMult - 1) * 0.15);
    let changed = false;
    let nextState = villaState;

    // 0. Gate motor active timer (+300W while moving)
    let nextGateMotorActive = gateMotorActive;
    if (gateMotorCountdown > 0) {
      gateMotorCountdown = Math.max(0, gateMotorCountdown - dt);
      const activeNow = gateMotorCountdown > 0;
      if (activeNow !== gateMotorActive) {
        nextGateMotorActive = activeNow;
        changed = true;
      }
    }

    // 1. Advance 24h clock + 7-day cycle
    let nextHour = villaState.time.hour;
    let nextDay = villaState.time.dayOfWeek;
    const season = villaState.time.season;
    if (isPlaying) {
      const rawHour = villaState.time.hour + dt * timeSpeed;
      if (rawHour >= 24) {
        nextDay = (villaState.time.dayOfWeek + 1) % 7;
      }
      nextHour = rawHour % 24;
      changed = true;
    }

    // 2. Pool water fill / drain animation
    let nextPool = villaState.pool;
    if (villaState.pool.action === 'fill') {
      const lvl = Math.min(100, villaState.pool.waterLevel + simDt * 8);
      nextPool = {
        ...villaState.pool,
        waterLevel: lvl,
        action: lvl >= 100 ? 'idle' : 'fill',
      };
      changed = true;
    } else if (villaState.pool.action === 'drain') {
      const lvl = Math.max(0, villaState.pool.waterLevel - simDt * 8);
      nextPool = {
        ...villaState.pool,
        waterLevel: lvl,
        action: lvl <= 0 ? 'idle' : 'drain',
      };
      changed = true;
    }

    // 3. Lawn moisture dynamics
    let nextGarden = villaState.garden;
    if (villaState.garden.sprinklers) {
      const m = Math.min(100, villaState.garden.moisture + simDt * 2.8);
      nextGarden = { ...nextGarden, moisture: m };
      changed = true;
    } else {
      const isDay = nextHour >= 8 && nextHour <= 19;
      const evapRate = isDay ? 0.32 : 0.08;
      const m = Math.max(10, villaState.garden.moisture - simDt * evapRate);
      if (Math.abs(m - nextGarden.moisture) > 0.0001) {
        nextGarden = { ...nextGarden, moisture: m };
        changed = true;
      }
    }

    // 4. Route-Aware Front Door Control (speed-scaled trigger & <= 1s auto-close)
    let nextDoors = villaState.doors;
    if (nextDoors.frontDoorManual === null) {
      const nearOpen = evaluateRouteFrontDoor(nextHour, nextDay, doorOpenDist);
      const isSleepHour = nextHour < 7.0 || nextHour >= 23.8;
      if (nearOpen) {
        frontDoorAutoOpen = true;
        frontDoorClearTimer = 0;
      } else if (isSleepHour) {
        frontDoorAutoOpen = false;
        frontDoorClearTimer = 1.0;
      } else {
        frontDoorClearTimer += dt * speedMult;
        if (frontDoorClearTimer >= 0.35) {
          frontDoorAutoOpen = false;
        }
      }
      if (frontDoorAutoOpen !== nextDoors.frontDoor) {
        nextDoors = { ...nextDoors, frontDoor: frontDoorAutoOpen };
        syncDiscreteChange('doors/frontDoor', frontDoorAutoOpen);
        changed = true;
      }
    }

    // 5. AutoMode milestones + proximity garden gates + irrigation + pool circulation
    let nextMilestone = lastMilestone;
    if (villaState.time.autoMode) {
      const milestone = getMilestoneForHour(nextHour, nextDay);
      if (milestone !== lastMilestone) {
        nextMilestone = milestone;
        nextState = applyMilestonePreset(
          {
            ...villaState,
            doors: nextDoors,
            pool: nextPool,
            garden: nextGarden,
            time: { ...villaState.time, hour: nextHour, dayOfWeek: nextDay },
          },
          milestone
        );
        nextPool = nextState.pool;
        nextGarden = nextState.garden;
        changed = true;
      }

      if (nextGarden.moisture < 30 && !nextGarden.sprinklers) {
        nextGarden = { ...nextGarden, sprinklers: true };
        syncDiscreteChange('garden/sprinklers', true);
        changed = true;
      } else if (nextGarden.moisture >= 75 && nextGarden.sprinklers) {
        nextGarden = { ...nextGarden, sprinklers: false };
        syncDiscreteChange('garden/sprinklers', false);
        changed = true;
      }

      const shouldCirculate =
        (nextHour >= 10 && nextHour < 12) || (nextHour >= 14 && nextHour < 16);
      if (nextHour >= 9 && nextHour < 16.5 && nextPool.circulation !== shouldCirculate) {
        nextPool = { ...nextPool, circulation: shouldCirculate };
        syncDiscreteChange('pool/circulation', shouldCirculate);
        changed = true;
      }

      const { nearPedGate, nearSlidingGate } = evaluateProximityGates(
        nextHour,
        nextDay,
        pedOpenDist
      );
      if (nearPedGate !== prevNearPedGate) {
        prevNearPedGate = nearPedGate;
        if (nextState.gates.pedestrianGate !== nearPedGate) {
          nextState = {
            ...nextState,
            gates: { ...nextState.gates, pedestrianGate: nearPedGate },
          };
          gateMotorCountdown = 2.6;
          nextGateMotorActive = true;
          syncDiscreteChange('gates/pedestrianGate', nearPedGate);
          changed = true;
        }
      }
      if (nearSlidingGate !== prevNearSlidingGate) {
        prevNearSlidingGate = nearSlidingGate;
        if (nextState.gates.slidingGate !== nearSlidingGate) {
          nextState = {
            ...nextState,
            gates: { ...nextState.gates, slidingGate: nearSlidingGate },
          };
          gateMotorCountdown = 2.6;
          nextGateMotorActive = true;
          syncDiscreteChange('gates/slidingGate', nearSlidingGate);
          changed = true;
        }
      }
    }

    // 6. Shower/Laundry/Guest Activity + 4-Season HVAC Thermodynamics & Auto Eco-Save Control
    let nextRooms = nextState.rooms;
    let showerActiveNow = false;
    if (villaState.time.autoMode) {
      const sig = applyActivityRoomSignals(
        nextRooms,
        nextState.hvac,
        nextHour,
        nextDay,
        nextMilestone !== lastMilestone
      );
      nextRooms = sig.rooms;
      showerActiveNow = sig.showerActive;
      if (sig.updated) changed = true;
    }

    const steppedHvac = stepThermodynamics(
      nextRooms,
      nextState.hvac,
      season,
      nextHour,
      nextDoors.frontDoor,
      Math.min(0.8, simDt),
      showerActiveNow
    );

    if (villaState.time.autoMode) {
      const avgIndoor = getAverageIndoorTemp(steppedHvac.roomTemps);
      const isAwayEmpty = nextMilestone === 'sat_outing' || nextMilestone === 'wd_sleep';
      let roomsUpdated = false;

      if (steppedHvac.outdoorTemp < 13 && !nextRooms.utility.boiler && avgIndoor < steppedHvac.heatingTargetTemp - 1.0) {
        nextRooms = { ...nextRooms, utility: { ...nextRooms.utility, boiler: true } };
        syncDiscreteChange('rooms/utility/boiler', true);
        roomsUpdated = true;
      } else if (steppedHvac.outdoorTemp > 27 && !isAwayEmpty) {
        if (!nextRooms.salon.climate && steppedHvac.roomTemps.salon > nextRooms.salon.temp + 1.2) {
          nextRooms = { ...nextRooms, salon: { ...nextRooms.salon, climate: true } };
          syncDiscreteChange('rooms/salon/climate', true);
          roomsUpdated = true;
        }
        const nightSleep = nextHour >= 22.0 || nextHour < 7.0;
        if (nightSleep && !nextRooms.master.climate && steppedHvac.roomTemps.master > nextRooms.master.temp + 1.2) {
          nextRooms = { ...nextRooms, master: { ...nextRooms.master, climate: true } };
          syncDiscreteChange('rooms/master/climate', true);
          roomsUpdated = true;
        }
      }
      if (roomsUpdated) {
        changed = true;
      }
    }

    if (
      steppedHvac.outdoorTemp !== nextState.hvac.outdoorTemp ||
      steppedHvac.gasFlowM3h !== nextState.hvac.gasFlowM3h ||
      Math.abs(steppedHvac.roomTemps.salon - nextState.hvac.roomTemps.salon) > 0.005 ||
      Math.abs(steppedHvac.roomTemps.hall - nextState.hvac.roomTemps.hall) > 0.005
    ) {
      changed = true;
    }

    if (!changed) return;

    const mergedBase: Omit<VillaState, 'stats'> = {
      gates: nextState.gates,
      doors: nextDoors,
      pool: nextPool,
      garden: nextGarden,
      rooms: nextRooms,
      hvac: steppedHvac,
      time: { ...nextState.time, hour: nextHour, dayOfWeek: nextDay, season },
    };
    const finalStats = computeStats(mergedBase, nextGateMotorActive);
    const finalState: VillaState = {
      ...mergedBase,
      stats: finalStats,
    };

    const prevHistory = get().energyHistory;
    let nextHistory = prevHistory;
    if (isPlaying) {
      const deltaSimHours = dt * timeSpeed;
      const deltaKwh = Math.max(0, finalStats.netWatts / 1000) * deltaSimHours;
      const deltaCost =
        (Math.max(0, finalStats.netHourlyCostTl) + finalStats.gasHourlyCostTl) * deltaSimHours;
      const mIdx = prevHistory.activeMonthIndex;
      const nextWeeklyKwh = prevHistory.weeklyKwh.slice();
      const nextWeeklyCostTl = prevHistory.weeklyCostTl.slice();
      const nextMonthlyKwh = prevHistory.monthlyKwh.slice();
      const nextMonthlyCostTl = prevHistory.monthlyCostTl.slice();
      nextWeeklyKwh[nextDay] = Number(((nextWeeklyKwh[nextDay] ?? 0) + deltaKwh).toFixed(3));
      nextWeeklyCostTl[nextDay] = Number(((nextWeeklyCostTl[nextDay] ?? 0) + deltaCost).toFixed(2));
      nextMonthlyKwh[mIdx] = Number(((nextMonthlyKwh[mIdx] ?? 0) + deltaKwh).toFixed(3));
      nextMonthlyCostTl[mIdx] = Number(((nextMonthlyCostTl[mIdx] ?? 0) + deltaCost).toFixed(2));
      nextHistory = {
        ...prevHistory,
        weeklyKwh: nextWeeklyKwh,
        weeklyCostTl: nextWeeklyCostTl,
        monthlyKwh: nextMonthlyKwh,
        monthlyCostTl: nextMonthlyCostTl,
      };
    }

    const milestoneChanged = nextMilestone !== lastMilestone;
    set({
      villaState: finalState,
      lastMilestone: nextMilestone,
      gateMotorActive: nextGateMotorActive,
      energyHistory: nextHistory,
    });

    if (milestoneChanged) {
      syncVillaPatch({
        gates: finalState.gates,
        doors: finalState.doors,
        pool: finalState.pool,
        garden: finalState.garden,
        rooms: finalState.rooms,
        hvac: finalState.hvac,
        time: finalState.time,
        stats: finalState.stats,
      });
    } else {
      syncContinuousThrottled(finalState);
    }
  },

  initFirebaseSync: () => {
    pushInitialStateIfEmpty(get().villaState);

    const mergeRoomSlice = <T extends object>(
      current: T,
      incoming: Partial<T> | undefined
    ): { next: T; changed: boolean } => {
      if (!incoming || typeof incoming !== 'object') {
        return { next: current, changed: false };
      }
      let changed = false;
      const merged = { ...current };
      for (const k of Object.keys(current) as Array<keyof T>) {
        const val = incoming[k];
        if (typeof val === typeof current[k] && val !== current[k]) {
          (merged as Record<keyof T, unknown>)[k] = val;
          changed = true;
        }
      }
      return { next: changed ? merged : current, changed };
    };

    return subscribeToVillaSync(
      (patch: RemoteControlPatch) => {
        setApplyingRemote(true);
        try {
          const cur = get().villaState;
          let anyChanged = false;

          // 1. Rooms (device toggles & room target temps only)
          let nextRooms = cur.rooms;
          if (patch.rooms) {
            const sSalon = mergeRoomSlice(cur.rooms.salon, patch.rooms.salon);
            const sKitchen = mergeRoomSlice(cur.rooms.kitchen, patch.rooms.kitchen);
            const sGuest = mergeRoomSlice(cur.rooms.guest, patch.rooms.guest);
            const sUtility = mergeRoomSlice(cur.rooms.utility, patch.rooms.utility);
            const sBath = mergeRoomSlice(cur.rooms.groundBath, patch.rooms.groundBath);
            const sHall = mergeRoomSlice(cur.rooms.hall, patch.rooms.hall);
            const sMaster = mergeRoomSlice(cur.rooms.master, patch.rooms.master);
            const sKids = mergeRoomSlice(cur.rooms.kids, patch.rooms.kids);
            const sOffice = mergeRoomSlice(cur.rooms.office, patch.rooms.office);
            const sTerrace = mergeRoomSlice(cur.rooms.terrace, patch.rooms.terrace);
            if (
              sSalon.changed ||
              sKitchen.changed ||
              sGuest.changed ||
              sUtility.changed ||
              sBath.changed ||
              sHall.changed ||
              sMaster.changed ||
              sKids.changed ||
              sOffice.changed ||
              sTerrace.changed
            ) {
              nextRooms = {
                salon: sSalon.next,
                kitchen: sKitchen.next,
                guest: sGuest.next,
                utility: sUtility.next,
                groundBath: sBath.next,
                hall: sHall.next,
                master: sMaster.next,
                kids: sKids.next,
                office: sOffice.next,
                terrace: sTerrace.next,
              };
              anyChanged = true;
            }
          }

          // 2. Gates
          let nextGates = cur.gates;
          if (patch.gates) {
            const sg =
              typeof patch.gates.slidingGate === 'boolean'
                ? patch.gates.slidingGate
                : cur.gates.slidingGate;
            const pg =
              typeof patch.gates.pedestrianGate === 'boolean'
                ? patch.gates.pedestrianGate
                : cur.gates.pedestrianGate;
            if (sg !== cur.gates.slidingGate || pg !== cur.gates.pedestrianGate) {
              nextGates = { slidingGate: sg, pedestrianGate: pg };
              gateMotorCountdown = 2.6;
              anyChanged = true;
            }
          }

          // 3. Front Door
          let nextDoors = cur.doors;
          if (typeof patch.frontDoor === 'boolean' && patch.frontDoor !== cur.doors.frontDoor) {
            nextDoors = {
              ...cur.doors,
              frontDoor: patch.frontDoor,
              frontDoorManual: patch.frontDoor,
            };
            anyChanged = true;
          }

          // 4. Pool (preserve local simulated waterLevel)
          let nextPool = cur.pool;
          const pLight =
            typeof patch.poolLight === 'boolean' ? patch.poolLight : cur.pool.light;
          const pCirc =
            typeof patch.poolCirculation === 'boolean'
              ? patch.poolCirculation
              : cur.pool.circulation;
          const pAct = patch.poolAction !== undefined ? patch.poolAction : cur.pool.action;
          if (pLight !== cur.pool.light || pCirc !== cur.pool.circulation || pAct !== cur.pool.action) {
            nextPool = {
              ...cur.pool,
              light: pLight,
              circulation: pCirc,
              action: pAct,
            };
            anyChanged = true;
          }

          // 5. Garden (preserve local simulated moisture)
          let nextGarden = cur.garden;
          const gLights =
            typeof patch.gardenLights === 'boolean' ? patch.gardenLights : cur.garden.lights;
          const gSprink =
            typeof patch.gardenSprinklers === 'boolean'
              ? patch.gardenSprinklers
              : cur.garden.sprinklers;
          if (gLights !== cur.garden.lights || gSprink !== cur.garden.sprinklers) {
            nextGarden = {
              ...cur.garden,
              lights: gLights,
              sprinklers: gSprink,
            };
            anyChanged = true;
          }

          // 6. Mode-only time flags (NEVER touch cur.time.hour, cur.time.dayOfWeek, or lastMilestone!)
          let nextSeason = cur.time.season;
          if (patch.season && patch.season !== cur.time.season) {
            nextSeason = patch.season;
            anyChanged = true;
          }
          let nextAutoMode = cur.time.autoMode;
          if (typeof patch.autoMode === 'boolean' && patch.autoMode !== cur.time.autoMode) {
            nextAutoMode = patch.autoMode;
            anyChanged = true;
          }

          // 7. HVAC target temp (preserve local simulated outdoorTemp & roomTemps)
          let nextHeatingTarget = cur.hvac.heatingTargetTemp;
          if (typeof patch.heatingTargetTemp === 'number') {
            const clampedTarget = Math.min(28, Math.max(16, Math.round(patch.heatingTargetTemp)));
            if (clampedTarget !== cur.hvac.heatingTargetTemp) {
              nextHeatingTarget = clampedTarget;
              anyChanged = true;
            }
          }

          if (!anyChanged) return;

          const nextOutdoorTemp =
            nextSeason !== cur.time.season
              ? computeOutdoorTemp(nextSeason, cur.time.hour)
              : cur.hvac.outdoorTemp;
          const nextRoomTemps =
            nextSeason !== cur.time.season
              ? { ...cur.hvac.roomTemps, terrace: nextOutdoorTemp }
              : cur.hvac.roomTemps;
          const partialHvac = {
            outdoorTemp: nextOutdoorTemp,
            heatingTargetTemp: nextHeatingTarget,
            roomTemps: nextRoomTemps,
          };
          const nextHvac: HvacState = {
            ...partialHvac,
            ...computeHvacModulations(nextRooms, partialHvac),
          };

          const mergedBase: Omit<VillaState, 'stats'> = {
            gates: nextGates,
            doors: nextDoors,
            pool: nextPool,
            garden: nextGarden,
            rooms: nextRooms,
            hvac: nextHvac,
            time: {
              hour: cur.time.hour,
              dayOfWeek: cur.time.dayOfWeek,
              season: nextSeason,
              autoMode: nextAutoMode,
            },
          };
          const next: VillaState = {
            ...mergedBase,
            stats: computeStats(mergedBase, gateMotorCountdown > 0),
          };

          if (nextSeason !== cur.time.season) {
            set((s) => ({
              villaState: next,
              energyHistory: {
                ...s.energyHistory,
                activeMonthIndex: SEASON_DEFAULT_MONTH_INDEX[nextSeason],
              },
            }));
          } else {
            set({ villaState: next });
          }
        } finally {
          setApplyingRemote(false);
        }
      },
      (activeCam) => {
        set({ mobileCameraRequest: activeCam });
      },
      (connected) => {
        set({ firebaseConnected: connected });
      }
    );
  },
}));
