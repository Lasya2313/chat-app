from fastapi import FastAPI, Depends, HTTPException, status, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
import json

from database import get_db, User, Room, Message, init_db, SessionLocal
from auth import (
    verify_password, hash_password, create_access_token,
    get_current_user, get_user_from_token
)
from ws_manager import manager

app = FastAPI(title="Chat App API")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    init_db()


# ---------- Schemas ----------

class UserCreate(BaseModel):
    username: str
    password: str

class UserOut(BaseModel):
    id: int
    username: str
    class Config:
        from_attributes = True

class RoomOut(BaseModel):
    id: int
    name: str
    class Config:
        from_attributes = True

class MessageOut(BaseModel):
    id: int
    content: str
    timestamp: datetime
    username: str
    room_id: int

class TokenOut(BaseModel):
    access_token: str
    token_type: str
    username: str


# ---------- Auth Routes ----------

@app.post("/auth/signup", response_model=UserOut, status_code=201)
def signup(data: UserCreate, db: Session = Depends(get_db)):
    if db.query(User).filter(User.username == data.username).first():
        raise HTTPException(status_code=400, detail="Username already taken")
    user = User(username=data.username, hashed_password=hash_password(data.password))
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


@app.post("/auth/login", response_model=TokenOut)
def login(form: OAuth2PasswordRequestForm = Depends(), db: Session = Depends(get_db)):
    user = db.query(User).filter(User.username == form.username).first()
    if not user or not verify_password(form.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_access_token({"sub": user.username})
    return {"access_token": token, "token_type": "bearer", "username": user.username}


# ---------- Room Routes ----------

@app.get("/rooms", response_model=List[RoomOut])
def get_rooms(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    return db.query(Room).all()


@app.post("/rooms", response_model=RoomOut, status_code=201)
def create_room(name: str, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    if db.query(Room).filter(Room.name == name).first():
        raise HTTPException(status_code=400, detail="Room already exists")
    room = Room(name=name)
    db.add(room)
    db.commit()
    db.refresh(room)
    return room


# ---------- Message Routes ----------

@app.get("/rooms/{room_id}/messages", response_model=List[MessageOut])
def get_messages(room_id: int, limit: int = 50, db: Session = Depends(get_db),
                 current_user: User = Depends(get_current_user)):
    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        raise HTTPException(status_code=404, detail="Room not found")
    msgs = (db.query(Message)
            .filter(Message.room_id == room_id)
            .order_by(Message.timestamp.desc())
            .limit(limit)
            .all())
    return [
        MessageOut(id=m.id, content=m.content, timestamp=m.timestamp,
                   username=m.author.username, room_id=m.room_id)
        for m in reversed(msgs)
    ]


# ---------- WebSocket ----------

@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: int, token: str):
    db = SessionLocal()
    user = get_user_from_token(token, db)
    if not user:
        await websocket.close(code=4001)
        db.close()
        return

    room = db.query(Room).filter(Room.id == room_id).first()
    if not room:
        await websocket.close(code=4004)
        db.close()
        return

    await manager.connect(websocket, room_id, user.username)

    # Notify room of new user
    await manager.broadcast(room_id, {
        "type": "system",
        "content": f"{user.username} joined the room",
        "timestamp": datetime.utcnow().isoformat(),
    })

    try:
        while True:
            data = await websocket.receive_text()
            payload = json.loads(data)
            content = payload.get("content", "").strip()
            if not content:
                continue

            # Save to DB
            msg = Message(content=content, user_id=user.id, room_id=room_id)
            db.add(msg)
            db.commit()
            db.refresh(msg)

            await manager.broadcast(room_id, {
                "type": "message",
                "id": msg.id,
                "content": content,
                "username": user.username,
                "timestamp": msg.timestamp.isoformat(),
                "room_id": room_id,
            })

    except WebSocketDisconnect:
        manager.disconnect(websocket, room_id)
        await manager.broadcast(room_id, {
            "type": "system",
            "content": f"{user.username} left the room",
            "timestamp": datetime.utcnow().isoformat(),
        })
    finally:
        db.close()


@app.get("/")
def root():
    return {"message": "Chat App API is running"}
