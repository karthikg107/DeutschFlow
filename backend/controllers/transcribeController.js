import { toFile } from "openai";

import { getOpenAI } from "../utils/openaiClient.js";

const EXTENSIONS = {
  "audio/webm": "webm",
  "audio/ogg": "ogg",
  "audio/mp4": "mp4",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

// Turns a short voice recording into text. Used by the speaking pages when the
// browser's own speech recognition is unavailable (Brave, Arc, Firefox, Safari
// with Siri off, ...).
export const transcribeAudio = async (req, res) => {
  try {
    const audio = req.body;
    if (!Buffer.isBuffer(audio) || audio.length === 0) {
      return res.status(400).json({ message: "No audio received." });
    }

    const mimeType = (req.headers["content-type"] || "").split(";")[0].trim();
    const extension = EXTENSIONS[mimeType] || "webm";
    const language = /^[a-z]{2}$/.test(req.query.lang) ? req.query.lang : "de";

    const transcription = await getOpenAI().audio.transcriptions.create({
      file: await toFile(audio, `speech.${extension}`, { type: mimeType || "audio/webm" }),
      model: "whisper-1",
      language,
    });

    res.json({ text: transcription.text || "" });
  } catch (error) {
    console.error("Transcription failed:", error?.message || error);
    res.status(500).json({ message: "Could not transcribe audio." });
  }
};
