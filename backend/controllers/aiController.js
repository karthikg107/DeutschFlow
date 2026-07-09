import { getOpenAI } from "./../utils/openaiClient.js";

import { handleConversation } from "../services/ai/conversationService.js";
import { handleTranslation } from "../services/ai/translationService.js";
import { handleRoleplayTurn } from "../services/ai/roleplay/roleplayEngine.js";
import { handleTalkWithMia } from "../services/ai/talkWithMiaService.js";

import {
  getMemory,
  addToMemory,
  resetMemoryIfNeeded,
} from "../services/memory/memoryService.js";

export const handleMessage = async (req, res) => {
  try {
    const { message, mode, level } = req.body;

    if (typeof message !== "string" || !message.trim()) {
      return res.status(400).json({ message: "Message is required" });
    }

    if (message.length > 1000) {
      return res.status(400).json({
        message: "Message is too long. Please keep it under 1000 characters.",
      });
    }

    const userId = req.user.id;

    // Reset memory when mode/level changes
    await resetMemoryIfNeeded(userId, mode, level);

    // 🗣️ Conversation
    if (mode === "conversation") {
      const reply = await handleConversation(message, userId, level);
      return res.json({ reply });
    }

    // 🗣️ Talk with Mia
    if (mode === "talkWithMia") {

  const reply =
    await handleTalkWithMia(
      message,
      userId
    );

  return res.json({
    reply
  });

}

    // 🔄 Translation
    if (mode === "translation") {
      const reply = await handleTranslation(message, level);
      return res.json({ reply });
    }

    // 🎭 Roleplay (your new system)
    if (mode === "roleplay") {
  const result = await handleRoleplayTurn({
    userInput: message,
    level
  });

  return res.json({
    reply: result.aiResponse
  });
}

    // ✍️ Correction (fallback to OpenAI)
    if (mode === "correction") {
      const openai = getOpenAI();
      const chatHistory = await getMemory(userId, mode);

      const systemPrompt = `
You are a German tutor.

Task:
- Correct the sentence
- Explain simply
- Give one example

Format:
Correct: ...
Why: ...
Example: ...
`;

      await addToMemory(userId, mode, "user", message);

      const completion = await openai.chat.completions.create({
        model: "gpt-4.1-mini",
        messages: [
          { role: "system", content: systemPrompt },
          ...chatHistory,
        ],
        temperature: 0.5,
        max_tokens: 400,
      });

      const reply =
        completion.choices?.[0]?.message?.content ||
        "Error generating response";

      await addToMemory(userId, mode, "assistant", reply);

      return res.json({ reply });
    }

    // ❗ fallback safety
    return res.status(400).json({ error: "Invalid mode" });

  } catch (error) {
    console.error("❌ CONTROLLER ERROR:");
    console.error(error);
    console.error(error.stack);

    res.status(500).json({
      message: "Something went wrong. Please try again.",
    });
  }
};