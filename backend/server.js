import "dotenv/config";
import http from "http";
import { Server } from "socket.io";
import app from "./app.js";
import { connectDB } from "./config/db.js";
import { registerGameSocket, restoreGameTimers } from "./sockets/gameSocket.js";

const PORT = process.env.PORT || 5000;
if (!process.env.JWT_SECRET) throw new Error("JWT_SECRET is required");
await connectDB();
const server = http.createServer(app);
const io = new Server(server, { cors: { origin: process.env.CLIENT_URL?.split(",") || "http://localhost:5173" } });
app.set("io", io);
registerGameSocket(io);
await restoreGameTimers(io);
server.listen(PORT, () => console.log(`QuizCraft API listening on ${PORT}`));
