import { SessionType, TemplateData, Templates } from './types';
export const PLANS_STORAGE_KEY = "daily-workout-tracker:plans:v1";
export const ACTIVE_PLAN_STORAGE_KEY = "daily-workout-tracker:active-plan:v1";

export const STORAGE_KEY = "daily-workout-tracker:v2";
export const TEMPLATE_STORAGE_KEY = "daily-workout-tracker:templates:v1";
export const SYNC_SETTINGS_STORAGE_KEY = "daily-workout-tracker:sync-settings:v1";
export const SYNC_RESTORE_POINTS_STORAGE_KEY = "daily-workout-tracker:sync-restore-points:v1";
export const ONBOARDING_STORAGE_KEY = "daily-workout-tracker:onboarded:v1";
export const PLAN_PARAMS_STORAGE_KEY = "daily-workout-tracker:plan-params:v1";
export const PLAN_META_STORAGE_KEY = "daily-workout-tracker:plan-meta:v1";
export const SYNC_BASE_STORAGE_KEY = "daily-workout-tracker:sync-base:v1";
export const SYNC_OWNER_STORAGE_KEY = "daily-workout-tracker:sync-owner:v1";
export const DELETED_DAYS_STORAGE_KEY = "daily-workout-tracker:deleted-days:v1";
export const STORAGE_SCHEMA_VERSION = 1;
export const TEMPLATE_SCHEMA_VERSION = 1;
export const PLANS_SCHEMA_VERSION = 1;
export const TEMPLATE_TEXT_MAX_LENGTH = 80;
export const TEMPLATE_TARGET_MAX_LENGTH = 40;
/** Placeholder for stored days with a blank or malformed session type. */
export const UNASSIGNED_SESSION_TYPE: SessionType = "unassigned";

export const EMPTY_TEMPLATE: TemplateData = {
  warmup: [],
  main: [],
};

/** Empty template set for accounts with no sessions yet. Never mutate. */
export const NO_TEMPLATES: Templates = {};
