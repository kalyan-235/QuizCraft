import { io } from "socket.io-client";
export function createSocket() {
  return io(import.meta.env.VITE_SOCKET_URL || "http://localhost:5000", {
    autoConnect: true,
    auth: { token: localStorage.getItem("quizcraft_token") || "" }
  });
}
