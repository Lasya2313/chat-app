import axios from 'axios'

const BASE_URL = 'http://localhost:8000'

const api = axios.create({ baseURL: BASE_URL })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token')
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

export const signup = (username, password) =>
  api.post('/auth/signup', { username, password })

export const login = async (username, password) => {
  const form = new FormData()
  form.append('username', username)
  form.append('password', password)
  const res = await api.post('/auth/login', form)
  return res.data
}

export const getRooms = () => api.get('/rooms').then(r => r.data)

export const createRoom = (name) =>
  api.post(`/rooms?name=${encodeURIComponent(name)}`).then(r => r.data)

export const getMessages = (roomId) =>
  api.get(`/rooms/${roomId}/messages`).then(r => r.data)

export const createWebSocket = (roomId, token, onMessage) => {
  const ws = new WebSocket(`ws://localhost:8000/ws/${roomId}?token=${token}`)
  ws.onmessage = (e) => onMessage(JSON.parse(e.data))
  return ws
}

export default api
