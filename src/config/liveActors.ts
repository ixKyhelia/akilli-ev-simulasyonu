export type ActorName = 'baba' | 'anne' | 'cocuk' | 'misafir' | 'misafirAnne';

export interface LiveActorState {
  pos: [number, number, number];
  isWalking: boolean;
  visible: boolean;
}

export const ACTOR_PRIORITY: Record<ActorName, number> = {
  baba: 0,
  anne: 1,
  cocuk: 2,
  misafir: 3,
  misafirAnne: 4,
};

export const LIVE_ACTORS: Partial<Record<ActorName, LiveActorState>> = {};
