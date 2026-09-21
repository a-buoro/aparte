import { describe, expect, it } from "vitest";

import {
  chooseSupportedMimeType,
  formatDuration,
  recorderTransition,
} from "@/features/recorder/recorder-utils";

describe("chooseSupportedMimeType", () => {
  it("préfère WebM/Opus", () => {
    expect(chooseSupportedMimeType(() => true)).toBe(
      "audio/webm;codecs=opus",
    );
  });

  it("utilise MP4 en repli", () => {
    expect(
      chooseSupportedMimeType((mimeType) => mimeType === "audio/mp4"),
    ).toBe("audio/mp4");
  });
});

describe("recorderTransition", () => {
  it("suit pause, reprise et validation", () => {
    expect(recorderTransition("recording", { type: "PAUSE" })).toBe("paused");
    expect(recorderTransition("paused", { type: "RESUME" })).toBe("recording");
    expect(recorderTransition("stopping", { type: "REVIEW" })).toBe("review");
  });

  it("ignore une transition invalide", () => {
    expect(recorderTransition("preparing", { type: "STOP" })).toBe(
      "preparing",
    );
  });
});

describe("formatDuration", () => {
  it("affiche heures, minutes et secondes", () => {
    expect(formatDuration(3_661_999)).toBe("01:01:01");
  });
});
