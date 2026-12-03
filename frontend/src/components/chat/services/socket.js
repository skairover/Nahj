import { io } from "socket.io-client";

let socket;

export function getSocket() {
  if (!socket) {
    const token = localStorage.getItem("token");

    socket = io(import.meta.env.VITE_API_URL, {
      auth: { token },
    });

    socket.on("connect", () => {
      console.log("[Nahj] Socket connected:", socket.id);
    });

    socket.on("connect_error", (error) => {
      console.error("[Nahj] Socket connection failed:", error.message);
    });
  }

  return socket;
}