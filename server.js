const http = require("http");
const { WebSocketServer, WebSocket } = require("ws");

const PORT = process.env.PORT || 3000;
const MAX_PLAYERS_PER_ROOM = 2;
const rooms = new Map();

const server = http.createServer((req, res) => {
  if (req.url === "/health") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify({
      ok: true,
      service: "AKTRONIX Multiplayer Server",
      rooms: rooms.size
    }));
  }
  res.writeHead(200, { "content-type": "text/plain" });
  res.end("AKTRONIX STUDIOS multiplayer server is running.");
});

const wss = new WebSocketServer({ server });

function send(ws, data) {
  if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(data));
}

function broadcast(room, data, except = null) {
  for (const client of room.players.values()) {
    if (client !== except) send(client, data);
  }
}

function getRoomSummary(room) {
  return {
    roomCode: room.code,
    players: [...room.players.values()].map(p => p.playerInfo),
    playerCount: room.players.size,
    maxPlayers: MAX_PLAYERS_PER_ROOM
  };
}

function leaveRoom(ws) {
  const code = ws.roomCode;
  if (!code) return;
  const room = rooms.get(code);
  ws.roomCode = null;
  if (!room) return;

  room.players.delete(ws.playerId);
  broadcast(room, { type: "player_left", playerId: ws.playerId, room: getRoomSummary(room) });

  if (room.players.size === 0) rooms.delete(code);
  else broadcast(room, { type: "room_update", room: getRoomSummary(room) });
}

function makeCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code;
  do {
    code = Array.from({ length: 6 }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("");
  } while (rooms.has(code));
  return code;
}

wss.on("connection", ws => {
  ws.playerId = cryptoRandomId();
  ws.roomCode = null;
  send(ws, { type: "connected", playerId: ws.playerId, message: "Connected to AKTRONIX server." });

  ws.on("message", raw => {
    let msg;
    try { msg = JSON.parse(raw.toString()); }
    catch { return send(ws, { type: "error", message: "Message must be valid JSON." }); }

    if (!msg || typeof msg.type !== "string") {
      return send(ws, { type: "error", message: "Missing message type." });
    }

    if (msg.type === "create_room") {
      if (ws.roomCode) leaveRoom(ws);
      const code = makeCode();
      const playerInfo = cleanPlayerInfo(msg.player);
      const room = { code, players: new Map(), createdAt: Date.now() };
      room.players.set(ws.playerId, ws);
      ws.playerInfo = playerInfo;
      ws.roomCode = code;
      ws.playerInfo = playerInfo;
      send(ws, { type: "room_created", room: getRoomSummary(room) });
      rooms.set(code, room);
      return;
    }

    if (msg.type === "join_room") {
      const code = String(msg.roomCode || "").trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) return send(ws, { type: "error", message: "Room not found." });
      if (room.players.size >= MAX_PLAYERS_PER_ROOM) {
        return send(ws, { type: "error", message: "Room is full." });
      }
      if (ws.roomCode) leaveRoom(ws);
      ws.playerInfo = cleanPlayerInfo(msg.player);
      ws.roomCode = code;
      room.players.set(ws.playerId, ws);
      broadcast(room, { type: "player_joined", playerId: ws.playerId, player: ws.playerInfo, room: getRoomSummary(room) }, ws);
      send(ws, { type: "room_joined", room: getRoomSummary(room) });
      return;
    }

    if (msg.type === "leave_room") {
      leaveRoom(ws);
      return send(ws, { type: "left_room" });
    }

    if (msg.type === "player_state") {
      const room = rooms.get(ws.roomCode);
      if (!room) return send(ws, { type: "error", message: "Join a room first." });
      // Relay only the sender's state to the other player(s); validate payload size.
      const state = msg.state;
      if (JSON.stringify(state ?? {}).length > 8000) {
        return send(ws, { type: "error", message: "Player state is too large." });
      }
      broadcast(room, { type: "player_state", playerId: ws.playerId, state }, ws);
      return;
    }

    if (msg.type === "start_match") {
      const room = rooms.get(ws.roomCode);
      if (!room) return send(ws, { type: "error", message: "Join a room first." });
      if (room.players.size < 2) return send(ws, { type: "error", message: "Waiting for another player." });
      broadcast(room, { type: "match_start", roomCode: room.code });
      return;
    }

    if (msg.type === "ping") return send(ws, { type: "pong", at: Date.now() });

    send(ws, { type: "error", message: "Unknown message type." });
  });

  ws.on("close", () => leaveRoom(ws));
  ws.on("error", () => leaveRoom(ws));
});

function cleanPlayerInfo(player) {
  return {
    name: String(player?.name || "Player").slice(0, 20),
    character: String(player?.character || "default").slice(0, 40)
  };
}

function cryptoRandomId() {
  return require("crypto").randomBytes(8).toString("hex");
}

server.listen(PORT, () => {
  console.log(`AKTRONIX multiplayer server listening on port ${PORT}`);
});
