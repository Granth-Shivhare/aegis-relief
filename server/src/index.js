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

const port = Number(process.env.PORT) || 5001;
server.on("error", (err) => {
  if (err.code === "EADDRINUSE") {
    console.error(`Port ${port} is already in use. Set a different PORT in server/.env.`);
    process.exit(1);
  }
  throw err;
});
server.listen(port, () => {
  console.log(`AegisRelief API listening on http://localhost:${port}`);
});
