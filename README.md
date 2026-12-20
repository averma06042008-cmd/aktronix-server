# AKTRONIX STUDIOS – Multiplayer Server

A starter real-time WebSocket backend for a 2-player online game room.

## Deploy on Render

1. Create a GitHub repository and upload these project files.
2. Sign in to Render and choose **New → Web Service**.
3. Connect the repository.
4. Render should detect `render.yaml`; otherwise set:
   - Build command: `npm install`
   - Start command: `npm start`
5. Deploy. Render will provide an HTTPS URL, for example `https://your-service.onrender.com`.
6. Use the WebSocket version of that URL in your game:
   `wss://your-service.onrender.com`

The example URL above is only a format example. Use the actual URL Render gives you.

## Health check

Open `https://YOUR-SERVICE.onrender.com/health`. A healthy server returns JSON with `"ok": true`.

## WebSocket message examples

Connect to `wss://YOUR-SERVICE.onrender.com`.

Create a room:
```json
{"type":"create_room","player":{"name":"Player 1","character":"wrestler_a"}}
```

Join a room:
```json
{"type":"join_room","roomCode":"ABC123","player":{"name":"Player 2","character":"wrestler_b"}}
```

Send your local player state to the other player:
```json
{"type":"player_state","state":{"x":2.1,"y":0,"rotation":1.2,"animation":"idle"}}
```

Start a match (requires 2 players):
```json
{"type":"start_match"}
```

Leave:
```json
{"type":"leave_room"}
```

## Important integration notes

- This is a starter room/signalling and state-relay server, not a finished authoritative wrestling-game simulation.
- Your game must implement the WebSocket client and send/receive the messages above.
- Do not send trusted damage, score, or winner decisions from clients in a competitive game. Those need server-side game rules and validation.
- Add authentication, rate limits, persistent storage, monitoring, and abuse protection before public production use.
- Free hosting may sleep or have usage limits, so it may not be suitable for low-latency competitive matches.
