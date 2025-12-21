// app.js

import express from "express";
import cors from "cors";
import passport from "passport";
import session from "express-session";
import dotenv from "dotenv";
import helmet from "helmet";
import connectMongoDB from "./db/mongodbConnection.js";
import { Server } from "socket.io";
import { verifyTokenSocket } from "./utils/verifyToken.js";

import BotService from "./services/botService.js";

// Import routes
import healthRoutes from "./api/routes/healthRoutes.js";
import authRoutes from "./api/routes/authRoutes.js";
import userRoutes from "./api/routes/userRoutes.js";
import chatRoutes from "./api/routes/chatRoutes.js";
import settingsRoutes from "./api/routes/settingsRoutes.js";
import chatSocketHandler from "./sockets/chatSocketHandler.js";
import flashCardsRoutes from "./api/routes/flashCardRoutes.js";
import translationsRoutes from "./api/routes/translationsRoutes.js";
import "./auth/googleStrategy.js";
import config from "../config/config.js";
import https from "https";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
// import WebSocket from "ws";
dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// create express app
const app = express();

// Security: Helmet for various HTTP headers
app.use(helmet({
  hsts: {
    maxAge: 31536000,
    includeSubDomains: true,
    preload: true
  },
  contentSecurityPolicy: false // Disable CSP for now, enable later if needed
}));

// Security: HTTPS enforcement in production
if (process.env.NODE_ENV === 'production') {
  app.use((req, res, next) => {
    if (req.header('x-forwarded-proto') !== 'https') {
      return res.redirect(`https://${req.header('host')}${req.url}`);
    }
    next();
  });
}

// Security: CORS with origin restriction
app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl requests)
    if (!origin) return callback(null, true);
    
    const allowedOrigins = config.getAllowedOrigins();
    if (allowedOrigins.indexOf(origin) === -1) {
      const msg = 'The CORS policy for this site does not allow access from the specified Origin.';
      return callback(new Error(msg), false);
    }
    return callback(null, true);
  },
  credentials: true
}));

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
// app.use(session({ secret: "secret", resave: false, saveUninitialized: true}))
app.use(passport.initialize());
// app.use(passport.session());

// Setting up routes
app.use("/", healthRoutes); // Adjusted path
app.use("/", authRoutes);
app.use("/", userRoutes);
app.use("/chat", chatRoutes);
app.use("/", settingsRoutes);
app.use("/", flashCardsRoutes);
app.use("/", translationsRoutes);

// in production
// app.use(express.static(path.join(__dirname,'..', '..', 'frontend', 'dist')))
// console.log(path.join(__dirname,'..', '..', 'frontend', 'dist'))
// app.get('*', (req, res) => {
//   res.sendFile(path.join(__dirname,'..', '..', 'frontend', 'dist', 'index.html'));
// });


// Connect to MongoDB
connectMongoDB();

// Error handling and additional middleware

// Start the server on port 8000
const PORT = process.env.PORT;

// In Production:
// const httpsServer = https.createServer(
//  {
//    key: fs.readFileSync('/etc/letsencrypt/live/lingolabs.io/privkey.pem'),
//    cert: fs.readFileSync('/etc/letsencrypt/live/lingolabs.io/fullchain.pem')
//  }, app
//)

//const io = new Server(httpsServer, {
//	// wsEngine: WebSocket.Server
//  cors: {
//    origin: "*",
//    methods: ["GET", "POST"],
//  },
//});

//httpsServer.listen(PORT, '::', () => {
//  console.log(`server started at ${PORT}`)
//})

// //For Developement:
const server = app.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});

// socket.io
const io = new Server(server, {
  connectionStateRecovery: {}, // TODO: use different approach to recover connection state as this is not alwys scalable
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});



// io.use(verifyTokenSocket);
io.on("connection", (socket) => {
  console.log("a user connected", socket.id);
  socket.botService = new BotService();
  chatSocketHandler(socket);
});

export default app;
