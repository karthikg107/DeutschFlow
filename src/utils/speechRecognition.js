import api from "./api";

// Errors that mean the browser's built-in speech service is unusable here
// (e.g. Brave/Arc/Opera block Google's service, Safari needs Siri enabled).
// For these we record the audio ourselves and transcribe it on the server.
const FALLBACK_ERRORS = new Set([
  "network",
  "service-not-allowed",
  "language-not-supported",
]);

const MAX_RECORDING_MS = 8000;
const SILENCE_AFTER_SPEECH_MS = 1500;
const NO_SPEECH_TIMEOUT_MS = 5000;
const SPEECH_LEVEL = 0.02;

export const speechErrorMessage = (code) => {
  switch (code) {
    case "no-speech":
      return "We couldn't hear anything. Please try again.";
    case "audio-capture":
      return "No microphone was found. Please connect one and try again.";
    case "not-allowed":
      return "Microphone access is blocked. Allow it from the icon in the address bar, then try again.";
    case "insecure":
      return "The microphone only works on a secure (https) page.";
    case "unsupported":
      return "Speech input isn't supported in this browser. Please try Chrome or Edge.";
    case "transcribe-failed":
      return "We couldn't process your recording. Please try again.";
    default:
      return "Speech recognition failed. Please try again.";
  }
};

function pickMimeType() {
  const types = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg"];
  return types.find((t) => window.MediaRecorder?.isTypeSupported?.(t)) || "";
}

async function recordAndTranscribe(language, { onStart, onEnd, onResult, onError }) {
  if (!window.isSecureContext) return onError("insecure");
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    return onError("unsupported");
  }

  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch (err) {
    const name = err?.name;
    onError(name === "NotAllowedError" || name === "SecurityError" ? "not-allowed" : "audio-capture");
    return;
  }

  const mimeType = pickMimeType();
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  const chunks = [];
  let heardSpeech = false;
  let lastSpeechAt = 0;
  const startedAt = Date.now();

  // Watch the input level so recording stops on its own once the user is done.
  let audioCtx;
  let rafId;
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 1024;
    audioCtx.createMediaStreamSource(stream).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);

    const tick = () => {
      if (recorder.state !== "recording") return;
      analyser.getFloatTimeDomainData(samples);
      let sum = 0;
      for (const s of samples) sum += s * s;
      const level = Math.sqrt(sum / samples.length);
      const now = Date.now();

      if (level > SPEECH_LEVEL) {
        heardSpeech = true;
        lastSpeechAt = now;
      }

      const elapsed = now - startedAt;
      if (
        elapsed > MAX_RECORDING_MS ||
        (heardSpeech && now - lastSpeechAt > SILENCE_AFTER_SPEECH_MS) ||
        (!heardSpeech && elapsed > NO_SPEECH_TIMEOUT_MS)
      ) {
        recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
  } catch {
    // No level meter available: fall back to a fixed-length recording.
    heardSpeech = true;
    setTimeout(() => recorder.state === "recording" && recorder.stop(), 5000);
  }

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = async () => {
    cancelAnimationFrame(rafId);
    stream.getTracks().forEach((t) => t.stop());
    audioCtx?.close();

    if (!heardSpeech || chunks.length === 0) {
      onEnd();
      onError("no-speech");
      return;
    }

    try {
      const blob = new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" });
      const { data } = await api.post(
        `/ai/transcribe?lang=${encodeURIComponent(language.split("-")[0])}`,
        blob,
        { headers: { "Content-Type": blob.type.split(";")[0] } }
      );
      onEnd();
      if (data?.text?.trim()) onResult(data.text.trim());
      else onError("no-speech");
    } catch {
      onEnd();
      onError("transcribe-failed");
    }
  };

  recorder.start();
  onStart();
}

/**
 * Listen for one spoken phrase and return the text.
 * Uses the browser's speech recognition when it works, and otherwise records
 * the audio and transcribes it on the server, so it works in every browser.
 *
 * onError receives an error code; pass it to speechErrorMessage() for display.
 */
export const startSpeechRecognition = (
  onResult,
  language = "de-DE",
  onStart = () => {},
  onEnd = () => {},
  onError = () => {}
) => {
  const handlers = { onStart, onEnd, onResult, onError };
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    recordAndTranscribe(language, handlers);
    return;
  }

  const recognition = new SpeechRecognition();
  recognition.lang = language;
  recognition.continuous = false;
  recognition.interimResults = false;

  let fellBack = false;

  recognition.onstart = onStart;

  recognition.onresult = (event) => {
    const results = event.results;
    onResult(results[results.length - 1][0].transcript);
  };

  recognition.onerror = (event) => {
    if (FALLBACK_ERRORS.has(event.error)) {
      fellBack = true;
      return;
    }
    if (event.error !== "aborted") onError(event.error);
  };

  recognition.onend = () => {
    if (fellBack) {
      recordAndTranscribe(language, handlers);
    } else {
      onEnd();
    }
  };

  try {
    recognition.start();
  } catch {
    recordAndTranscribe(language, handlers);
  }
};
