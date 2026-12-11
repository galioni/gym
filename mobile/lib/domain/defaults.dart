/// Session defaults and storage constants, mirroring the web app's `constants.ts`.
library;

import 'templates.dart';

const storageSchemaVersion = 1;
const templateSchemaVersion = 1;
const plansSchemaVersion = 1;
const templateTextMaxLength = 80;
const templateTargetMaxLength = 40;

const emptyTemplate = TemplateData();

/// Placeholder for a day with a blank or malformed session type. Never stored for an untouched day.
const unassignedSessionType = 'unassigned';

/// No sessions: what a new account starts with.
const noTemplates = <String, TemplateData>{};
