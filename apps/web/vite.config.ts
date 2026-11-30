import { execSync } from "node:child_process";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import viteTsConfigPaths from "vite-tsconfig-paths";

/** Latest CLI release tag at build time; used until the GitHub API answers. */
function latestTag(): string {
	try {
		return execSync("git describe --tags --abbrev=0", {
			stdio: ["ignore", "pipe", "ignore"],
		})
			.toString()
			.trim();
	} catch {
		return process.env.CADENCE_VERSION || "v0.3.0";
	}
}

/**
 * Production build target:
 *   cloudflare (default)  Cloudflare Workers via wrangler
 *   node                  standalone server (Docker / Dokploy), see server.ts
 */
const deployTarget = process.env.DEPLOY_TARGET ?? "cloudflare";

const config = defineConfig(({ mode }) => ({
	define: {
		__CADENCE_VERSION__: JSON.stringify(latestTag()),
	},
	// Node target: bundle all dependencies into dist/server so the runtime
	// image needs no node_modules.
	ssr:
		mode === "production" && deployTarget === "node"
			? { noExternal: true }
			: undefined,
	server: {
		port: 39249,
		host: "0.0.0.0",
		allowedHosts: ["noslop.tech"],
	},
	plugins: [
		devtools(),
		...(mode === "production" && deployTarget === "cloudflare"
			? [
					cloudflare({
						configPath: "./wrangler.jsonc",
						viteEnvironment: { name: "ssr" },
					}),
				]
			: []),
		viteTsConfigPaths({
			projects: ["./tsconfig.json"],
		}),
		tailwindcss(),
		tanstackStart(),
		viteReact(),
	],
}));

export default config;
