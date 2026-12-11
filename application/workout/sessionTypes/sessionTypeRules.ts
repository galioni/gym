import { EMPTY_TEMPLATE, UNASSIGNED_SESSION_TYPE } from "../../../constants";
import { SessionOption, SessionType, TemplateData, Templates } from "../../../types";

export interface CreateSessionTypeResult {
  status: "success" | "error";
  message: string;
  sessionType?: SessionType;
  templates?: Templates;
}

export interface DeleteSessionTypeResult {
  status: "success" | "error";
  message: string;
  templates?: Templates;
}

export interface RenameSessionTypeResult {
  status: "success" | "error";
  message: string;
  oldSessionType?: SessionType;
  newSessionType?: SessionType;
  templates?: Templates;
}

const SESSION_TYPE_ID_MAX_LENGTH = 32;
const RESERVED_NAME_MESSAGE = 'The name "Unassigned" is reserved. Choose another name.';

export function cloneTemplateData(template: TemplateData): TemplateData {
  return {
    warmup: template.warmup.map((row) => ({ ...row })),
    main: template.main.map((row) => ({ ...row })),
  };
}

export function getDefaultTemplate(_sessionType: SessionType): TemplateData {
  return cloneTemplateData(EMPTY_TEMPLATE);
}

export function getSessionLabel(sessionType: SessionType): string {
  return sessionType
    .split(/[-_\s]+/)
    .filter((part) => part.length > 0)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

export function getSessionOptions(templates: Templates): SessionOption[] {
  return Object.keys(templates)
    .map((sessionType) => ({
      value: sessionType,
      label: templates[sessionType]?.label ?? getSessionLabel(sessionType),
      focus: templates[sessionType]?.focus,
      source: templates[sessionType]?.source,
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
}

export function normalizeSessionTypeId(value: string): SessionType | null {
  const normalized = value
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, SESSION_TYPE_ID_MAX_LENGTH);

  return normalized.length > 0 ? normalized : null;
}

export function createSessionType(templates: Templates, label: string): CreateSessionTypeResult {
  const sessionType = normalizeSessionTypeId(label);
  if (!sessionType) {
    return {
      status: "error",
      message: "Enter a session type name using letters or numbers.",
    };
  }

  if (sessionType === UNASSIGNED_SESSION_TYPE) {
    return { status: "error", message: RESERVED_NAME_MESSAGE };
  }

  if (templates[sessionType]) {
    return {
      status: "error",
      message: `Session type "${getSessionLabel(sessionType)}" already exists.`,
    };
  }

  const derivedLabel = getSessionLabel(sessionType);
  const existingLabels = getSessionOptions(templates).map((o) => o.label.toLowerCase());
  if (existingLabels.includes(derivedLabel.toLowerCase())) {
    return {
      status: "error",
      message: `Session type "${derivedLabel}" already exists.`,
    };
  }

  return {
    status: "success",
    sessionType,
    message: `Session type "${getSessionLabel(sessionType)}" added.`,
    templates: {
      ...templates,
      [sessionType]: { ...cloneTemplateData(EMPTY_TEMPLATE), source: "user" as const },
    },
  };
}


export function deleteSessionType(
  templates: Templates,
  sessionType: SessionType
): DeleteSessionTypeResult {
  if (!templates[sessionType]) {
    return {
      status: "error",
      message: `Session type "${getSessionLabel(sessionType)}" not found.`,
    };
  }

  const { [sessionType]: _removed, ...remaining } = templates;
  return {
    status: "success",
    message: `Session type "${getSessionLabel(sessionType)}" deleted.`,
    templates: remaining as Templates,
  };
}

export function renameSessionType(
  templates: Templates,
  oldType: SessionType,
  newLabel: string
): RenameSessionTypeResult {
  const trimmed = newLabel.trim();
  if (trimmed.length === 0 || !/[a-zA-Z0-9]/.test(trimmed)) {
    return { status: "error", message: "Enter a session type name using letters or numbers." };
  }

  if (normalizeSessionTypeId(trimmed) === UNASSIGNED_SESSION_TYPE) {
    return { status: "error", message: RESERVED_NAME_MESSAGE };
  }

  const currentLabel = templates[oldType]?.label ?? getSessionLabel(oldType);
  if (trimmed.toLowerCase() === currentLabel.toLowerCase()) {
    return { status: "error", message: "New name is the same as the current name." };
  }

  const existingLabels = getSessionOptions(templates)
    .filter((o) => o.value !== oldType)
    .map((o) => o.label.toLowerCase());
  if (existingLabels.includes(trimmed.toLowerCase())) {
    return {
      status: "error",
      message: `Session type "${trimmed}" already exists.`,
    };
  }

  return {
    status: "success",
    oldSessionType: oldType,
    newSessionType: oldType,
    message: `Session type renamed to "${trimmed}".`,
    templates: {
      ...templates,
      [oldType]: { ...templates[oldType], label: trimmed },
    },
  };
}

export function getValidSessionType(value: unknown): SessionType {
  if (typeof value === "string" && value.trim().length > 0) {
    return value.trim();
  }
  return UNASSIGNED_SESSION_TYPE;
}