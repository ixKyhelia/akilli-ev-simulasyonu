import { initializeApp, getApps, FirebaseApp } from 'firebase/app';
import {
  getDatabase,
  ref,
  onValue,
  set,
  update,
  Database,
  Unsubscribe,
} from 'firebase/database';
import type { ActiveCameraSelection } from '../config/villaConfig';
import type { RoomsState, Season, VillaState } from '../types/villa';

export interface RemoteControlPatch {
  rooms?: Partial<RoomsState>;
  gates?: Partial<VillaState['gates']>;
  frontDoor?: boolean;
  poolLight?: boolean;
  poolCirculation?: boolean;
  poolAction?: VillaState['pool']['action'];
  gardenLights?: boolean;
  gardenSprinklers?: boolean;
  heatingTargetTemp?: number;
  season?: Season;
  autoMode?: boolean;
}

const FIREBASE_CONFIG = {
  databaseURL: 'https://akilli-villa-default-rtdb.europe-west1.firebasedatabase.app',
};

let app: FirebaseApp | null = null;
let db: Database | null = null;

function ensureDb(): Database | null {
  if (db) return db;
  try {
    app = getApps().length > 0 ? getApps()[0] : initializeApp(FIREBASE_CONFIG);
    db = getDatabase(app);
    return db;
  } catch (err) {
    console.warn('[Firebase] Başlatılamadı, çevrimdışı modda devam ediliyor:', err);
    return null;
  }
}

let isApplyingRemote = false;
let lastThrottledWriteAt = 0;
const THROTTLE_INTERVAL_MS = 2500;

export function setApplyingRemote(flag: boolean): void {
  isApplyingRemote = flag;
}

export function isRemoteApplying(): boolean {
  return isApplyingRemote;
}

/**
 * Immediate write for discrete manual button clicks (gates, room lights, appliances, etc.)
 */
export function syncDiscreteChange(subPath: string, value: unknown): void {
  if (isApplyingRemote) return;
  const database = ensureDb();
  if (!database) return;

  try {
    const targetRef = ref(database, `villaState/${subPath}`);
    set(targetRef, value).catch((err) => {
      console.warn(`[Firebase] Yazma hatası (${subPath}):`, err?.message || err);
    });
  } catch (err) {
    console.warn(`[Firebase] Yazma istisnası (${subPath}):`, err);
  }
}

/**
 * Immediate partial update for multiple keys under /villaState
 */
export function syncVillaPatch(patch: Record<string, unknown>): void {
  if (isApplyingRemote) return;
  const database = ensureDb();
  if (!database) return;

  try {
    update(ref(database, 'villaState'), patch).catch((err) => {
      console.warn('[Firebase] Toplu güncelleme hatası:', err?.message || err);
    });
  } catch (err) {
    console.warn('[Firebase] Toplu güncelleme istisnası:', err);
  }
}

/**
 * One-way throttled telemetry broadcast (max once per 2.5s) from PC -> Firebase.
 * Only continuous telemetry (time/hour, dayOfWeek, moisture, waterLevel, temps, stats)
 * is pushed here so periodic telemetry never clobbers remote toggles or rewinds PC clock.
 */
export function syncContinuousThrottled(state: VillaState, force = false): void {
  if (isApplyingRemote) return;
  const now = performance.now();
  if (!force && now - lastThrottledWriteAt < THROTTLE_INTERVAL_MS) {
    return;
  }
  lastThrottledWriteAt = now;

  const database = ensureDb();
  if (!database) return;

  try {
    update(ref(database, 'villaState'), {
      'time/hour': Number(state.time.hour.toFixed(3)),
      'time/dayOfWeek': state.time.dayOfWeek,
      'garden/moisture': Number(state.garden.moisture.toFixed(1)),
      'pool/waterLevel': Number(state.pool.waterLevel.toFixed(1)),
      'hvac/outdoorTemp': state.hvac.outdoorTemp,
      'hvac/gasFlowM3h': state.hvac.gasFlowM3h,
      'hvac/roomTemps': state.hvac.roomTemps,
      stats: state.stats,
    }).catch(() => {
      // Silently tolerate offline/permission transients
    });
  } catch {
    // No-op
  }
}

/**
 * Publishes an optimized 320x180 JPEG frame to /villaState/cameraFeed
 */
export function publishCameraFrame(camId: string, imageBase64: string): void {
  const database = ensureDb();
  if (!database) return;

  try {
    set(ref(database, 'villaState/cameraFeed'), {
      camId,
      imageBase64,
      timestamp: Date.now(),
    }).catch((err) => {
      console.warn('[Firebase] Kamera yayını hatası:', err?.message || err);
    });
  } catch {
    // No-op
  }
}

export function subscribeToVillaSync(
  onRemoteControl: (patch: RemoteControlPatch) => void,
  onCameraRequest: (activeCam: ActiveCameraSelection) => void,
  onStatusChange: (connected: boolean) => void
): () => void {
  const database = ensureDb();
  if (!database) {
    onStatusChange(false);
    return () => {};
  }

  const unsubscribers: Unsubscribe[] = [];

  const listenPath = <T>(
    subPath: string,
    handler: (val: T) => void
  ): void => {
    const targetRef = ref(database, `villaState/${subPath}`);
    unsubscribers.push(
      onValue(
        targetRef,
        (snap) => {
          handler(snap.val() as T);
        },
        (err) => {
          console.warn(`[Firebase] Dinleme hatası (${subPath}):`, err?.message || err);
        }
      )
    );
  };

  try {
    const connRef = ref(database, '.info/connected');
    unsubscribers.push(
      onValue(connRef, (snap) => {
        onStatusChange(Boolean(snap.val()));
      })
    );

    // Subscribe strictly to controllable device/mode subpaths.
    // NEVER listen to /villaState root, time/hour, time/dayOfWeek, moisture, waterLevel, roomTemps, or stats
    // so remote device toggles can never rewind the local simulation clock or character positions.
    listenPath<Partial<RoomsState> | null>('rooms', (val) => {
      if (val && typeof val === 'object') {
        onRemoteControl({ rooms: val });
      }
    });

    listenPath<Partial<VillaState['gates']> | null>('gates', (val) => {
      if (val && typeof val === 'object') {
        onRemoteControl({ gates: val });
      }
    });

    listenPath<unknown>('doors/frontDoor', (val) => {
      if (typeof val === 'boolean') {
        onRemoteControl({ frontDoor: val });
      }
    });

    listenPath<unknown>('pool/light', (val) => {
      if (typeof val === 'boolean') {
        onRemoteControl({ poolLight: val });
      }
    });

    listenPath<unknown>('pool/circulation', (val) => {
      if (typeof val === 'boolean') {
        onRemoteControl({ poolCirculation: val });
      }
    });

    listenPath<unknown>('pool/action', (val) => {
      if (val === 'idle' || val === 'fill' || val === 'drain') {
        onRemoteControl({ poolAction: val });
      }
    });

    listenPath<unknown>('garden/lights', (val) => {
      if (typeof val === 'boolean') {
        onRemoteControl({ gardenLights: val });
      }
    });

    listenPath<unknown>('garden/sprinklers', (val) => {
      if (typeof val === 'boolean') {
        onRemoteControl({ gardenSprinklers: val });
      }
    });

    listenPath<unknown>('hvac/heatingTargetTemp', (val) => {
      if (typeof val === 'number' && Number.isFinite(val)) {
        onRemoteControl({ heatingTargetTemp: val });
      }
    });

    listenPath<unknown>('time/season', (val) => {
      if (val === 'spring' || val === 'summer' || val === 'autumn' || val === 'winter') {
        onRemoteControl({ season: val });
      }
    });

    listenPath<unknown>('time/autoMode', (val) => {
      if (typeof val === 'boolean') {
        onRemoteControl({ autoMode: val });
      }
    });

    const camReqRef = ref(database, 'villaState/cameraRequest/activeCam');
    unsubscribers.push(
      onValue(
        camReqRef,
        (snap) => {
          const val = snap.val();
          if (
            val === 'cam1' ||
            val === 'cam2' ||
            val === 'cam3' ||
            val === 'cam4' ||
            val === 'none'
          ) {
            onCameraRequest(val);
          } else {
            onCameraRequest('none');
          }
        },
        () => {
          onCameraRequest('none');
        }
      )
    );
  } catch (err) {
    console.warn('[Firebase] Abonelik hatası:', err);
    onStatusChange(false);
  }

  return () => {
    unsubscribers.forEach((u) => {
      try {
        u();
      } catch {
        // Ignore cleanup errors
      }
    });
  };
}

export function pushInitialStateIfEmpty(state: VillaState): void {
  const database = ensureDb();
  if (!database) return;

  try {
    update(ref(database, 'villaState'), {
      gates: state.gates,
      pool: state.pool,
      garden: state.garden,
      rooms: state.rooms,
      time: state.time,
      stats: state.stats,
    }).catch(() => {});
  } catch {
    // Ignore
  }
}
