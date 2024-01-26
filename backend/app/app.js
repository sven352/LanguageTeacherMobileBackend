// app.js

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import connectMongoDB from "./db/mongodbConnection.js";
import { Server } from "socket.io";
// Import routes
import healthRoutes from "./api/routes/healthRoutes.js";
import authRoutes from "./api/routes/authRoutes.js";
import userRoutes from "./api/routes/userRoutes.js";
import chatRoutes from "./api/routes/chatRoutes.js";
import settingsRoutes from "./api/routes/settingsRoutes.js";
import chatSocketHandler from "./sockets/chatSocketHandler.js";
import flashCardsRoutes from "./api/routes/flashCardRoutes.js";

dotenv.config();

// create express app
const app = express();

// cors
app.use(cors());

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Setting up routes
app.use("/", healthRoutes); // Adjusted path
app.use("/", authRoutes);
app.use("/", userRoutes);
app.use("/chat", chatRoutes);
app.use("/", settingsRoutes);
app.use("/", flashCardsRoutes);

// Connect to MongoDB
connectMongoDB();

// Error handling and additional middleware

// Start the server on port 8000
const PORT = process.env.PORT;
const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

// socket.io
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});
io.on("connection", (socket) => {
  console.log("a user connected", socket.id);
  chatSocketHandler(socket);
});

export default app;
