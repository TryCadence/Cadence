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

const config = defineConfig(({ mode }) => ({
	define: {
		__CADENCE_VERSION__: JSON.stringify(latestTag()),
	},
	server: {
		port: 39249,
		host: "0.0.0.0",
		allowedHosts: ["noslop.tech"],
	},
	plugins: [
		devtools(),
		...(mode === "production"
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
