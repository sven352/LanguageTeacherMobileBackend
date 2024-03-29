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
import https from "https"
import fs from "fs"
dotenv.config();

// create express app
const app = express();

// cors
app.use(cors());

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'frontend')))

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

// In Production:
const httpsServer = https.createServer(
  {
    key: fs.readFileSync('/etc/letsencrypt/live/lingolabs.io/privkey.pem'),
    cert: fsreadFileSync('/etc/letsencrypt/live/lingolabs.io/fullchain.pem')
  }, app
)

const io = new Server(httpsServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

httpsServer.listen(PORT, () => {
  console.log(`server started at ${PORT}`)
})

// //For Developement:
// const server = app.listen(PORT, () => {
//   console.log(`Server is running on port ${PORT}`);
// });

// // socket.io
// const io = new Server(server, {
//   cors: {
//     origin: "*",
//     methods: ["GET", "POST"],
//   },
// });





io.on("connection", (socket) => {
  console.log("a user connected", socket.id);
  chatSocketHandler(socket);
});

export default app;
