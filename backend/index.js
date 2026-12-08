import "dotenv/config";
import dns from "dns";

dns.setDefaultResultOrder("ipv4first");

import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import auth from "./middleware/auth.js";
import path from "path";
import User from "./models/User.js";

import socketHandler from "./socket.js";
import connectDB from "./config/db.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import conversationRoutes from "./routes/conversations.js";
import messageRoutes from "./routes/messages.js";
import uploadRoutes from "./routes/upload.js";
import resourceRoutes from "./routes/resources.js";
import questionRoutes from "./routes/questions.js";
import notificationRoutes from "./routes/notifications.js";
import roomRoutes from "./routes/rooms.js";
import moduleRoutes from "./routes/modules.js";


const app = express();

app.use(cors({
  origin: process.env.CLIENT_URL,
  credentials: true,
}));

app.use(express.json({ limit: "25mb" }));
app.use(express.urlencoded({
  extended: true,
  limit: "25mb",
}));
app.set("trust proxy", 1);
app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/upload", uploadRoutes);
app.use("/api/resources", resourceRoutes);
app.use("/api/questions", questionRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/rooms", roomRoutes);
app.use("/api/modules", moduleRoutes);
app.use("/uploads", express.static(path.join(process.cwd(), "uploads")));

app.get("/", (req, res) => {
  res.send("Server running");
});

const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: process.env.CLIENT_URL,
    credentials: true,
  },
});

socketHandler(io);
app.set("io", io);

connectDB()
  .then(() => {
    const PORT = process.env.PORT || 5000;

    server.listen(PORT, "0.0.0.0", () => {
      console.log(`Server listening on port ${PORT}`);
    });

    User.updateMany(
      { isOnline: true },
      {
        $set: {
          isOnline: false,
          lastSeen: new Date(),
        },
      },
    ).catch((err) => {
      console.error("Failed to clear stale online statuses:", err);
    });
  })
  .catch((err) => {
    console.error("Database connection failed:", err);
    process.exit(1);
  });