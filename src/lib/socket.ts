import { io, Socket } from "socket.io-client";
import { API_BASE } from "./api";

let socketInstance: Socket | null = null;

const isServerlessHost =
  typeof API_BASE === "string" && API_BASE.toLowerCase().includes(".vercel.app");

export const getSocket = (): Socket => {
  const token = typeof window !== "undefined" ? localStorage.getItem("goc_token") : "";

  if (!socketInstance) {
    socketInstance = io(API_BASE, {
      auth: { token },
      // Vercel serverless deployments do not support persistent WebSocket upgrades;
      // keep Socket.IO disabled on vercel.app to prevent infinite reconnect errors
      // while REST endpoints keep chat/notifications working cleanly.
      autoConnect: !isServerlessHost,
      reconnection: !isServerlessHost,
      reconnectionAttempts: isServerlessHost ? 0 : 20,
      reconnectionDelay: 1000,
      transports: ["websocket", "polling"],
    });
  } else {
    if (socketInstance.auth && (socketInstance.auth as any).token !== token) {
      (socketInstance.auth as any).token = token;
    }
    if (!isServerlessHost && !socketInstance.connected) {
      socketInstance.connect();
    }
  }

  return socketInstance;
};

export const reconnectSocket = (): Socket => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
  return getSocket();
};

export const disconnectSocket = () => {
  if (socketInstance) {
    socketInstance.disconnect();
    socketInstance = null;
  }
};
