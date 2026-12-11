import { describe, expect, it } from "vitest";
import { sanitizeTemplates, validateTemplateRows } from "./templateRules";

describe("templateRules", () => {
  it("validates required exercise names", () => {
    const errors = validateTemplateRows([{ text: "", target: "3x8" }]);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors[0].field).toBe("text");
  });

  it("sanitizes malformed payloads with section-level fallback", () => {
    const result = sanitizeTemplates({
      gym: {
        warmup: [{ text: "Bike", target: "5 min" }],
        main: [{ text: "" }],
      },
    });

    expect(result.gym.warmup[0].text).toBe("Bike");
    // empty-text main rows are stripped; there are no built-in defaults to fall back to
    expect(result.gym.main).toEqual([]);
    // sessions absent from the payload are not force-repopulated
    expect(result.tennis).toBeUndefined();
  });

  it("gives a session with no payload empty sections", () => {
    const result = sanitizeTemplates({ tennis: undefined });
    expect(result.tennis.warmup).toEqual([]);
    expect(result.tennis.main).toEqual([]);
  });

  it("drops the reserved 'unassigned' placeholder id and keeps every other session", () => {
    const result = sanitizeTemplates({
      unassigned: { warmup: [], main: [{ text: "Sneaky" }] },
      " unassigned ": { warmup: [], main: [] },
      yoga: { warmup: [], main: [] },
    });

    expect(Object.keys(result)).toEqual(["yoga"]);
  });

  it("preserves custom session types while sanitizing their sections", () => {
    const result = sanitizeTemplates({
      mobility: {
        warmup: [{ text: "Band work", target: "5 min" }],
        main: [{ text: "" }],
      },
    });

    expect(result.mobility.warmup[0].text).toBe("Band work");
    expect(result.mobility.main).toEqual([]);
  });
});