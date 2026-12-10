import { describe, expect, it, vi } from "vitest";
import { TemplateService } from "./TemplateService";
import { TemplateRepository } from "../../interfaces/workout/TemplateRepository";
import { SAMPLE_TEMPLATES } from "./templates/sampleTemplates.testSupport";
import { Templates } from "../../types";

function makeRepository(overrides: Partial<Record<string, unknown>> = {}): TemplateRepository {
  return {
    readTemplates: vi.fn().mockResolvedValue(null),
    writeTemplates: vi.fn().mockResolvedValue(undefined),
    readSnapshot: vi.fn().mockResolvedValue(null),
    writeSnapshot: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  } as unknown as TemplateRepository;
}

describe("TemplateService", () => {
  it("loadTemplates returns {} when repository returns null", async () => {
    const service = new TemplateService(makeRepository());

    const result = await service.loadTemplates();

    expect(result).toEqual({});
  });

  it("loadTemplates returns sanitized data from repository", async () => {
    const storedTemplates: Templates = {
      ...SAMPLE_TEMPLATES,
      custom: { warmup: [{ text: "Band pull-aparts", target: "2x15" }], main: [] },
    };
    const repo = makeRepository({ readTemplates: vi.fn().mockResolvedValue(storedTemplates) });
    const service = new TemplateService(repo);

    const result = await service.loadTemplates();

    expect(result.custom.warmup[0].text).toBe("Band pull-aparts");
  });

  it("saveTemplates writes sanitized templates to repository", async () => {
    const repo = makeRepository();
    const service = new TemplateService(repo);
    const rawTemplates: Templates = {
      gym: {
        warmup: [{ text: "  Bike  ", target: "  5 min  " }],
        main: [],
      },
    };

    await service.saveTemplates(rawTemplates);

    const [written] = (repo.writeTemplates as ReturnType<typeof vi.fn>).mock.calls[0] as [Templates];
    expect(written.gym.warmup[0].text).toBe("Bike");
    expect(written.gym.warmup[0].target).toBe("5 min");
  });

  it("saveTemplates strips empty-text rows and leaves the section empty when all rows are empty", async () => {
    const repo = makeRepository();
    const service = new TemplateService(repo);
    // All warmup rows have empty text → no default rows exist, so the section is empty
    await service.saveTemplates({
      gym: { warmup: [{ text: "", target: "5 min" }], main: [] },
    });

    const [written] = (repo.writeTemplates as ReturnType<typeof vi.fn>).mock.calls[0] as [Templates];
    expect(written.gym.warmup).toEqual([]);
  });

  it("getDefaultSection returns an empty section", () => {
    const service = new TemplateService(makeRepository());

    expect(service.getDefaultSection("gym", "warmup")).toEqual([]);
  });

  it("createSessionType returns success result with empty template for new label", () => {
    const service = new TemplateService(makeRepository());

    const result = service.createSessionType(SAMPLE_TEMPLATES, "Yoga Flow");

    expect(result.status).toBe("success");
    expect(result.sessionType).toBe("yoga-flow");
    expect(result.templates?.["yoga-flow"]).toEqual({ source: "user", warmup: [], main: [] });
  });

  it("createSessionType returns error when label normalizes to an existing key", () => {
    const service = new TemplateService(makeRepository());

    const result = service.createSessionType(SAMPLE_TEMPLATES, "Gym");

    expect(result.status).toBe("error");
    expect(result.message).toContain("already exists");
  });
});
