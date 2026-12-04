import { Server } from "socket.io";
import RefreshSession from "../models/refresh-session.model.js";
import User from "../models/user.model.js";
import { verifyAccessToken } from "../utils/token.util.js";
import { env } from "../config/env.js";

let io;

export function initializeSocketServer(httpServer) {
  const allowedOrigins = new Set([
    env.FRONTEND_URL,
    ...(env.NODE_ENV === "development"
      ? ["http://localhost:5173", "http://127.0.0.1:5173"]
      : []),
  ]);

  io = new Server(httpServer, {
    cors: {
      origin(origin, callback) {
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error("Origin not allowed"));
      },
      credentials: true,
    },
  });

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (typeof token !== "string" || !token) {
        return next(new Error("Authentication required"));
      }

      const payload = verifyAccessToken(token);

      if (typeof payload.sub !== "string" || typeof payload.sid !== "string") {
        return next(new Error("Invalid access token"));
      }

      const [session, user] = await Promise.all([
        RefreshSession.findOne({
          _id: payload.sid,
          user: payload.sub,
          revokedAt: null,
          expiresAt: { $gt: new Date() },
        }).select("_id"),

        User.findOne({
          _id: payload.sub,
          status: "active",
        }).select("_id"),
      ]);

      if (!session || !user) {
        return next(new Error("Session expired"));
      }

      socket.data.userId = user._id.toString();

      return next();
    } catch {
      return next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.join(`user:${socket.data.userId}`);
  });

  return io;
}

export function emitToUser(userId, event, payload) {
  if (!io) return;

  io.to(`user:${userId}`).emit(event, payload);
}

export function getSocketServer() {
  return io;
}
