import type { RoomId } from '../config/villaConfig';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

export interface SalonRoomState {
  light: boolean;
  tv: boolean;
  climate: boolean;
  temp: number;
  fireplace: boolean;
  curtains: boolean; // true = open, false = closed
}

export interface KitchenRoomState {
  light: boolean;
  fridge: boolean;
  oven: boolean;
  dishwasher: boolean;
  hood: boolean;
}

export interface GuestRoomState {
  light: boolean;
  heating: boolean;
}

export interface UtilityRoomState {
  washer: boolean;
  dryer: boolean;
  boiler: boolean;
}

export interface GroundBathState {
  light: boolean;
}

export interface HallState {
  light: boolean;
}

export interface MasterRoomState {
  light: boolean;
  bedsideLamp: boolean;
  bathLight: boolean;
  climate: boolean;
  temp: number;
}

export interface KidsRoomState {
  light: boolean;
  heating: boolean;
}

export interface OfficeRoomState {
  light: boolean;
  pc: boolean;
}

export interface TerraceRoomState {
  light: boolean;
}

export interface RoomsState {
  salon: SalonRoomState;
  kitchen: KitchenRoomState;
  guest: GuestRoomState;
  utility: UtilityRoomState;
  groundBath: GroundBathState;
  hall: HallState;
  master: MasterRoomState;
  kids: KidsRoomState;
  office: OfficeRoomState;
  terrace: TerraceRoomState;
}

export interface HvacState {
  outdoorTemp: number;
  heatingTargetTemp: number;
  boilerModulation: number; // 0..1
  acSalonModulation: number; // 0..1
  acMasterModulation: number; // 0..1
  gasFlowM3h: number;
  roomTemps: Record<RoomId, number>;
}

export interface DoorsState {
  frontDoor: boolean;
  frontDoorManual: boolean | null;
  closeAllSeq: number;
}

export interface EnergyHistoryState {
  activeMonthIndex: number; // 0..11 aligned to season (winter=0, spring=3, summer=6, autumn=9)
  weeklyKwh: number[];
  weeklyCostTl: number[];
  monthlyKwh: number[];
  monthlyCostTl: number[];
}

export interface VillaState {
  gates: {
    slidingGate: boolean;
    pedestrianGate: boolean;
  };
  doors: DoorsState;
  pool: {
    light: boolean;
    circulation: boolean;
    waterLevel: number; // 0 - 100
    action: 'idle' | 'fill' | 'drain';
  };
  garden: {
    lights: boolean;
    sprinklers: boolean;
    moisture: number; // 0 - 100
  };
  rooms: RoomsState;
  hvac: HvacState;
  time: {
    hour: number;
    dayOfWeek: number; // 0 = Pazartesi .. 6 = Pazar
    season: Season;
    autoMode: boolean;
  };
  stats: {
    activeDevicesCount: number;
    currentWatts: number;
    currentKw: number;
    solarWatts: number;
    netWatts: number;
    netKw: number;
    hourlyCostTl: number;
    netHourlyCostTl: number;
    gasFlowM3h: number;
    gasHourlyCostTl: number;
    dailyKwh: number;
    monthlyCostTl: number;
    yearlyCostTl: number;
  };
}
