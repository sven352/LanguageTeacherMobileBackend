import pkg from "pg";
const { Pool } = pkg;
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

// Simulate __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Specify the path to the .env file
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

// console.log("Database Password:", process.env.DB_PASSWORD);

const pool = new Pool({
  user: process.env.DB_USER,
  host: process.env.DB_HOST,
  database: process.env.DB_NAME,
  password: process.env.DB_PASSWORD,
  port: process.env.DB_PORT,
  ssl: {
    rejectUnauthorized: false, // Allow self-signed certificates
  },
});

// console.log("Database Password:", `"${process.env.DB_PASSWORD}"`);

pool.on("connect", () => {
  // console.log("Database Password:", process.env.DB_PASSWORD);
  console.log("Connected to the PostgreSQL database");
});

pool.on("error", (err) => {
  console.error("Error connecting to the database:", err);
});

export default pool;
