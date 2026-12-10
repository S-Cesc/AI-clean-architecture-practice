import { fileURLToPath, URL } from "node:url";
import { defineConfig } from "vitest/config";

// `tsc` honors tsconfig `paths`, but Vitest (esbuild/vite) does NOT:
// it needs a matching `resolve.alias`. Keep in sync with tsconfig `paths`
// (`@/*` -> `./src/*`).
export default defineConfig({
	resolve: {
		alias: {
			"@": fileURLToPath(new URL("./src", import.meta.url)),
		},
	},
});
