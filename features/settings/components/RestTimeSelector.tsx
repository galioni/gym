import React, { useState } from "react";
import {
  MAX_REST_SECONDS,
  MIN_REST_SECONDS,
  getRestSeconds,
  setRestSeconds,
} from "../../../application/workout/restSetting";
import { Stepper } from "../../workout/guided/Stepper";
import { useT } from "../../i18n/useI18n";

/** Device setting for the countdown that starts after each set in the guided workout. */
export const RestTimeSelector: React.FC = () => {
  const t = useT();
  const [seconds, setSeconds] = useState(getRestSeconds);
  return (
    <Stepper
      value={seconds}
      step={15}
      min={MIN_REST_SECONDS}
      max={MAX_REST_SECONDS}
      decimals={0}
      label={t("settings.restTime")}
      unit={t("settings.restSeconds")}
      onChange={(value) => {
        setSeconds(value);
        setRestSeconds(value);
      }}
    />
  );
};
