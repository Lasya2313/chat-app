import { useEffect, useRef } from 'react'
import styles from './MessageBox.module.css'

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
}

export default function MessageBox({ messages, currentUser }) {
  const bottomRef = useRef(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages])

  if (messages.length === 0) {
    return (
      <div className={styles.empty}>
        <span className={styles.emptyIcon}>💬</span>
        <p>No messages yet. Say hello!</p>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      {messages.map((msg, i) => {
        if (msg.type === 'system') {
          return (
            <div key={i} className={styles.system}>
              {msg.content}
            </div>
          )
        }

        const isOwn = msg.username === currentUser
        const showAvatar = i === 0 || messages[i - 1]?.username !== msg.username || messages[i - 1]?.type === 'system'

        return (
          <div key={msg.id ?? i} className={`${styles.message} ${isOwn ? styles.own : ''}`}>
            {!isOwn && (
              <div className={`${styles.avatar} ${showAvatar ? '' : styles.hidden}`}>
                {msg.username.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className={styles.bubble}>
              {!isOwn && showAvatar && (
                <span className={styles.username}>{msg.username}</span>
              )}
              <p className={styles.content}>{msg.content}</p>
              <span className={styles.time}>{formatTime(msg.timestamp)}</span>
            </div>
          </div>
        )
      })}
      <div ref={bottomRef} />
    </div>
  )
}
