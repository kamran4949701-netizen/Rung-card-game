import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getApp, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { WebSocket, WebSocketServer } from 'ws';
import {
  applyTrumpSelection,
  chooseBotCard,
  chooseBotTrump,
  clearRoomTimers,
  createTableRoom,
  dealFirstFiveCards,
  fillEmptySeatsWithBots,
  playCardMove,
  resolveCompletedTrick,
  toClientTableState,
  toLobbySummary,
  type TableRoom,
} from './server/rungEngine.ts';
import type { GameMode, Suit } from './src/types/game.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const IS_PROD = process.env.NODE_ENV === 'production';

// Load Firebase projectId to verify client ID tokens without requiring IAM
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
  projectId: string;
};

const adminApp = getApps().length
  ? getApp()
  : initializeApp({ projectId: firebaseConfig.projectId });
const adminAuth = getAuth(adminApp);

interface ClientSession {
  ws: WebSocket;
  uid: string | null;
  displayName: string;
  country: string;
  emailVerified: boolean;
  activeTableId: string | null;
}

const clients = new Set<ClientSession>();
const rooms = new Map<string, TableRoom>();

function seedInitialTables() {
  const defaults: Array<{
    id: string;
    name: string;
    mode: GameMode;
    stake: number;
    region: string;
  }> = [
    {
      id: 'global_practice_1',
      name: 'Global Practice Baize',
      mode: 'single_sir',
      stake: 0,
      region: 'Worldwide',
    },
    {
      id: 'lahore_diwan_100',
      name: 'Lahore Diwan Club',
      mode: 'double_sir',
      stake: 100,
      region: 'Pakistan',
    },
    {
      id: 'dubai_majlis_250',
      name: 'Dubai Majlis Stakes',
      mode: 'single_sir',
      stake: 250,
      region: 'UAE & Gulf',
    },
    {
      id: 'london_royal_500',
      name: 'London Royal Court',
      mode: 'double_sir',
      stake: 500,
      region: 'United Kingdom',
    },
  ];

  for (const cfg of defaults) {
    rooms.set(
      cfg.id,
      createTableRoom({
        id: cfg.id,
        name: cfg.name,
        mode: cfg.mode,
        stake: cfg.stake,
        region: cfg.region,
        isPrivate: false,
        hostUid: 'system',
        hostName: 'Club Host',
        isSeeded: true,
      })
    );
  }
}

seedInitialTables();

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastLobby(): void {
  const publicTables = Array.from(rooms.values())
    .filter((r) => !r.isPrivate || r.seats.some((s) => s.uid && !s.isBot))
    .map(toLobbySummary);

  for (const client of clients) {
    sendJson(client.ws, {
      type: 'lobby_state',
      tables: publicTables,
      onlinePlayers: Array.from(clients).filter((c) => c.uid !== null).length,
    });
  }
}

function broadcastRoom(room: TableRoom): void {
  for (const client of clients) {
    if (client.activeTableId === room.id) {
      sendJson(client.ws, {
        type: 'table_state',
        table: toClientTableState(room, client.uid),
      });
    }
  }
  broadcastLobby();
}

function scheduleRoomAutomation(room: TableRoom): void {
  if (room.phase === 'trick_pause') {
    if (room.trickPauseTimer) return;
    room.trickPauseTimer = setTimeout(() => {
      room.trickPauseTimer = null;
      resolveCompletedTrick(room);
      broadcastRoom(room);
      if (room.phase === 'hand_over') {
        sendJsonToRoomMatchResult(room);
      } else {
        scheduleRoomAutomation(room);
      }
    }, 1050);
    return;
  }

  if (room.phase === 'trump_selection') {
    const callerSeat = room.seats[room.trumpCallerSeat];
    if (callerSeat.isBot) {
      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        if (room.phase !== 'trump_selection') return;
        const suit = chooseBotTrump(room.hands[room.trumpCallerSeat]);
        applyTrumpSelection(room, room.trumpCallerSeat, suit);
        broadcastRoom(room);
        scheduleRoomAutomation(room);
      }, 750);
    }
    return;
  }

  if (room.phase === 'playing') {
    const turnSeat = room.seats[room.currentTurnSeat];
    if (turnSeat.isBot) {
      if (room.botTimer) clearTimeout(room.botTimer);
      room.botTimer = setTimeout(() => {
        room.botTimer = null;
        if (room.phase !== 'playing') return;
        const chosen = chooseBotCard(room, room.currentTurnSeat);
        const res = playCardMove(room, room.currentTurnSeat, chosen.id);
        if (res.ok) {
          broadcastRoom(room);
          scheduleRoomAutomation(room);
        }
      }, 650);
    }
  }
}

function sendJsonToRoomMatchResult(room: TableRoom): void {
  for (const client of clients) {
    if (client.activeTableId === room.id && client.uid) {
      const seat = room.seats.find((s) => s.uid === client.uid);
      if (seat && !seat.isBot) {
        const won = seat.team === room.winnerTeam;
        sendJson(client.ws, {
          type: 'match_settlement',
          matchId: room.matchId,
          tableId: room.id,
          tableName: room.name,
          mode: room.mode,
          stake: room.stake,
          won,
          payout: won && room.stake > 0 ? room.stake * 2 : 0,
          winnerTeam: room.winnerTeam,
          winReason: room.winReason,
        });
      }
    }
  }
}

function beginMatch(room: TableRoom): void {
  if (room.stake === 0) {
    for (const seat of room.seats) {
      seat.stakeCommitted = true;
    }
    dealFirstFiveCards(room);
    broadcastRoom(room);
    scheduleRoomAutomation(room);
    return;
  }

  // Paid bet table: request atomic stake deductions from all seated human players
  room.phase = 'collecting_stakes';
  for (const seat of room.seats) {
    seat.stakeCommitted = seat.isBot;
  }
  broadcastRoom(room);

  for (const client of clients) {
    if (client.activeTableId === room.id && client.uid) {
      const seat = room.seats.find((s) => s.uid === client.uid);
      if (seat && !seat.isBot) {
        sendJson(client.ws, {
          type: 'stake_required',
          matchId: room.matchId,
          tableId: room.id,
          tableName: room.name,
          mode: room.mode,
          stake: room.stake,
        });
      }
    }
  }
}

function leaveCurrentTable(session: ClientSession): void {
  if (!session.activeTableId) return;
  const room = rooms.get(session.activeTableId);
  session.activeTableId = null;
  if (!room) return;

  if (session.uid) {
    const seat = room.seats.find((s) => s.uid === session.uid);
    if (seat) {
      if (room.phase === 'waiting' || room.phase === 'hand_over') {
        seat.uid = null;
        seat.displayName = null;
        seat.country = null;
        seat.isBot = false;
        seat.connected = false;
        seat.stakeCommitted = false;
      } else {
        // Mid-match disconnect: convert seat temporarily to bot so other 3 players aren't stuck
        seat.connected = false;
        seat.isBot = true;
        seat.displayName = `${seat.displayName || 'Player'} (Auto)`;
        scheduleRoomAutomation(room);
      }
    }

    // Reset empty seeded rooms or remove empty custom rooms
    const anyHuman = room.seats.some((s) => s.uid !== null && !s.isBot);
    if (!anyHuman) {
      clearRoomTimers(room);
      if (room.isSeeded) {
        const fresh = createTableRoom({
          id: room.id,
          name: room.name,
          mode: room.mode,
          stake: room.stake,
          region: room.region,
          isPrivate: false,
          hostUid: 'system',
          hostName: 'Club Host',
          isSeeded: true,
        });
        rooms.set(room.id, fresh);
      } else {
        rooms.delete(room.id);
      }
    } else {
      broadcastRoom(room);
    }
  }
  broadcastLobby();
}

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, tables: rooms.size });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    const session: ClientSession = {
      ws,
      uid: null,
      displayName: 'Guest',
      country: 'Worldwide',
      emailVerified: false,
      activeTableId: null,
    };
    clients.add(session);

    sendJson(ws, {
      type: 'lobby_state',
      tables: Array.from(rooms.values())
        .filter((r) => !r.isPrivate)
        .map(toLobbySummary),
      onlinePlayers: Array.from(clients).filter((c) => c.uid !== null).length,
    });

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'auth') {
        const idToken = typeof msg.idToken === 'string' ? msg.idToken : '';
        if (!idToken) {
          session.uid = null;
          sendJson(ws, { type: 'auth_ok', uid: null });
          broadcastLobby();
          return;
        }
        try {
          const decoded = await adminAuth.verifyIdToken(idToken);
          session.uid = decoded.uid;
          session.emailVerified = Boolean(decoded.email_verified);
          session.displayName =
            typeof msg.displayName === 'string' && msg.displayName.trim().length >= 2
              ? msg.displayName.trim().slice(0, 40)
              : decoded.name || 'Player';
          session.country =
            typeof msg.country === 'string' && msg.country.trim().length >= 2
              ? msg.country.trim().slice(0, 48)
              : 'Worldwide';

          sendJson(ws, {
            type: 'auth_ok',
            uid: session.uid,
            emailVerified: session.emailVerified,
          });
          broadcastLobby();

          // Re-sync active table if reconnecting
          if (session.activeTableId) {
            const room = rooms.get(session.activeTableId);
            if (room) {
              const seat = room.seats.find((s) => s.uid === session.uid);
              if (seat) {
                seat.connected = true;
                seat.isBot = false;
              }
              broadcastRoom(room);
            }
          }
        } catch {
          sendJson(ws, { type: 'error', message: 'Authentication verification failed.' });
        }
        return;
      }

      if (!session.uid) {
        sendJson(ws, { type: 'error', message: 'Please sign in to join or play at tables.' });
        return;
      }

      if (type === 'create_table') {
        const name = String(msg.name || '').trim().slice(0, 50) || `${session.displayName}'s Table`;
        const mode: GameMode = msg.mode === 'double_sir' ? 'double_sir' : 'single_sir';
        const allowedStakes = [0, 100, 250, 500, 1000, 2500];
        const stake = allowedStakes.includes(Number(msg.stake)) ? Number(msg.stake) : 0;
        const region = String(msg.region || session.country || 'Worldwide').slice(0, 48);
        const isPrivate = Boolean(msg.isPrivate);

        if (stake > 0 && !session.emailVerified) {
          sendJson(ws, {
            type: 'error',
            message: 'Verify your email address (or sign in with Google) to play Coin Bet tables.',
          });
          return;
        }

        leaveCurrentTable(session);

        const tableId = `tbl_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
        const room = createTableRoom({
          id: tableId,
          name,
          mode,
          stake,
          region,
          isPrivate,
          hostUid: session.uid,
          hostName: session.displayName,
        });
        room.seats[0] = {
          seatIndex: 0,
          team: 'A',
          uid: session.uid,
          displayName: session.displayName,
          country: session.country,
          isBot: false,
          connected: true,
          stakeCommitted: stake === 0,
        };
        rooms.set(tableId, room);
        session.activeTableId = tableId;
        broadcastRoom(room);
        return;
      }

      if (type === 'join_by_code') {
        const code = String(msg.roomCode || '').trim().toUpperCase();
        const target = Array.from(rooms.values()).find((r) => r.roomCode === code);
        if (!target) {
          sendJson(ws, { type: 'error', message: 'No table found with that room code.' });
          return;
        }
        msg.tableId = target.id;
        // Fall through into join_table logic
      }

      if (type === 'join_table' || type === 'join_by_code') {
        const tableId = String(msg.tableId || '');
        const room = rooms.get(tableId);
        if (!room) {
          sendJson(ws, { type: 'error', message: 'Table no longer exists.' });
          return;
        }

        if (room.stake > 0 && !session.emailVerified) {
          sendJson(ws, {
            type: 'error',
            message: 'Verify your email address (or sign in with Google) to join Coin Bet tables.',
          });
          return;
        }

        const existingSeat = room.seats.find((s) => s.uid === session.uid);
        if (existingSeat) {
          session.activeTableId = room.id;
          existingSeat.connected = true;
          existingSeat.isBot = false;
          broadcastRoom(room);
          return;
        }

        const preferredSeat = typeof msg.seatIndex === 'number' ? msg.seatIndex : -1;
        let openSeat =
          preferredSeat >= 0 && preferredSeat < 4 && !room.seats[preferredSeat].uid
            ? room.seats[preferredSeat]
            : room.seats.find((s) => !s.uid);

        if (!openSeat && room.phase === 'waiting') {
          openSeat = room.seats.find((s) => s.isBot);
        }

        if (!openSeat) {
          sendJson(ws, { type: 'error', message: 'All 4 seats at this table are occupied.' });
          return;
        }

        leaveCurrentTable(session);

        if (room.hostUid === 'system') {
          room.hostUid = session.uid;
          room.hostName = session.displayName;
        }

        openSeat.uid = session.uid;
        openSeat.displayName = session.displayName;
        openSeat.country = session.country;
        openSeat.isBot = false;
        openSeat.connected = true;
        openSeat.stakeCommitted = room.stake === 0;
        session.activeTableId = room.id;

        broadcastRoom(room);

        // Auto-start if 4 human seats are now filled in waiting phase
        if (room.phase === 'waiting' && room.seats.every((s) => s.uid !== null)) {
          beginMatch(room);
        }
        return;
      }

      if (type === 'leave_table') {
        leaveCurrentTable(session);
        return;
      }

      const room = session.activeTableId ? rooms.get(session.activeTableId) : undefined;
      if (!room) return;

      if (type === 'start_with_bots') {
        if (room.phase !== 'waiting' && room.phase !== 'hand_over') return;
        if (room.hostUid !== session.uid && room.seats[0].uid !== session.uid) {
          sendJson(ws, { type: 'error', message: 'Only the table host can start with bots.' });
          return;
        }
        if (room.phase === 'hand_over') {
          room.dealerSeat = (room.dealerSeat + 1) % 4;
          // Clear old bots before refilling if needed
          for (const s of room.seats) {
            if (!s.uid) {
              s.stakeCommitted = false;
            }
          }
        }
        fillEmptySeatsWithBots(room);
        beginMatch(room);
        return;
      }

      if (type === 'play_again') {
        if (room.phase !== 'hand_over') return;
        room.dealerSeat = (room.dealerSeat + 1) % 4;
        beginMatch(room);
        return;
      }

      if (type === 'stake_committed') {
        if (room.phase !== 'collecting_stakes') return;
        const seat = room.seats.find((s) => s.uid === session.uid);
        if (!seat) return;
        seat.stakeCommitted = true;
        broadcastRoom(room);

        if (room.seats.every((s) => s.stakeCommitted)) {
          dealFirstFiveCards(room);
          broadcastRoom(room);
          scheduleRoomAutomation(room);
        }
        return;
      }

      if (type === 'stake_failed') {
        if (room.phase === 'collecting_stakes') {
          room.phase = 'waiting';
          for (const s of room.seats) {
            if (!s.isBot) s.stakeCommitted = false;
          }
          broadcastRoom(room);
        }
        return;
      }

      if (type === 'select_trump') {
        const seat = room.seats.find((s) => s.uid === session.uid);
        if (!seat) return;
        const suit = msg.suit as Suit;
        if (!['spades', 'hearts', 'diamonds', 'clubs'].includes(suit)) return;
        const res = applyTrumpSelection(room, seat.seatIndex, suit);
        if (!res.ok) {
          sendJson(ws, { type: 'error', message: res.error });
          return;
        }
        broadcastRoom(room);
        scheduleRoomAutomation(room);
        return;
      }

      if (type === 'play_card') {
        const seat = room.seats.find((s) => s.uid === session.uid);
        if (!seat) return;
        const cardId = String(msg.cardId || '');
        const res = playCardMove(room, seat.seatIndex, cardId);
        if (!res.ok) {
          sendJson(ws, { type: 'error', message: res.error });
          return;
        }
        broadcastRoom(room);
        scheduleRoomAutomation(room);
        return;
      }

      if (type === 'table_chat') {
        const text = String(msg.text || '').trim().slice(0, 140);
        if (!text) return;
        room.chatMessages.push({
          id: `chat_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          senderName: session.displayName,
          country: session.country,
          text,
          createdAt: Date.now(),
        });
        if (room.chatMessages.length > 30) {
          room.chatMessages.shift();
        }
        broadcastRoom(room);
      }
    });

    ws.on('close', () => {
      leaveCurrentTable(session);
      clients.delete(session);
      broadcastLobby();
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Rung Royal server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
