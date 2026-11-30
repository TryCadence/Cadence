/** Latest CLI release tag, injected at build time by vite.config.ts. */
declare const __CADENCE_VERSION__: string;

interface ImportMetaEnv {
	readonly VITE_CADENCE_API_URL?: string;
}
