import {
  LobbyCode,
  LobbyInfo,
  Machine,
  Player,
  PlayerId,
  SongInfo,
  Spectator,
  SyncStart,
} from '../types/models.types';

export type EventType =
  | 'createLobby'
  | 'joinLobby'
  | 'lobbyJoined'
  | 'updateMachine'
  | 'machineUpdated'
  | 'leaveLobby'
  | 'lobbyLeft'
  | 'spectateLobby'
  | 'lobbySpectated'
  | 'searchLobby'
  | 'lobbySearched'
  | 'clientDisconnected'
  | 'readyUp'
  | 'readyUpResult'
  | 'lobbyState'
  | 'selectSong'
  | 'responseStatus'
  | 'startSong'
  | 'clockSync'
  | 'syncReady';

export type EventData =
  | CreateLobbyData
  | JoinLobbyPayload
  | LobbyJoinedPayload
  | UpdateMachinePayload
  | LeaveLobbyPayload
  | LobbyLeftPayload
  | SearchLobbyPayload
  | LobbySearchedPayload
  | ClientDisconnectedPayload
  | ReadyUpPayload
  | ReadyUpResultPayload
  | LobbyStatePayload
  | SelectSongPayload
  | StartSongPayload
  | ClockSyncPayload
  | ClockSyncReplyPayload
  | SyncReadyPayload;

export interface EventMessage<T = EventData> {
  event: EventType;
  data: T;
}

export interface CreateLobbyData {
  machine: Omit<Machine, 'socketId'>;
  password: string;
}

export interface JoinLobbyPayload {
  machine: Omit<Machine, 'socketId'>;
  code: LobbyCode;
  password: string;
}

export interface LobbyJoinedPayload {
  joined: boolean;
  message?: string;
}

export interface UpdateMachinePayload {
  machine: Omit<Machine, 'socketId'>;
}

export interface ResponseStatusPayload {
  event: EventType;
  success: boolean;
  message?: string;
}

export interface SelectSongPayload {
  songInfo: SongInfo;
}

export interface SpectateLobbyPayload {
  spectator: Spectator;
  code: LobbyCode;
  password: string;
}

export interface LobbySpectatedPayload {
  spectators: number;
}

// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface SearchLobbyPayload {}

export interface LobbySearchedPayload {
  lobbies: LobbyInfo[];
}

// eslint-disable-next-line @typescript-eslint/no-empty-interface
export interface LeaveLobbyPayload {}

export interface LobbyLeftPayload {
  left: boolean;
}

export interface ReadyUpPayload {
  playerId: PlayerId;
}

export interface ReadyUpResultPayload {
  ready: boolean;
}

export interface ClientDisconnectedPayload {
  reason: string;
}

export interface LobbyStatePayload {
  players: Array<Player>;
  spectators: Array<string>;
  code: LobbyCode;
  songInfo?: SongInfo;
  syncStart?: SyncStart;
}

/** All times are integer microseconds. */
export interface ClockSyncPayload {
  seq: number;
  t0: number;
  synced: boolean;
  rttUs: number;
}

export interface ClockSyncReplyPayload {
  seq: number;
  t0: number;
  t1: number;
  t2: number;
}

export interface SyncReadyPayload {
  prerollUs: number;
}

export interface StartSongPayload {
  start: boolean;
}
