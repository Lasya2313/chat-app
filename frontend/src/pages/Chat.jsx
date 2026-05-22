import { useState, useEffect, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { getRooms, getMessages, createWebSocket } from '../api'
import RoomList from '../components/RoomList'
import MessageBox from '../components/MessageBox'
import styles from './Chat.module.css'

export default function Chat() {
  const [rooms, setRooms] = useState([])
  const [activeRoom, setActiveRoom] = useState(null)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(true)
  const wsRef = useRef(null)
  const navigate = useNavigate()

  const username = localStorage.getItem('username') || 'You'
  const token = localStorage.getItem('token')

  useEffect(() => {
    getRooms()
      .then(data => {
        setRooms(data)
        if (data.length > 0) setActiveRoom(data[0])
      })
      .catch(() => logout())
      .finally(() => setLoading(false))
  }, [])

  const connectWs = useCallback((room) => {
    if (wsRef.current) {
      wsRef.current.close()
      wsRef.current = null
    }

    const ws = createWebSocket(room.id, token, (msg) => {
      setMessages(prev => [...prev, msg])
    })

    ws.onclose = () => {}
    ws.onerror = () => {}
    wsRef.current = ws
  }, [token])

  useEffect(() => {
    if (!activeRoom) return

    setMessages([])
    getMessages(activeRoom.id).then(data => setMessages(data))
    connectWs(activeRoom)

    return () => {
      wsRef.current?.close()
    }
  }, [activeRoom, connectWs])

  const sendMessage = (e) => {
    e.preventDefault()
    if (!input.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return
    wsRef.current.send(JSON.stringify({ content: input.trim() }))
    setInput('')
  }

  const logout = () => {
    localStorage.removeItem('token')
    localStorage.removeItem('username')
    navigate('/login')
  }

  const handleRoomCreated = (room) => {
    setRooms(prev => [...prev, room])
    setActiveRoom(room)
  }

  if (loading) {
    return (
      <div className={styles.loadingScreen}>
        <span className={styles.loadingIcon}>⬡</span>
        <p>Connecting…</p>
      </div>
    )
  }

  return (
    <div className={styles.layout}>
      <RoomList
        rooms={rooms}
        activeRoom={activeRoom}
        onSelect={setActiveRoom}
        onRoomCreated={handleRoomCreated}
        username={username}
        onLogout={logout}
      />

      <main className={styles.main}>
        {activeRoom ? (
          <>
            <header className={styles.header}>
              <div className={styles.roomInfo}>
                <span className={styles.roomHash}>#</span>
                <h2 className={styles.roomName}>{activeRoom.name}</h2>
              </div>
            </header>

            <MessageBox messages={messages} currentUser={username} />

            <form onSubmit={sendMessage} className={styles.inputArea}>
              <input
                className={styles.messageInput}
                value={input}
                onChange={e => setInput(e.target.value)}
                placeholder={`Message #${activeRoom.name}`}
                autoFocus
                maxLength={1000}
              />
              <button
                type="submit"
                className={styles.sendBtn}
                disabled={!input.trim()}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <line x1="22" y1="2" x2="11" y2="13"/>
                  <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                </svg>
              </button>
            </form>
          </>
        ) : (
          <div className={styles.noRoom}>
            <span>⬡</span>
            <p>Select a room to start chatting</p>
          </div>
        )}
      </main>
    </div>
  )
}
