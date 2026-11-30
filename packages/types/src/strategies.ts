import type { StrategiesManifest, StrategyInfo } from "./api.gen";
import manifest from "./strategies.gen.json";

export type StrategySource = "git" | "web";

export const strategiesManifest: StrategiesManifest = manifest;

export const strategies: StrategyInfo[] = manifest.strategies;

export function strategiesForSource(source: StrategySource): StrategyInfo[] {
	return strategies.filter((s) => s.source_types?.includes(source));
}
