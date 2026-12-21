import React, { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "../../../../components/ui/Button";
import { CreateSessionTypeResult } from "../../../../application/workout/sessionTypes/sessionTypeRules";
import { useT } from "../../../i18n/useI18n";

interface SessionTypeCreateFormProps {
  onCreateSessionType: (label: string) => Promise<CreateSessionTypeResult>;
  onCreated: (sessionType: string) => void;
  onShowMessage: (result: CreateSessionTypeResult) => void;
}

export const SessionTypeCreateForm: React.FC<SessionTypeCreateFormProps> = ({
  onCreateSessionType,
  onCreated,
  onShowMessage,
}) => {
  const t = useT();
  const [label, setLabel] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (isSubmitting) {
      return;
    }

    setIsSubmitting(true);
    const result = await onCreateSessionType(label);
    onShowMessage(result);
    setLabel("");
    if (result.status === "success" && result.sessionType) {
      onCreated(result.sessionType);
    }
    setIsSubmitting(false);
  };

  return (
    <>
      <input
        type="text"
        value={label}
        onChange={(event) => setLabel(event.target.value)}
        placeholder={t("tpl.newSessionType")}
        className="bg-background/70 border border-border rounded-xl px-3 py-2 text-sm text-label focus:ring-2 focus:ring-primary/50 outline-none"
      />
      <Button
        variant="secondary"
        size="sm"
        className="min-h-11 gap-2"
        onClick={() => void handleSubmit()}
        disabled={isSubmitting || label.trim().length === 0}
      >
        <Plus size={14} />
        {t("tpl.addSessionType")}
      </Button>
    </>
  );
};