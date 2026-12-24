import "dotenv/config";
import http from "node:http";
import express from "express";
import cors from "cors";
import { Server as SocketIOServer } from "socket.io";
import healthRouter from "./routes/health.js";

const app = express();
const server = http.createServer(app);

const clientOrigin = process.env.CLIENT_ORIGIN || "http://localhost:5173";

const io = new SocketIOServer(server, {
  cors: {
    origin: clientOrigin,
    methods: ["GET", "POST"],
  },
});

app.use(cors({ origin: clientOrigin }));
app.use(express.json());

app.use("/api/health", healthRouter);

io.on("connection", (socket) => {
  socket.on("disconnect", () => {});
});

const port = Number(process.env.PORT) || 5000;
server.listen(port, () => {
  console.log(`AegisRelief API listening on http://localhost:${port}`);
});
