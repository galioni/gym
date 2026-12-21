import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, Pencil, Plus, RotateCcw, Save, Sparkles, Trash2, Undo2, X, Youtube } from "lucide-react";
import { Card } from "../../../../components/ui/Card";
import { Button } from "../../../../components/ui/Button";
import { SessionOption, SessionType, TemplateData, TemplateSectionKey, Templates } from "../../../../types";
import { generateId } from "../../../../utils";
import { TemplateValidationError } from "../../../../application/workout/templates/templateRules";
import { useFeedback } from "../../../feedback/hooks/useFeedback";
import {
  CreateSessionTypeResult,
  DeleteSessionTypeResult,
  RenameSessionTypeResult,
} from "../../../../application/workout/sessionTypes/sessionTypeRules";
import { TemplateRowList } from "./TemplateRowList";
import { ExerciseLibraryEntry } from "../../../../application/workout/exerciseLibrary";
import { useT } from "../../../i18n/useI18n";
import { localizeMessage } from "../../../i18n/localizeMessage";

interface TemplateEditorProps {
  templates: Templates;
  sessionOptions: SessionOption[];
  saveError: string | null;
  onSaveSection: (
    session: SessionType,
    section: TemplateSectionKey,
    rows: TemplateData[TemplateSectionKey]
  ) => TemplateValidationError[];
  onSaveVideoUrl: (session: SessionType, videoUrl: string | undefined) => void;
  onUndoSection: (session: SessionType, section: TemplateSectionKey) => void;
  onResetSection: (session: SessionType, section: TemplateSectionKey) => void;
  onCreateSessionType: (label: string) => Promise<CreateSessionTypeResult>;
  onRenameSessionType: (oldType: SessionType, newLabel: string) => Promise<RenameSessionTypeResult>;
  onDeleteSessionType: (sessionType: SessionType) => Promise<DeleteSessionTypeResult>;
  exerciseLibrary: ExerciseLibraryEntry[];
}

export const TemplateEditor: React.FC<TemplateEditorProps> = ({
  templates,
  sessionOptions,
  saveError,
  onSaveSection,
  onSaveVideoUrl,
  onUndoSection,
  onResetSection,
  onCreateSessionType,
  onRenameSessionType,
  onDeleteSessionType,
  exerciseLibrary,
}) => {
  const { showToast } = useFeedback();
  const t = useT();
  const [session, setSession] = useState<SessionType>(sessionOptions[0]?.value ?? "");
  const [section, setSection] = useState<TemplateSectionKey>("main");
  const [rows, setRows] = useState<TemplateData[TemplateSectionKey]>([]);
  const [errors, setErrors] = useState<TemplateValidationError[]>([]);
  const previousSaveErrorRef = useRef<string | null>(null);

  // New session form
  const [isCreating, setIsCreating] = useState(false);
  const [newLabel, setNewLabel] = useState("");
  const [isSubmittingCreate, setIsSubmittingCreate] = useState(false);
  const newLabelRef = useRef<HTMLInputElement>(null);

  // Rename form
  const [isRenaming, setIsRenaming] = useState(false);
  const [renameLabel, setRenameLabel] = useState("");
  const renameLabelRef = useRef<HTMLInputElement>(null);

  // Session video URL
  const [videoUrl, setVideoUrl] = useState(templates[sessionOptions[0]?.value ?? ""]?.videoUrl ?? "");

  useEffect(() => {
    if (sessionOptions.some((option) => option.value === session)) {
      return;
    }
    if (sessionOptions[0]?.value) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSession(sessionOptions[0].value);
    }
  }, [session, sessionOptions]);

  const sectionRows = useMemo(
    () => templates[session]?.[section] ?? [],
    [templates, session, section]
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setRows(sectionRows.map((row) => ({ ...row })));

    setErrors([]);
  }, [sectionRows]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setVideoUrl(templates[session]?.videoUrl ?? "");
  }, [session, templates]);

  useEffect(() => {
    if (saveError && saveError !== previousSaveErrorRef.current) {
      showToast({ tone: "error", title: t("tpl.saveFailed"), description: localizeMessage(t, saveError) });
    }
    previousSaveErrorRef.current = saveError;
  }, [saveError, showToast, t]);

  useEffect(() => {
    if (isCreating) newLabelRef.current?.focus();
  }, [isCreating]);

  useEffect(() => {
    if (isRenaming) renameLabelRef.current?.focus();
  }, [isRenaming]);

  const YOUTUBE_URL_RE = /^https?:\/\/(www\.|m\.)?(youtube\.com\/(watch\?v=|shorts\/)|youtu\.be\/)[\w-]{11}/;

  const handleVideoUrlBlur = () => {
    const trimmed = videoUrl.trim();
    if (trimmed === (templates[session]?.videoUrl ?? "")) return;
    onSaveVideoUrl(session, trimmed.length > 0 ? trimmed : undefined);
  };

  const handleSave = () => {
    const validationErrors = onSaveSection(session, section, rows);
    setErrors(validationErrors);
    if (validationErrors.length > 0) {
      showToast({ tone: "error", title: localizeMessage(t, validationErrors[0].message) });
      return;
    }
    showToast({ tone: "success", title: t("tpl.saved") });
  };

  const handleCreateSubmit = async () => {
    if (isSubmittingCreate || newLabel.trim().length === 0) return;
    setIsSubmittingCreate(true);
    const result = await onCreateSessionType(newLabel.trim());
    if (result.status === "success") {
      showToast({ tone: "success", title: localizeMessage(t, result.message) });
      if (result.sessionType) setSession(result.sessionType);
      setNewLabel("");
      setIsCreating(false);
    } else {
      showToast({ tone: "error", title: localizeMessage(t, result.message) });
    }
    setIsSubmittingCreate(false);
  };

  const handleRenameSubmit = async () => {
    if (renameLabel.trim().length === 0) return;
    const result = await onRenameSessionType(session, renameLabel.trim());
    if (result.status === "success") {
      showToast({ tone: "success", title: localizeMessage(t, result.message) });
      if (result.newSessionType) setSession(result.newSessionType);
      setIsRenaming(false);
      setRenameLabel("");
    } else {
      showToast({ tone: "error", title: localizeMessage(t, result.message) });
    }
  };

  const handleDeleteSession = async () => {
    const result = await onDeleteSessionType(session);
    if (result.status === "success") {
      showToast({ tone: "success", title: localizeMessage(t, result.message) });
    } else if (result.message !== "Cancelled.") {
      showToast({ tone: "error", title: localizeMessage(t, result.message) });
    }
  };

  const currentOption = sessionOptions.find((o) => o.value === session);

  const createForm = (
    <div className="flex items-center gap-2 mb-4">
      <input
        ref={newLabelRef}
        type="text"
        value={newLabel}
        maxLength={50}
        onChange={(e) => setNewLabel(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") void handleCreateSubmit();
          if (e.key === "Escape") { setIsCreating(false); setNewLabel(""); }
        }}
        placeholder={t("tpl.namePlaceholder")}
        className="flex-1 bg-background/70 border border-border rounded-xl px-3 py-2 text-sm text-label outline-none focus:ring-2 focus:ring-primary/50"
      />
      <Button
        variant="primary"
        size="sm"
        onClick={() => void handleCreateSubmit()}
        disabled={isSubmittingCreate || newLabel.trim().length === 0}
      >
        {t("tpl.create")}
      </Button>
      <Button
        variant="ghost"
        size="sm"
        onClick={() => { setIsCreating(false); setNewLabel(""); }}
      >
        {t("common.cancel")}
      </Button>
    </div>
  );

  // Nothing to edit yet: no row editing, reset or video controls, only a way to create the first session.
  if (sessionOptions.length === 0) {
    return (
      <Card className="motion-rise" title={t("tpl.title")}>
        <p className="text-sm text-labelSecondary mb-3">{t("tpl.noSessions")}</p>
        {createForm}
      </Card>
    );
  }

  return (
    <Card className="motion-rise" title={t("tpl.title")}>

      {/* Session selector row */}
      <div className="flex items-center gap-2 mb-4">
        {isRenaming ? (
          <div className="flex items-center gap-2 flex-1">
            <input
              ref={renameLabelRef}
              type="text"
              value={renameLabel}
              maxLength={50}
              onChange={(e) => setRenameLabel(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleRenameSubmit();
                if (e.key === "Escape") { setIsRenaming(false); setRenameLabel(""); }
              }}
              placeholder={t("tpl.sessionName")}
              className="flex-1 bg-background/70 border border-primary/40 rounded-xl px-3 py-2 text-sm text-label outline-none focus:ring-2 focus:ring-primary/50"
            />
            <button
              type="button"
              onClick={() => void handleRenameSubmit()}
              disabled={renameLabel.trim().length === 0}
              className="text-primary hover:text-label disabled:opacity-40 transition-colors"
              title={t("tpl.confirmRename")}
            >
              <Check size={16} />
            </button>
            <button
              type="button"
              onClick={() => { setIsRenaming(false); setRenameLabel(""); }}
              className="text-labelTertiary hover:text-labelSecondary transition-colors"
              title={t("common.cancel")}
            >
              <X size={16} />
            </button>
          </div>
        ) : (
          <>
            <select
              value={session}
              onChange={(e) => {
                setSession(e.target.value as SessionType);
                setIsCreating(false);
              }}
              className="flex-1 min-w-0 bg-background/70 border border-border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 focus:ring-primary/50 outline-none"
            >
              {(() => {
                const userOpts = sessionOptions.filter((o) => o.source !== "ai");
                const aiOpts = sessionOptions.filter((o) => o.source === "ai");
                if (aiOpts.length === 0) {
                  return sessionOptions.map((o) => <option key={o.value} value={o.value}>{o.label}</option>);
                }
                return (
                  <>
                    {userOpts.length > 0 && (
                      <optgroup label={t("header.mySessions")}>
                        {userOpts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </optgroup>
                    )}
                    <optgroup label={t("header.aiGenerated")}>
                      {aiOpts.map((o) => <option key={o.value} value={o.value}>{o.label} {t("tpl.aiSuffix")}</option>)}
                    </optgroup>
                  </>
                );
              })()}
            </select>
            <button
              type="button"
              onClick={() => { setIsRenaming(true); setRenameLabel(currentOption?.label ?? ""); }}
              className="text-labelTertiary hover:text-labelSecondary transition-colors p-1"
              title={t("tpl.renameSession")}
            >
              <Pencil size={15} />
            </button>
            <button
              type="button"
              onClick={() => void handleDeleteSession()}
              className="text-labelTertiary hover:text-dangerText transition-colors p-1"
              title={t("tpl.deleteSession")}
            >
              <Trash2 size={15} />
            </button>
            <button
              type="button"
              onClick={() => setIsCreating((v) => !v)}
              className={`flex items-center gap-1 px-2 sm:px-3 py-2 rounded-xl border text-sm transition-colors shrink-0 ${
                isCreating
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border text-labelSecondary hover:text-label hover:border-borderStrong"
              }`}
              title={t("tpl.addSession")}
            >
              <Plus size={14} />
              <span className="hidden sm:inline">{t("tpl.new")}</span>
            </button>
          </>
        )}
      </div>

      {/* Source badge */}
      {!isRenaming && currentOption?.source && (
        <div className="flex items-center gap-1.5 mb-3 -mt-1">
          {currentOption.source === "ai" ? (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-primary border border-primary/30 bg-primary/10 px-1.5 py-0.5 rounded">
              <Sparkles size={9} />
              {t("header.aiGenerated")}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold tracking-wider text-labelSecondary border border-border bg-fill/5 px-1.5 py-0.5 rounded">
              {t("tpl.userCreated")}
            </span>
          )}
        </div>
      )}

      {/* Session-level YouTube URL */}
      {!isRenaming && (
        <div className="mb-4">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Youtube size={12} className="text-dangerText/70" />
            <span className="text-[11px] text-labelTertiary font-medium">{t("tpl.videoUrl")}</span>
          </div>
          <input
            type="url"
            value={videoUrl}
            onChange={(e) => setVideoUrl(e.target.value)}
            onBlur={handleVideoUrlBlur}
            placeholder="https://youtube.com/watch?v=..."
            className={`w-full bg-background/70 border rounded-xl px-3 py-2 text-sm text-label outline-none focus:ring-2 focus:ring-primary/50 placeholder:text-labelTertiary ${
              videoUrl.trim().length > 0 && !YOUTUBE_URL_RE.test(videoUrl.trim())
                ? "border-danger/50"
                : "border-border"
            }`}
          />
          {videoUrl.trim().length > 0 && !YOUTUBE_URL_RE.test(videoUrl.trim()) && (
            <p className="mt-1 text-[11px] text-dangerText">{t("tpl.invalidYoutube")}</p>
          )}
        </div>
      )}

      {/* New session inline form */}
      {isCreating && !isRenaming && createForm}

      {/* Section tabs + secondary actions */}
      <div className="flex items-center justify-between gap-2 mb-4">
        <div className="flex gap-1">
          {(["warmup", "main"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setSection(s)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
                section === s ? "bg-fill/10 text-label" : "text-labelSecondary hover:text-label"
              }`}
            >
              {s === "warmup" ? t("footer.warmup") : t("footer.main")}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => {
              onUndoSection(session, section);
              showToast({ tone: "info", title: t("tpl.undone") });
            }}
          >
            <Undo2 size={13} />
            {t("tpl.undo")}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="gap-1.5 text-xs"
            onClick={() => {
              onResetSection(session, section);
              showToast({ tone: "info", title: t("tpl.cleared") });
            }}
          >
            <RotateCcw size={13} />
            {t("tpl.reset")}
          </Button>
        </div>
      </div>

      {/* Validation errors */}
      {errors.length > 0 && (
        <div className="mb-3 rounded-xl border border-danger/40 bg-danger/10 p-3 text-xs text-dangerText">
          {localizeMessage(t, errors[0].message)}
        </div>
      )}

      {/* Exercise list */}
      <TemplateRowList section={section} rows={rows} onRowsChange={setRows} library={exerciseLibrary} />

      {/* Footer */}
      <div className="flex items-center justify-between mt-4 pt-3 border-t border-border">
        <Button
          variant="ghost"
          size="sm"
          className="gap-2"
          onClick={() => setRows((prev) => [...prev, { id: generateId(), text: "", target: "" }])}
        >
          <Plus size={14} />
          {t("tpl.addExercise")}
        </Button>
        <Button variant="primary" size="sm" className="gap-2" onClick={handleSave}>
          <Save size={14} />
          {t("tpl.save")}
        </Button>
      </div>

    </Card>
  );
};
