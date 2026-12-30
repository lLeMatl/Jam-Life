import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";

export default defineConfig([
  // Keep the starter on the flat config export that actually runs under the pinned ESLint/Next toolchain.
  ...nextCoreWebVitals,
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
  {
    rules: {
      /**
       * Next 16 ships the React Compiler hook rules. Two of them are stricter
       * than this codebase's (deliberate) patterns, so they stay visible as
       * warnings instead of failing `npm run lint`:
       *
       * - `set-state-in-effect`: every data-loading surface here fetches on
       *   mount inside an effect and stores the result in state, with an
       *   `active` flag for cleanup. That is the documented pattern for
       *   client-side fetching without a data library; the rule flags the
       *   synchronously-called loader even when the state update happens after
       *   an `await`.
       * - `purity`: event handlers and imperative helpers legitimately read
       *   the clock (`Date.now()` when locking a scroll target). Render-time
       *   reads were fixed by using the shared clock context (`useNowMs`).
       *
       * Everything else in the React Compiler ruleset remains an error.
       */
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/purity": "warn",
      /**
       * The app renders user/business-supplied remote art inside `<img>` on
       * purpose: the static export runs with `images.unoptimized`, so
       * `next/image` would add no optimisation while breaking the canvas and
       * CSS-driven artwork. Sizing/`loading`/`decoding` are handled per tag.
       */
      "@next/next/no-img-element": "off",
    },
  },
]);
