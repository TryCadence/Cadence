import { strategiesManifest as manifest } from "@cadence/types/strategies";
import { describe, expect, it } from "vitest";
import {
	gitStrategies,
	humanizeStrategyName,
	registryStrategies,
	STRATEGY_COPY,
	type StrategySource,
	strategyCounts,
	webStrategies,
} from "./strategies";

const sources: StrategySource[] = ["git", "web"];

describe("strategies manifest", () => {
	it("counts match the registry", () => {
		expect(strategyCounts.total).toBe(registryStrategies.length);
		expect(strategyCounts.git + strategyCounts.web).toBe(strategyCounts.total);
		expect(strategyCounts.git).toBe(manifest.counts?.git);
		expect(strategyCounts.web).toBe(manifest.counts?.web);
	});

	it.each(sources)(
		"every %s strategy in the registry has site copy",
		(source) => {
			const missing = registryStrategies
				.filter((s) => s.source_types?.includes(source))
				.map((s) => s.name)
				.filter((name) => !(name in STRATEGY_COPY[source]));
			expect(missing, "add copy for these in src/lib/strategies.ts").toEqual(
				[],
			);
		},
	);

	it.each(sources)("%s site copy only references real strategies", (source) => {
		const known = new Set(
			registryStrategies
				.filter((s) => s.source_types?.includes(source))
				.map((s) => s.name),
		);
		const stale = Object.keys(STRATEGY_COPY[source]).filter(
			(id) => !known.has(id),
		);
		expect(stale, "these were removed from the Go registry").toEqual([]);
	});

	it("display lists have unique ids", () => {
		for (const list of [gitStrategies, webStrategies]) {
			expect(new Set(list.map((s) => s.id)).size).toBe(list.length);
		}
	});
});

describe("humanizeStrategyName", () => {
	it("handles snake_case and CamelCase", () => {
		expect(humanizeStrategyName("file_extension_analysis")).toBe(
			"File Extension Analysis",
		);
		expect(humanizeStrategyName("TimingAnomaly")).toBe("Timing Anomaly");
	});
});
