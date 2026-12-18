import type { Season } from '../types/villa';

export type FloorLevel = 'ground' | 'upper';

export type RoomId =
  | 'salon'
  | 'kitchen'
  | 'guest'
  | 'utility'
  | 'groundBath'
  | 'hall'
  | 'master'
  | 'kids'
  | 'office'
  | 'terrace';

export type CameraId = 'cam1' | 'cam2' | 'cam3' | 'cam4';
export type ActiveCameraSelection = 'none' | CameraId;

export interface RoomCameraPreset {
  id: RoomId;
  name: string;
  floor: FloorLevel;
  subtitle: string;
  // Elevated corner camera position above wall height so walls never clip
  camPos: [number, number, number];
  target: [number, number, number];
  minDistance: number;
  maxDistance: number;
  maxPolarAngle: number;
}

export interface SecurityCameraConfig {
  id: CameraId;
  shortName: string;
  label: string;
  description: string;
  mountType: 'pole' | 'wall';
  mountPos: [number, number, number];
  camPos: [number, number, number];
  lookAt: [number, number, number];
  fov: number;
}

export const PLOT_BOUNDS = {
  minX: -18,
  maxX: 18,
  minZ: -16,
  maxZ: 14,
} as const;

export const POOL_BOUNDS = {
  minX: 5.5,
  maxX: 14.5,
  minZ: 5.6,
  maxZ: 11.4,
  centerX: 10.0,
  centerZ: 8.5,
  width: 9.0,
  depth: 5.8,
  basinDepth: 1.65,
} as const;

export const GATE_COORDS = {
  slidingOpenMinX: -12.5,
  slidingOpenMaxX: -7.5,
  pedestrianOpenMinX: -1.2,
  pedestrianOpenMaxX: 0.8,
  frontZ: 14.0,
} as const;

export const FRONT_DOOR_COORDS = {
  x: -0.25,
  y: 0.21,
  z: 3.5,
} as const;

export const GAS_PRICE_TL_PER_M3 = 10.5;

export interface SeasonConfig {
  id: Season;
  label: string;
  short: string;
  baseTemp: number;
  swing: number;
}

export const SEASON_CONFIGS: Record<Season, SeasonConfig> = {
  spring: { id: 'spring', label: 'İlkbahar', short: 'İlkbahar', baseTemp: 18, swing: 4 },
  summer: { id: 'summer', label: 'Yaz', short: 'Yaz', baseTemp: 32, swing: 4.5 },
  autumn: { id: 'autumn', label: 'Sonbahar', short: 'Sonbahar', baseTemp: 15, swing: 3.5 },
  winter: { id: 'winter', label: 'Kış', short: 'Kış', baseTemp: 4, swing: 3 },
};

export const SEASON_ORDER: Season[] = ['spring', 'summer', 'autumn', 'winter'];

export const SEASON_SOLAR_PEAK_WATTS: Record<Season, number> = {
  summer: 4000,
  spring: 2600,
  autumn: 2400,
  winter: 1200,
};

export const SEASON_DEFAULT_MONTH_INDEX: Record<Season, number> = {
  winter: 0,
  spring: 3,
  summer: 6,
  autumn: 9,
};

export function computeSolarWatts(season: Season, hour: number): number {
  const h = ((hour % 24) + 24) % 24;
  if (h <= 7 || h >= 19) return 0;
  const norm = Math.sin(((h - 7) / 12) * Math.PI);
  return Math.round(SEASON_SOLAR_PEAK_WATTS[season] * Math.pow(Math.max(0, norm), 1.35));
}

export function computeOutdoorTemp(season: Season, hour: number): number {
  const cfg = SEASON_CONFIGS[season];
  return Number((cfg.baseTemp + cfg.swing * Math.sin(((hour - 9) / 24) * Math.PI * 2)).toFixed(1));
}

export const CARPORT_PARK = {
  x: -10.0,
  y: 0,
  z: -1.2,
} as const;

export const STREET_COORDS = {
  sidewalkMinZ: 14.0,
  sidewalkMaxZ: 16.2,
  roadMinZ: 16.2,
  roadMaxZ: 23.8,
  nearLaneZ: 19.0,
  farLaneZ: 22.2,
  busStopX: -0.2,
  busStopZ: 16.9,
} as const;

export const EXTERIOR_CAMERA = {
  pos: [24, 17, 26] as [number, number, number],
  target: [0, 2.2, 0] as [number, number, number],
};

export const ROOM_CONFIGS: Record<RoomId, RoomCameraPreset> = {
  salon: {
    id: 'salon',
    name: 'Salon',
    floor: 'ground',
    subtitle: 'TV, Klima, Şömine, Akıllı Perde, LED',
    camPos: [7.6, 6.7, 5.2],
    target: [4.25, 1.1, 0.5],
    minDistance: 4.4,
    maxDistance: 9.8,
    maxPolarAngle: 0.9,
  },
  kitchen: {
    id: 'kitchen',
    name: 'Mutfak',
    floor: 'ground',
    subtitle: 'Buzdolabı, Fırın, Bulaşık Mak., Davlumbaz',
    camPos: [-7.6, 6.7, 5.2],
    target: [-4.5, 1.1, 1.0],
    minDistance: 4.4,
    maxDistance: 9.6,
    maxPolarAngle: 0.9,
  },
  guest: {
    id: 'guest',
    name: 'Misafir Odası',
    floor: 'ground',
    subtitle: 'Aydınlatma, Isıtma',
    camPos: [7.6, 6.6, -7.8],
    target: [4.25, 1.1, -4.75],
    minDistance: 4.2,
    maxDistance: 9.4,
    maxPolarAngle: 0.9,
  },
  utility: {
    id: 'utility',
    name: 'Teknik / Çamaşır Odası',
    floor: 'ground',
    subtitle: 'Çamaşır Mak., Kurutma Mak., Kombi',
    camPos: [-2.1, 6.5, -0.8],
    target: [-4.5, 1.0, -4.8],
    minDistance: 4.2,
    maxDistance: 9.4,
    maxPolarAngle: 0.9,
  },
  groundBath: {
    id: 'groundBath',
    name: 'Zemin Banyo / WC',
    floor: 'ground',
    subtitle: 'Aydınlatma',
    camPos: [-2.6, 6.5, -8.3],
    target: [-0.25, 1.1, -5.25],
    minDistance: 3.9,
    maxDistance: 8.8,
    maxPolarAngle: 0.88,
  },
  hall: {
    id: 'hall',
    name: 'Giriş Holü & Merdiven',
    floor: 'ground',
    subtitle: 'Aydınlatma & Üst Kat Merdiveni',
    camPos: [-2.2, 6.8, 4.9],
    target: [-0.25, 1.3, 0.0],
    minDistance: 4.2,
    maxDistance: 9.6,
    maxPolarAngle: 0.9,
  },
  master: {
    id: 'master',
    name: 'Ebeveyn Yatak Odası & Banyo',
    floor: 'upper',
    subtitle: 'Klima, Aydınlatma, Başucu Lambası, Banyo',
    camPos: [8.0, 10.4, 2.8],
    target: [4.25, 4.5, -2.8],
    minDistance: 4.5,
    maxDistance: 10.6,
    maxPolarAngle: 0.9,
  },
  kids: {
    id: 'kids',
    name: 'Çocuk Odası',
    floor: 'upper',
    subtitle: 'Aydınlatma, Isıtma',
    camPos: [-7.6, 10.1, -7.8],
    target: [-4.5, 4.5, -4.5],
    minDistance: 4.2,
    maxDistance: 9.5,
    maxPolarAngle: 0.9,
  },
  office: {
    id: 'office',
    name: 'Çalışma Odası (Ofis)',
    floor: 'upper',
    subtitle: 'Aydınlatma, Bilgisayar / Ofis',
    camPos: [-7.6, 10.2, 4.8],
    target: [-4.5, 4.5, 0.75],
    minDistance: 4.2,
    maxDistance: 9.5,
    maxPolarAngle: 0.9,
  },
  terrace: {
    id: 'terrace',
    name: 'Teras / Balkon',
    floor: 'upper',
    subtitle: 'Dış Teras Aydınlatması',
    camPos: [6.8, 9.8, 6.6],
    target: [2.5, 4.3, 2.25],
    minDistance: 4.2,
    maxDistance: 10.2,
    maxPolarAngle: 0.92,
  },
};

export const ROOM_ORDER: RoomId[] = [
  'salon',
  'kitchen',
  'guest',
  'utility',
  'groundBath',
  'hall',
  'master',
  'kids',
  'office',
  'terrace',
];

export const SECURITY_CAMERAS: Record<CameraId, SecurityCameraConfig> = {
  cam1: {
    id: 'cam1',
    shortName: 'CAM 1',
    label: 'CAM 1 • Ana Giriş & Garaj Önü',
    description: 'Sürgülü araç kapısı, yaya kapısı, garaj ve okul servisi alanı',
    mountType: 'pole',
    mountPos: [-16.8, 0, 13.2],
    camPos: [-16.55, 4.45, 12.95],
    lookAt: [-3.8, 1.1, 11.2],
    fov: 54,
  },
  cam2: {
    id: 'cam2',
    shortName: 'CAM 2',
    label: 'CAM 2 • Havuz & Ön Bahçe',
    description: 'Yüzme havuzu, güneşlenme terası ve ön çim alan',
    mountType: 'wall',
    mountPos: [7.12, 3.15, 3.45],
    camPos: [7.34, 3.1, 3.65],
    lookAt: [10.0, 0.3, 8.5],
    fov: 56,
  },
  cam3: {
    id: 'cam3',
    shortName: 'CAM 3',
    label: 'CAM 3 • Yan Cephe & Çit Hattı',
    description: 'Doğu cephe, servi ağaçları ve yan bahçe duvarı',
    mountType: 'wall',
    mountPos: [7.12, 3.15, -6.75],
    camPos: [7.34, 3.1, -6.58],
    lookAt: [13.2, 1.0, 4.0],
    fov: 54,
  },
  cam4: {
    id: 'cam4',
    shortName: 'CAM 4',
    label: 'CAM 4 • Arka Bahçe',
    description: 'Kuzey bahçe çim alanı ve villa arka cephe',
    mountType: 'pole',
    mountPos: [-16.8, 0, -14.8],
    camPos: [-16.55, 4.35, -14.55],
    lookAt: [0.0, 1.4, -9.2],
    fov: 56,
  },
};

export const DEVICE_WATTS = {
  // Standby base load: modem, CCTV cameras, smart automation hub (80W) + Fridge (120W) = 200W
  standby: 80,
  gateMotor: 300,
  salon: { light: 40, tv: 120, climate: 1400, fireplace: 1800, curtains: 15 },
  kitchen: { light: 35, fridge: 120, oven: 2200, dishwasher: 1800, hood: 180 },
  guest: { light: 20, heating: 1500 },
  utility: { washer: 2000, dryer: 2400, boiler: 1500 },
  groundBath: { light: 15 },
  hall: { light: 25 },
  master: { light: 35, bedsideLamp: 15, bathLight: 20, climate: 1400 },
  kids: { light: 25, heating: 1500 },
  office: { light: 30, pc: 350 },
  terrace: { light: 30 },
  pool: { light: 50, circulation: 750 },
  garden: { lights: 120, sprinklers: 400 },
} as const;

export interface TariffInfo {
  code: 'T1' | 'T2' | 'T3';
  name: string;
  windowLabel: string;
  rateTlPerKwh: number;
  badgeColor: string;
}

export function getActiveTariff(hour: number): TariffInfo {
  const h = ((hour % 24) + 24) % 24;
  if (h >= 6 && h < 17) {
    return {
      code: 'T1',
      name: 'Gündüz Tarifesi',
      windowLabel: '06:00 - 17:00',
      rateTlPerKwh: 2.75,
      badgeColor: 'amber',
    };
  }
  if (h >= 17 && h < 22) {
    return {
      code: 'T2',
      name: 'Puant (Yoğun) Tarife',
      windowLabel: '17:00 - 22:00',
      rateTlPerKwh: 4.1,
      badgeColor: 'rose',
    };
  }
  return {
    code: 'T3',
    name: 'Gece (Ekonomik) Tarife',
    windowLabel: '22:00 - 06:00',
    rateTlPerKwh: 1.65,
    badgeColor: 'emerald',
  };
}

export interface MonthlyConsumptionEntry {
  month: string;
  short: string;
  kwh: number;
  costTl: number;
  season: 'winter' | 'spring' | 'summer' | 'autumn';
}

export const MONTHLY_CONSUMPTION_PROFILE: MonthlyConsumptionEntry[] = [
  { month: 'Ocak', short: 'Oca', kwh: 745, costTl: 2086, season: 'winter' },
  { month: 'Şubat', short: 'Şub', kwh: 690, costTl: 1932, season: 'winter' },
  { month: 'Mart', short: 'Mar', kwh: 520, costTl: 1456, season: 'spring' },
  { month: 'Nisan', short: 'Nis', kwh: 410, costTl: 1148, season: 'spring' },
  { month: 'Mayıs', short: 'May', kwh: 385, costTl: 1078, season: 'spring' },
  { month: 'Haziran', short: 'Haz', kwh: 560, costTl: 1568, season: 'summer' },
  { month: 'Temmuz', short: 'Tem', kwh: 720, costTl: 2016, season: 'summer' },
  { month: 'Ağustos', short: 'Ağu', kwh: 760, costTl: 2128, season: 'summer' },
  { month: 'Eylül', short: 'Eyl', kwh: 495, costTl: 1386, season: 'autumn' },
  { month: 'Ekim', short: 'Eki', kwh: 430, costTl: 1204, season: 'autumn' },
  { month: 'Kasım', short: 'Kas', kwh: 585, costTl: 1638, season: 'autumn' },
  { month: 'Aralık', short: 'Ara', kwh: 710, costTl: 1988, season: 'winter' },
];

export interface WeeklyConsumptionEntry {
  dayIndex: number;
  day: string;
  short: string;
  kwh: number;
  costTl: number;
  note: string;
}

export const WEEKLY_CONSUMPTION_PROFILE: WeeklyConsumptionEntry[] = [
  { dayIndex: 0, day: 'Pazartesi', short: 'Pzt', kwh: 16.8, costTl: 48, note: 'Standart hafta içi rutini' },
  { dayIndex: 1, day: 'Salı', short: 'Sal', kwh: 17.2, costTl: 49, note: 'Akşam salonda TV & şömine' },
  { dayIndex: 2, day: 'Çarşamba', short: 'Çar', kwh: 23.6, costTl: 67, note: 'Çamaşır + kurutma & ofis PC' },
  { dayIndex: 3, day: 'Perşembe', short: 'Per', kwh: 17.0, costTl: 48, note: 'Standart hafta içi rutini' },
  { dayIndex: 4, day: 'Cuma', short: 'Cum', kwh: 19.4, costTl: 55, note: 'Akşam ofis PC & salon' },
  { dayIndex: 5, day: 'Cumartesi', short: 'Cmt', kwh: 21.8, costTl: 62, note: 'Misafir, havuz & duş rutini' },
  { dayIndex: 6, day: 'Pazar', short: 'Paz', kwh: 26.4, costTl: 75, note: 'Evde gün boyu + çamaşır/kurutma + misafir' },
];
