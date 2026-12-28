import db from "../../../../db/db.config.js";

import { GoogleGenAI } from "@google/genai";

const GEMINI_MODEL =
  process.env.GEMINI_MODEL ||
  process.env.GEMINI_TEXT_MODEL ||
  "gemini-3.5-flash-lite";

const geminiClient = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const getRecentConversationRows = async (limit = 5) => {
  const normalizedLimit = Number.parseInt(limit, 10);
  const safeLimit =
    Number.isNaN(normalizedLimit) || normalizedLimit <= 0
      ? 20
      : normalizedLimit;
  const [rows] = await db.execute(
    `SELECT id, role, content, created_at 
    FROM conversations 
    ORDER BY id DESC 
    LIMIT ${safeLimit}`,
  );
  return rows.reverse();
};

const generateAssistantAnswer = async ({ historyRows, Question }) => {
  // formattedHistory for gemini startchat
  const formattedHistory = historyRows.map((row) => ({
    role: row.role === "assistant" ? "model" : "user",
    parts: [{ text: row.content }],
  }));

  const chat = geminiClient.chats.create({
    model: GEMINI_MODEL,
    config: {
      maxOutputTokens: 500,
    },
    history: formattedHistory,
  });

  const result = await chat.sendMessage({ message: Question });
  const text = result.text?.trim();

  if (!text) {
    const error = new Error("The assistant did not return a response.");
    error.status = 502;
    throw error;
  }

  return {
    text,
    totalTokens: result.usageMetadata?.totalTokenCount || 0,
  };
};

const getMessageById = async (messageId) => {
  const [rows] = await db.execute(
    `SELECT id, role, content, token_count, created_at FROM conversations WHERE id = ? LIMIT 1`,
    [messageId],
  );
  if (!rows[0]) return null;
  return {
    id: rows[0].id,
    role: rows[0].role,
    content: rows[0].content,
    tokenCount: Number(rows[0].token_count || 0),
    createdAt: rows[0].created_at,
  };
};

export async function createConversationService(Question) {
  try {
    // Validation
    if (typeof Question !== "string" || !Question.trim()) {
      const error = new Error("Question is required");
      error.status = 400;
      throw error;
    }

    const normalizedQuestion = Question.trim();

    // get recent conversation
    const historyRows = await getRecentConversationRows(5);

    const { text, totalTokens } = await generateAssistantAnswer({
      historyRows,
      Question: normalizedQuestion,
    });

    const connection = await db.getConnection();

    let userConversation;
    let assistantConversation;

    try {
      await connection.beginTransaction();

      const [result] = await connection.execute(
        `INSERT INTO conversations (content, role) VALUES (?, "user")`,
        [normalizedQuestion],
      );

      const [createAssistantMessageResult] = await connection.execute(
        `INSERT INTO conversations (role, content, token_count) VALUES (?, ?, ?)`,
        ["assistant", text, totalTokens],
      );

      await connection.commit();

      userConversation = await getMessageById(result.insertId);
      assistantConversation = await getMessageById(
        createAssistantMessageResult.insertId,
      );
    } catch (error) {
      await connection.rollback();
      throw error;
    } finally {
      connection.release();
    }

    return {
      userConversation,
      assistantConversation,
    };
  } catch (error) {
    throw error;
  }
}
