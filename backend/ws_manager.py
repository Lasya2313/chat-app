from typing import Dict, List
from fastapi import WebSocket
import json


class ConnectionManager:
    def __init__(self):
        # room_id -> list of (websocket, username)
        self.rooms: Dict[int, List[tuple]] = {}

    def _ensure_room(self, room_id: int):
        if room_id not in self.rooms:
            self.rooms[room_id] = []

    async def connect(self, websocket: WebSocket, room_id: int, username: str):
        await websocket.accept()
        self._ensure_room(room_id)
        self.rooms[room_id].append((websocket, username))

    def disconnect(self, websocket: WebSocket, room_id: int):
        if room_id in self.rooms:
            self.rooms[room_id] = [
                (ws, user) for ws, user in self.rooms[room_id] if ws != websocket
            ]

    async def broadcast(self, room_id: int, message: dict):
        if room_id not in self.rooms:
            return
        dead = []
        for ws, username in self.rooms[room_id]:
            try:
                await ws.send_text(json.dumps(message))
            except Exception:
                dead.append((ws, username))
        for item in dead:
            self.rooms[room_id].remove(item)

    def get_online_users(self, room_id: int) -> List[str]:
        if room_id not in self.rooms:
            return []
        return [username for _, username in self.rooms[room_id]]


manager = ConnectionManager()
