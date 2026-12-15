/**
 * Pure helpers for speech-to-text. No React or browser imports, so they run under Jest.
 */

/** The slice of the browser's SpeechRecognition API that we use. */
export type SpeechAlternativeLike = { transcript: string };
export type SpeechResultLike = ArrayLike<SpeechAlternativeLike> & { isFinal: boolean };
export type SpeechEventLike = { results: ArrayLike<SpeechResultLike> };
export type SpeechErrorEventLike = { error: string };

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: SpeechErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}
export type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

/** Join two pieces of text with exactly one space, ignoring empty pieces. */
export function joinText(a: string, b: string): string {
  const left = a.replace(/\s+$/, "");
  const right = b.replace(/^\s+/, "");
  if (!left) return right;
  if (!right) return left;
  return `${left} ${right}`;
}

/**
 * Split a recognition result list into finalized text and the still-changing interim tail.
 * With interimResults, the browser re-sends the whole list on every event, so we rebuild from index 0.
 */
export function collectTranscript(results: ArrayLike<SpeechResultLike>): { final: string; interim: string } {
  let final = "";
  let interim = "";
  for (let i = 0; i < results.length; i++) {
    const text = results[i][0]?.transcript ?? "";
    if (results[i].isFinal) final = joinText(final, text);
    else interim = joinText(interim, text);
  }
  return { final, interim };
}

/** Plain-language message for a SpeechRecognition error code, or null if it should be ignored. */
export function speechErrorMessage(code: string): string | null {
  switch (code) {
    case "not-allowed":
    case "service-not-allowed":
      return "Microphone access is blocked. Allow it in your browser's site settings, or type instead.";
    case "no-speech":
      return "We didn't hear anything. Tap the mic and try again, or type instead.";
    case "audio-capture":
      return "No microphone was found. Plug one in, or type instead.";
    case "network":
      return "The speech service couldn't be reached. Check your connection, or type instead.";
    case "aborted":
      return null; // we stopped it ourselves
    default:
      return "Voice input stopped unexpectedly. Tap the mic to try again, or type instead.";
  }
}

/** Find the browser's implementation (standard or webkit-prefixed), if any. */
export function getRecognitionCtor(g: unknown = globalThis): SpeechRecognitionCtor | null {
  const w = g as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}
