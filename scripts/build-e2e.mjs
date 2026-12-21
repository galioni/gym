// Builds dist/ the way CI does for the e2e suite: placeholder Supabase values, so the specs' mocks of
// placeholder.supabase.co match. A plain `npm run build` bakes in .env.local / .env.production instead
// (real or local servers), which makes the sync specs fail with "No suitable key or wrong key type".
import { spawnSync } from "node:child_process";

const result = spawnSync("npx", ["vite", "build"], {
  stdio: "inherit",
  shell: true,
  env: {
    ...process.env,
    VITE_SUPABASE_URL: "https://placeholder.supabase.co",
    VITE_SUPABASE_ANON_KEY: "placeholder",
    VITE_SUPABASE_REDIRECT_URL: "http://localhost:5173",
  },
});
process.exit(result.status ?? 1);
