const { defineConfig } = require("eslint/config");
const expoConfig = require("eslint-config-expo/flat");

module.exports = defineConfig([
  expoConfig,
  {
    // Deno-resolved imports (jsr:, npm:) that ESLint can't follow; `deno check` covers this file.
    ignores: ["dist/*", ".expo/*", "supabase/functions/extract-tasks/*"],
  },
  {
    // The app shares exactly one module with the Edge Function. Anything else under supabase/
    // (handler, llm) is Deno-side code that must not end up in the app bundle.
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": ["error", {
        patterns: [{
          regex: "(^|/)supabase/(?!functions/_shared/extraction$)",
          message: "App code may import only supabase/functions/_shared/extraction from supabase/.",
        }],
      }],
    },
  },
]);
