import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AppModule } from '../app.module';
import { LOBBYMAN } from '../types/models.types';
import {
  CreateLobbyData,
  LeaveLobbyPayload,
  LobbyLeftPayload,
  LobbySearchedPayload,
  ResponseStatusPayload,
  EventMessage,
  SearchLobbyPayload,
  SpectateLobbyPayload,
  UpdateMachinePayload,
  SelectSongPayload,
  LobbyStatePayload,
} from './events.types';
import { WebSocket } from 'ws';
import { WsAdapter } from '@nestjs/platform-ws';
import { omit } from 'lodash';

const port = 3001;

describe('EventsGateway', () => {
  let app: INestApplication;
  let client: WebSocket;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    app.useWebSocketAdapter(new WsAdapter(app));
    await app.init();
    await app.listen(port);
  });

  beforeEach(async () => {
    // Clear out data before every test.
    LOBBYMAN.lobbies = {};
    LOBBYMAN.machineConnections = {};
    LOBBYMAN.spectatorConnections = {};

    // Create a new client
    client = new WebSocket('ws://localhost:' + port);
    client.on('error', (error) => {
      console.error('WebSocket Error:', error);
    });
    await new Promise((resolve) => {
      client.on('open', resolve);
    });
  });

  describe('generalLobbyUsage', () => {
    it('createLobby', async () => {
      const create = await send<CreateLobbyData, undefined>(client, {
        event: 'createLobby',
        data: {
          machine: {
            player1: {
              playerId: 'P1',
              profileName: 'teejusb',
              screenName: 'ScreenSelectMusic',
              ready: false,
            },
          },
          password: '',
        },
      });
      expect(create.event).toBe('lobbyState');
      expect(create.data).toHaveProperty('code');

      const search = await send<SearchLobbyPayload, LobbySearchedPayload>(
        client,
        {
          event: 'searchLobby',
          data: {},
        },
      );
      expect(search.event).toBe('lobbySearched');
      expect(search.data.lobbies.length).toBe(1);
      const code = Object.keys(LOBBYMAN.lobbies)[0];

      expect(search.data.lobbies[0].code).toBe(code);
      expect(search.data.lobbies[0].playerCount).toBe(1);
      expect(search.data.lobbies[0].spectatorCount).toBe(0);

      const spectate = await send<SpectateLobbyPayload, ResponseStatusPayload>(
        client,
        {
          event: 'spectateLobby',
          data: {
            spectator: {
              profileName: 'E.Norma',
            },
            code: search.data.lobbies[0].code,
            password: '',
          },
        },
      );
      expect(spectate.event).toBe('responseStatus');
      expect(spectate.data.message).toBe(
        'Connection is already being used to play in a lobby, cannot spectate.',
      ); // Spectate should fail as a player can't also be a spectator.

      const client2 = new WebSocket('ws://localhost:' + port);
      await new Promise((resolve) => {
        client2.on('open', resolve);
      });

      const spectate2 = await send<SpectateLobbyPayload, LobbyStatePayload>(
        client2,
        {
          event: 'spectateLobby',
          data: {
            spectator: {
              profileName: 'Brat',
            },
            code: search.data.lobbies[0].code,
            password: '',
          },
        },
      );
      expect(spectate2.event).toBe('lobbyState');
      expect(spectate2.data.spectators.length).toBe(1); // socket2 is a different connection, so we can spectate now.
      expect(spectate2.data.spectators[0]).toBe('Brat');

      const search2 = await send<SearchLobbyPayload, LobbySearchedPayload>(
        client,
        {
          event: 'searchLobby',
          data: {},
        },
      );
      expect(search2.event).toBe('lobbySearched');
      expect(search2.data.lobbies.length).toBe(1);
      expect(search2.data.lobbies[0].code).toBe(code);
      expect(search2.data.lobbies[0].playerCount).toBe(1);
      expect(search2.data.lobbies[0].spectatorCount).toBe(1);

      const leave = await send<LeaveLobbyPayload, LobbyLeftPayload>(client, {
        event: 'leaveLobby',
        data: {},
      });
      expect(leave.event).toBe('lobbyLeft');
      expect(leave.data.left).toBeTruthy();

      const search3 = await send<SearchLobbyPayload, LobbySearchedPayload>(
        client,
        {
          event: 'searchLobby',
          data: {},
        },
      );
      expect(search3.event).toBe('lobbySearched');
      expect(search3.data.lobbies.length).toBe(0);

      client2.close();
    });

    it('updateMachine', async () => {
      await send<CreateLobbyData, undefined>(client, {
        event: 'createLobby',
        data: {
          machine: {
            player1: {
              playerId: 'P1',
              profileName: 'teejusb',
              screenName: 'ScreenSelectMusic',
              ready: false,
            },
          },
          password: '',
        },
      });
      const update1: UpdateMachinePayload = {
        machine: {
          player1: {
            playerId: 'P1',
            profileName: 'teejusb',
            screenName: 'ScreenGameplay',
            ready: false,
            score: 0.99,
            songProgression: {
              currentTime: 1,
              totalTime: 2,
            },
          },
          player2: {
            playerId: 'P2',
            profileName: 'Moistbruh',
            screenName: 'ScreenGameplay',
            ready: false,
            score: 0.99,
          },
        },
      };
      await send<UpdateMachinePayload, ResponseStatusPayload>(client, {
        event: 'updateMachine',
        data: update1,
      });
      const lobby = Object.values(LOBBYMAN.lobbies)[0];
      const machine = Object.values(lobby.machines)[0];
      expect(omit(machine, 'socketId')).toEqual(update1.machine);

      const update1b: UpdateMachinePayload = {
        machine: {
          player1: {
            playerId: 'P1',
            profileName: 'teejusb',
            screenName: 'ScreenGameplay',
            ready: false,
            score: 0.99,
          },
        },
      };
      await send<UpdateMachinePayload, ResponseStatusPayload>(client, {
        event: 'updateMachine',
        data: update1b,
      });

      expect(machine.player1).toBeDefined();
      expect(machine.player2).toBeUndefined();

      // If one player goes back to SongSelect (I know, technically not possible for a single machine)
      // The songInfo/scores should persist
      const update2: UpdateMachinePayload = {
        machine: {
          player1: {
            playerId: 'P1',
            profileName: 'teejusb',
            screenName: 'ScreenSelectMusic',
            ready: false,
          },
          player2: {
            playerId: 'P2',
            profileName: 'Moistbruh',
            screenName: 'ScreenGameplay',
            ready: false,
            score: 0.99,
          },
        },
      };
      await send<UpdateMachinePayload, ResponseStatusPayload>(client, {
        event: 'updateMachine',
        data: update2,
      });

      expect(machine.player1).toBeDefined();
      expect(machine.player1?.screenName).toEqual('ScreenSelectMusic');
      expect(machine.player1?.score).toBeDefined();
      expect(machine.player1?.songProgression).toBeDefined();

      // Now we go back to select music, it should wipe songInfo/scores
      const update3: UpdateMachinePayload = {
        machine: {
          player1: {
            playerId: 'P1',
            profileName: 'teejusb',
            screenName: 'ScreenSelectMusic',
            ready: false,
          },
          player2: {
            playerId: 'P2',
            profileName: 'Moistbruh',
            screenName: 'ScreenSelectMusic',
            ready: false,
          },
        },
      };
      await send<UpdateMachinePayload, ResponseStatusPayload>(client, {
        event: 'updateMachine',
        data: update3,
      });

      expect(machine.player1).toBeDefined();
      expect(machine.player1?.screenName).toEqual('ScreenSelectMusic');
      expect(machine.player1?.score).toBeUndefined();
      expect(machine.player1?.songProgression).toBeUndefined();
    });
  });

  it('selectSong', async () => {
    await send<CreateLobbyData, undefined>(client, {
      event: 'createLobby',
      data: {
        machine: {
          player1: {
            playerId: 'P1',
            profileName: 'teejusb',
            screenName: 'ScreenSelectMusic',
            ready: false,
          },
        },
        password: '',
      },
    });

    // Initially no song
    const [, lobby] = Object.entries(LOBBYMAN.lobbies)[0];
    expect(lobby.songInfo).toBeUndefined();

    const payload: SelectSongPayload = {
      songInfo: {
        songPath: '11 guys/wowie',
        songLength: 42069,
        title: 'WOWIE',
        artist: 'the guys',
      },
    };

    // First song sets song info
    await send<SelectSongPayload, ResponseStatusPayload>(client, {
      event: 'selectSong',
      data: payload,
    });
    expect(lobby.songInfo).toEqual(payload.songInfo);

    // Second one will fail
    payload.songInfo.title = 'Updated';
    const second = await send<SelectSongPayload, ResponseStatusPayload>(
      client,
      {
        event: 'selectSong',
        data: payload,
      },
    );
    expect(second.data.success).toBe(false);
    expect(lobby.songInfo?.title).toEqual('WOWIE');
  });

  describe('syncedStart', () => {
    const machine = (name: string, screenName: any, ready: boolean) => ({
      player1: {
        playerId: 'P1' as const,
        profileName: name,
        screenName,
        ready,
      },
      // Cabinets send null for the unused player slot.
      player2: null as any,
    });
    let other: WebSocket;
    let inbox: any[][];

    beforeEach(async () => {
      other = new WebSocket('ws://localhost:' + port);
      await new Promise((resolve) => other.on('open', resolve));
      inbox = [[], []];
      [client, other].forEach((c, i) =>
        c.on('message', (m) => inbox[i].push(JSON.parse(m.toString()))),
      );
    });

    afterEach(() => {
      other.close();
    });

    const emit = async (c: WebSocket, event: any, data: any) => {
      c.send(JSON.stringify({ event, data }));
      await new Promise((resolve) => setTimeout(resolve, 30));
    };
    const lastState = () =>
      inbox[0].filter((m) => m.event === 'lobbyState').pop().data;
    const sync = (c: WebSocket, rttUs = 1000) =>
      emit(c, 'clockSync', { seq: 1, t0: 5, synced: true, rttUs });
    const join = async () => {
      await emit(client, 'createLobby', {
        machine: machine('a', 'ScreenSelectMusic', false),
        password: '',
      });
      await emit(other, 'joinLobby', {
        machine: machine('b', 'ScreenSelectMusic', false),
        code: Object.keys(LOBBYMAN.lobbies)[0],
        password: '',
      });
    };
    const ready = async (c: WebSocket, name: string, prerollUs?: number) => {
      if (prerollUs !== undefined) {
        await emit(c, 'syncReady', { prerollUs });
      }
      await emit(c, 'updateMachine', {
        machine: machine(name, 'ScreenGameplay', true),
      });
    };

    it('answers clock probes', async () => {
      await sync(client);
      const reply = inbox[0].pop();
      expect(reply.event).toBe('clockSync');
      expect(reply.data).toMatchObject({ seq: 1, t0: 5 });
      expect(reply.data.t2).toBeGreaterThanOrEqual(reply.data.t1);
    });

    it('schedules once, keeps it, and drops it', async () => {
      await sync(client);
      await sync(other, 400_000);
      await join();
      await ready(client, 'a', 2_000_000);
      expect(lastState().syncStart).toBeUndefined();
      const before = Number(process.hrtime.bigint() / BigInt(1000));
      await ready(other, 'b', 4_000_000);
      const start = lastState().syncStart;
      // margin = 250ms + 2 * 400ms, plus the longest preroll
      expect(start.songZeroAtUs - before).toBeGreaterThanOrEqual(5_050_000);
      expect(start.songZeroAtUs - before).toBeLessThan(5_150_000);

      await ready(client, 'a');
      expect(lastState().syncStart).toEqual(start);

      await emit(other, 'updateMachine', {
        machine: machine('b', 'ScreenEvaluationStage', false),
      });
      expect(lastState().syncStart).toBeUndefined();
    });

    it('does not schedule for a mixed lobby', async () => {
      await sync(client);
      await join();
      await ready(client, 'a', 2_000_000);
      await ready(other, 'b');
      expect(lastState().syncStart).toBeUndefined();
    });

    it('schedules when an unready machine leaves', async () => {
      await sync(client);
      await join();
      await ready(client, 'a', 2_000_000);
      await emit(other, 'leaveLobby', {});
      expect(lastState().syncStart).toBeDefined();
    });
  });

  afterEach(() => {
    client.close();
  });

  afterAll(async () => {
    await app.close();
  });
});

function send<T, R>(
  client: WebSocket,
  message: EventMessage<T>,
): Promise<EventMessage<R>> {
  return new Promise((resolve) => {
    client.on('message', (response: EventMessage) => {
      resolve(JSON.parse(response.toString()));
    });
    client.send(JSON.stringify(message));
  });
}
