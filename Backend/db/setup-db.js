import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mysql from "mysql2/promise";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dbName = process.env.DB_DATABASE || process.env.DB_NAME || "chatgpt_clone";

const connection = await mysql.createConnection({
  host: process.env.DB_HOST || "127.0.0.1",
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || process.env.DB_PASS,
  port: Number(process.env.DB_PORT) || 3306,
  multipleStatements: true,
});

try {
  await connection.query(
    `CREATE DATABASE IF NOT EXISTS \`${dbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
  );
  await connection.query(`USE \`${dbName}\``);

  const schema = fs.readFileSync(path.join(__dirname, "schema.sql"), "utf8");
  const tableSql = schema
    .split(";")
    .map((statement) => statement.trim())
    .filter(
      (statement) =>
        statement &&
        !statement.toUpperCase().startsWith("CREATE DATABASE") &&
        !statement.toUpperCase().startsWith("USE "),
    )
    .join(";\n");

  if (tableSql) {
    await connection.query(tableSql);
  }

  console.log(`Database "${dbName}" is ready.`);
} finally {
  await connection.end();
}
