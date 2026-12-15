import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  collectTranscript, getRecognitionCtor, joinText, speechErrorMessage, type SpeechRecognitionLike,
} from "./speech";

export interface SpeechToText {
  /** False on native and in browsers without the Web Speech API (e.g. Firefox). */
  isSupported: boolean;
  isListening: boolean;
  /** Everything heard in the current session: final text plus the live interim tail. */
  transcript: string;
  /** A plain-language message, or null. */
  error: string | null;
  start: () => void;
  stop: () => void;
}

/**
 * Live speech-to-text. Web uses the browser's Web Speech API.
 * A native build would swap in a native speech package behind this same interface.
 */
export function useSpeechToText(): SpeechToText {
  const Ctor = useMemo(() => getRecognitionCtor(), []);
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const start = useCallback(() => {
    if (!Ctor || recRef.current) return;
    setError(null);
    setTranscript("");
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = "en-US";
    rec.onresult = (e) => {
      const { final, interim } = collectTranscript(e.results);
      setTranscript(joinText(final, interim));
    };
    rec.onerror = (e) => {
      const message = speechErrorMessage(e.error);
      if (message) setError(message);
    };
    rec.onend = () => {
      if (recRef.current === rec) recRef.current = null;
      setIsListening(false);
    };
    try {
      rec.start();
      recRef.current = rec;
      setIsListening(true);
    } catch {
      setError("Couldn't start the microphone. Tap the mic to try again, or type instead.");
    }
  }, [Ctor]);

  // Final results can still arrive after stop(), so the transcript keeps updating until onend.
  const stop = useCallback(() => {
    recRef.current?.stop();
    setIsListening(false);
  }, []);

  useEffect(
    () => () => {
      const rec = recRef.current;
      if (!rec) return;
      rec.onresult = rec.onerror = rec.onend = null;
      rec.abort();
      recRef.current = null;
    },
    [],
  );

  return { isSupported: Ctor !== null, isListening, transcript, error, start, stop };
}
