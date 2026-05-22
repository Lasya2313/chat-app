import { useState } from 'react'
import { createRoom } from '../api'
import styles from './RoomList.module.css'

export default function RoomList({ rooms, activeRoom, onSelect, onRoomCreated, username, onLogout }) {
  const [newRoom, setNewRoom] = useState('')
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!newRoom.trim()) return
    setCreating(true)
    setError('')
    try {
      const room = await createRoom(newRoom.trim())
      onRoomCreated(room)
      setNewRoom('')
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to create room')
    } finally {
      setCreating(false)
    }
  }

  const initials = username ? username.slice(0, 2).toUpperCase() : '??'

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <span className={styles.logoIcon}>⬡</span>
        <span className={styles.logoText}>ChatWave</span>
      </div>

      <div className={styles.section}>
        <p className={styles.sectionLabel}>Rooms</p>
        <ul className={styles.roomList}>
          {rooms.map(room => (
            <li key={room.id}>
              <button
                className={`${styles.roomBtn} ${activeRoom?.id === room.id ? styles.active : ''}`}
                onClick={() => onSelect(room)}
              >
                <span className={styles.roomHash}>#</span>
                {room.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <form onSubmit={handleCreate} className={styles.createForm}>
        <input
          className={styles.createInput}
          value={newRoom}
          onChange={e => setNewRoom(e.target.value)}
          placeholder="New room name…"
          maxLength={30}
        />
        <button type="submit" className={styles.createBtn} disabled={creating || !newRoom.trim()}>
          +
        </button>
      </form>
      {error && <p className={styles.createError}>{error}</p>}

      <div className={styles.userBar}>
        <div className={styles.avatar}>{initials}</div>
        <span className={styles.userName}>{username}</span>
        <button className={styles.logoutBtn} onClick={onLogout} title="Sign out">⏻</button>
      </div>
    </aside>
  )
}
