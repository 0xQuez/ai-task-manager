import {
  collectTranscript, getRecognitionCtor, joinText, speechErrorMessage, type SpeechResultLike,
} from "../src/lib/speech";

const result = (transcript: string, isFinal: boolean): SpeechResultLike => Object.assign([{ transcript }], { isFinal });

describe("joinText", () => {
  it("joins with a single space and ignores empty sides", () => {
    expect(joinText("hello ", " world")).toBe("hello world");
    expect(joinText("", "world")).toBe("world");
    expect(joinText("hello\n", "")).toBe("hello");
    expect(joinText("", "")).toBe("");
  });
});

describe("collectTranscript", () => {
  it("separates final text from the interim tail", () => {
    const r = collectTranscript([result("tomorrow I need to review the report", true), result("and schedule a mee", false)]);
    expect(r).toEqual({ final: "tomorrow I need to review the report", interim: "and schedule a mee" });
  });

  it("concatenates several final results", () => {
    expect(collectTranscript([result("one", true), result(" two", true)]).final).toBe("one two");
  });

  it("handles an empty list and results with no alternatives", () => {
    expect(collectTranscript([])).toEqual({ final: "", interim: "" });
    expect(collectTranscript([Object.assign([], { isFinal: true }) as unknown as SpeechResultLike])).toEqual({ final: "", interim: "" });
  });
});

describe("speechErrorMessage", () => {
  it("explains permission and no-speech errors in plain words", () => {
    expect(speechErrorMessage("not-allowed")).toMatch(/Microphone access is blocked/);
    expect(speechErrorMessage("service-not-allowed")).toMatch(/blocked/);
    expect(speechErrorMessage("no-speech")).toMatch(/didn't hear anything/i);
    expect(speechErrorMessage("audio-capture")).toMatch(/No microphone/);
  });
  it("ignores our own aborts and gives a generic message for unknown codes", () => {
    expect(speechErrorMessage("aborted")).toBeNull();
    expect(speechErrorMessage("weird")).toMatch(/stopped unexpectedly/);
  });
});

describe("getRecognitionCtor", () => {
  it("finds the standard or webkit-prefixed implementation, or null", () => {
    class Fake {}
    expect(getRecognitionCtor({ SpeechRecognition: Fake })).toBe(Fake);
    expect(getRecognitionCtor({ webkitSpeechRecognition: Fake })).toBe(Fake);
    expect(getRecognitionCtor({})).toBeNull();
  });
});
