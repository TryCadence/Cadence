/**
 * End-to-end smoke test against a running API.
 *   bun scripts/smoke.ts [baseUrl] [websiteUrl]
 */
import { CadenceClient } from "../src";

const baseUrl = process.argv[2] ?? "http://localhost:8000";
const target = process.argv[3] ?? "https://example.com";
const api = new CadenceClient({ baseUrl });

const health = await api.health();
console.log("health:", health.status);

const counts: Record<string, number> = {};
let resultSeen = false;
await api.consumeStream(api.streamWebsite({ url: target }), {
	onProgress: (e) => {
		counts.progress = (counts.progress ?? 0) + 1;
		console.log(`progress: ${e.phase} ${e.message}`);
	},
	onDetection: () => {
		counts.detection = (counts.detection ?? 0) + 1;
	},
	onResult: (r) => {
		resultSeen = true;
		console.log(
			`result: ${r.assessment} | words=${r.word_count} flagged=${r.web_patterns?.length ?? 0} passed=${r.passed_patterns?.length ?? 0}`,
		);
	},
	onError: (m) => {
		console.error("error:", m);
		process.exitCode = 1;
	},
});
console.log("events:", counts);
if (!resultSeen) process.exitCode = 1;
