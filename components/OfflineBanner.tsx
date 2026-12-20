import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";
import { useT } from "../features/i18n/useI18n";

export function OfflineBanner() {
  const t = useT();
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== "undefined" ? navigator.onLine : true
  );

  useEffect(() => {
    const online = () => setIsOnline(true);
    const offline = () => setIsOnline(false);
    window.addEventListener("online", online);
    window.addEventListener("offline", offline);
    return () => {
      window.removeEventListener("online", online);
      window.removeEventListener("offline", offline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex items-center justify-center gap-2 bg-amber-500/15 border-b border-amber-500/25 px-4 py-2 text-xs text-warningText font-medium"
    >
      <WifiOff size={13} className="shrink-0" />
      {t("banner.offline")}
    </div>
  );
}
