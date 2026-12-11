import { describe, expect, it } from "vitest";
import {
  createSessionType,
  renameSessionType,
  getSessionLabel,
  getSessionOptions,
  getValidSessionType,
  normalizeSessionTypeId,
} from "./sessionTypeRules";
import { SAMPLE_TEMPLATES } from "../templates/sampleTemplates.testSupport";
import type { Templates } from "../../../types";

describe("sessionTypeRules", () => {
  it("getValidSessionType returns unassigned for blank or non-string input", () => {
    expect(getValidSessionType("  ")).toBe("unassigned");
    expect(getValidSessionType("")).toBe("unassigned");
    expect(getValidSessionType(undefined)).toBe("unassigned");
    expect(getValidSessionType(42)).toBe("unassigned");
    expect(getValidSessionType(" gym ")).toBe("gym");
  });

  it("getSessionOptions returns no options for empty templates", () => {
    expect(getSessionOptions({})).toEqual([]);
  });

  it("getSessionOptions sorts options by label with no built-in ordering", () => {
    const empty = { warmup: [], main: [] };
    const options = getSessionOptions({ zeta: empty, alpha: empty });
    expect(options.map((o) => o.value)).toEqual(["alpha", "zeta"]);
  });

  it("getSessionLabel derives the label from the id", () => {
    expect(getSessionLabel("tennis")).toBe("Tennis");
  });

  it("creates a new custom session type with an empty template", () => {
    const result = createSessionType(SAMPLE_TEMPLATES, "Mobility Flow");

    expect(result.status).toBe("success");
    expect(result.sessionType).toBe("mobility-flow");
    expect(result.templates?.["mobility-flow"]).toEqual({ source: "user", warmup: [], main: [] });
  });

  it("rejects duplicate session type ids", () => {
    const result = createSessionType(SAMPLE_TEMPLATES, "Gym");

    expect(result.status).toBe("error");
    expect(result.message).toContain("already exists");
  });

  it("rejects the reserved placeholder id when creating a session", () => {
    const result = createSessionType(SAMPLE_TEMPLATES, "Unassigned");

    expect(result.status).toBe("error");
    expect(result.templates).toBeUndefined();
  });

  it("rejects renaming a session to a label that normalises to the reserved id", () => {
    const result = renameSessionType(SAMPLE_TEMPLATES, "gym", " Unassigned ");

    expect(result.status).toBe("error");
    expect(result.templates).toBeUndefined();
  });

  it("returns all options sorted by label", () => {
    const options = getSessionOptions({
      ...SAMPLE_TEMPLATES,
      mobility: { warmup: [], main: [] },
      conditioning: { warmup: [], main: [] },
    });

    expect(options.map((option) => option.label)).toEqual([
      "Conditioning",
      "Gym",
      "Mobility",
      "Rest",
      "Swim",
      "Tennis",
    ]);
    expect(getSessionLabel("mobility-flow")).toBe("Mobility Flow");
  });
});

describe("createSessionType — duplicate label guard", () => {
  it("rejects a new type whose display label matches an existing custom type label", () => {
    // "morning-yoga" and any input that derives the same label ("Morning Yoga")
    // must be blocked even if approached via the label check path.
    const { templates: withCustom } = createSessionType(SAMPLE_TEMPLATES, "Morning Yoga");
    const result = createSessionType(withCustom as Templates, "morning yoga");

    expect(result.status).toBe("error");
    expect(result.message).toContain("already exists");
  });
});

describe("renameSessionType", () => {
  const baseTemplates = (() => {
    const r1 = createSessionType(SAMPLE_TEMPLATES, "Mobility Flow");
    const r2 = createSessionType(r1.templates as Templates, "Strength Block");
    return r2.templates as Templates;
  })();

  it("renames a custom session type by setting a label override — ID unchanged", () => {
    const result = renameSessionType(baseTemplates, "mobility-flow", "Active Recovery");

    expect(result.status).toBe("success");
    expect(result.oldSessionType).toBe("mobility-flow");
    expect(result.newSessionType).toBe("mobility-flow");
    expect(result.templates?.["mobility-flow"]?.label).toBe("Active Recovery");
    expect(result.templates?.["active-recovery"]).toBeUndefined();
  });

  it("renames a built-in session type by setting a label override", () => {
    const result = renameSessionType(SAMPLE_TEMPLATES, "gym", "My Gym");

    expect(result.status).toBe("success");
    expect(result.newSessionType).toBe("gym");
    expect(result.templates?.["gym"]?.label).toBe("My Gym");
  });

  it("rejects rename when new label matches the current display label", () => {
    const result = renameSessionType(baseTemplates, "mobility-flow", "Mobility Flow");

    expect(result.status).toBe("error");
    expect(result.message).toContain("same as the current name");
  });

  it("rejects rename when new label matches an existing session label", () => {
    const result = renameSessionType(baseTemplates, "mobility-flow", "Strength Block");

    expect(result.status).toBe("error");
    expect(result.message).toContain("already exists");
  });

  it("rejects rename when new label collides with an existing label override", () => {
    const contrived: Templates = {
      ...SAMPLE_TEMPLATES,
      "my-session": { warmup: [], main: [] },
      yoga: { warmup: [], main: [], label: "Yoga Flow" },
    };
    const result = renameSessionType(contrived, "my-session", "Yoga Flow");

    expect(result.status).toBe("error");
    expect(result.message).toContain("already exists");
  });

  it("rejects renaming with a special-char-only label", () => {
    const result = renameSessionType(baseTemplates, "mobility-flow", "!!!");

    expect(result.status).toBe("error");
    expect(result.message).toContain("letters or numbers");
  });

  it("rejects renaming with an empty label", () => {
    const result = renameSessionType(baseTemplates, "mobility-flow", "   ");

    expect(result.status).toBe("error");
    expect(result.message).toContain("letters or numbers");
  });
});

describe("normalizeSessionTypeId", () => {
  it("returns null for all-whitespace input", () => {
    expect(normalizeSessionTypeId("   ")).toBeNull();
    expect(normalizeSessionTypeId("")).toBeNull();
    expect(normalizeSessionTypeId("\t\n")).toBeNull();
  });

  it("converts unicode and special characters to hyphens", () => {
    expect(normalizeSessionTypeId("Yoga & Stretch")).toBe("yoga-stretch");
    expect(normalizeSessionTypeId("café latte")).toBe("caf-latte");
    expect(normalizeSessionTypeId("HIIT!@#cardio")).toBe("hiit-cardio");
  });

  it("collapses consecutive special characters into a single hyphen", () => {
    expect(normalizeSessionTypeId("upper -- body")).toBe("upper-body");
    expect(normalizeSessionTypeId("A   B   C")).toBe("a-b-c");
    expect(normalizeSessionTypeId("!!start!!")).toBe("start");
  });

  it("strips leading and trailing hyphens after normalization", () => {
    expect(normalizeSessionTypeId("---hi---")).toBe("hi");
    expect(normalizeSessionTypeId("  Gym  ")).toBe("gym");
  });

  it("truncates to 32 characters", () => {
    const long = "a".repeat(40);
    const result = normalizeSessionTypeId(long);
    expect(result).toHaveLength(32);
    expect(result).toBe("a".repeat(32));
  });

  it("accepts numeric-only labels", () => {
    expect(normalizeSessionTypeId("100")).toBe("100");
    expect(normalizeSessionTypeId("  42  ")).toBe("42");
  });
});