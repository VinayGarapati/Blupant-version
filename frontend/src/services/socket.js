import { io } from 'socket.io-client';
import { useAuthStore } from '../stores/authStore';

let socket = null;

export function connectSocket() {
  const token = useAuthStore.getState().accessToken;
  if (!token) return null;
  if (socket && socket.connected) return socket;

  if (socket) {
    socket.auth = { token };
    socket.connect();
    return socket;
  }

  const apiUrl = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  socket = io(apiUrl || '/', {
    path: '/socket.io',
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnectionAttempts: 10,
  });

  socket.on('connect_error', () => {
    // Polling fallback via TanStack Query remains active
  });

  return socket;
}

export function disconnectSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}

export function getSocket() {
  return socket;
}
