import { io } from 'socket.io-client';
import { getAuthToken } from '../utils/authStorage';

const SOCKET_URL = import.meta.env.VITE_API_URL || window.location.origin;

let socketInstance = null;
let lastToken = null;

export const getSocket = () => {
  const token = getAuthToken();
  if (socketInstance && lastToken === token) {
    return socketInstance;
  }

  if (socketInstance) {
    socketInstance.disconnect();
  }

  lastToken = token;
  socketInstance = io(SOCKET_URL, {
    auth: { token },
    transports: ['websocket', 'polling'],
  });

  return socketInstance;
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
    lastToken = null;
  }
};
