import "dotenv/config";
import express from "express";
import db from "./db/db.config.js";
import cors from "cors";
import mainRouter from "./src/api/main.routes.js";
import { errorHandler } from "./src/middleware/error.handler.js";

const app = express();
const port = Number(process.env.PORT) || 5000;

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
        callback(null, true);
        return;
      }
      callback(new Error("Not allowed by CORS"));
    },
  }),
);
app.use(express.json());

app.use("/api", mainRouter);

app.use(errorHandler);

async function ensureConversationsTable() {
  await db.execute(`
    CREATE TABLE IF NOT EXISTS conversations (
      id BIGINT AUTO_INCREMENT PRIMARY KEY,
      role ENUM('user', 'assistant') NOT NULL,
      content TEXT NOT NULL,
      token_count INT UNSIGNED NOT NULL DEFAULT 0,
      created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

async function startServer() {
  try {
    const connection = await db.getConnection();
    connection.release();
    await ensureConversationsTable();
    console.log("Connected to the database successfully.");

    app.listen(port, (err) => {
      if (err) {
        throw err;
      }
      console.log(`Server is running on port http://localhost:${port}`);
    });
  } catch (error) {
    console.error("Error connecting to the database:", error.message);
    process.exit(1);
  }
}

startServer();
