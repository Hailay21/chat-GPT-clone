import { createConversationService, getRecentConversationRows } from "../service/chat.service.js";

export async function createConversationController(req, res, next) {
  try {
    const { Question } = req.body;

    const result = await createConversationService(Question);

    res.status(201).json({
      success: true,
      message: "conversation posted successfully!",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}

export async function getConversationController(req, res, next) {
  try {
    const result = await getRecentConversationRows(100);
    res.status(200).json({
      success: true,
      message: "conversation fetched successfully.",
      data: result,
    });
  } catch (error) {
    next(error);
  }
}
