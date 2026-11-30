/**
 * Detection strategies shown on the site.
 *
 * The list and counts come from the Go strategy registry via
 * `@cadence/types/strategies` (regenerate with `bun run generate` at the repo
 * root). Only the short marketing copy below lives here, keyed by registry name.
 * `strategies.test.ts` fails if the two drift apart.
 */
import type { StrategyInfo } from "@cadence/types";
import {
	type StrategySource,
	strategies,
	strategiesManifest,
} from "@cadence/types/strategies";

export type { StrategySource };

export interface DisplayStrategy {
	id: string;
	name: string;
	desc: string;
	category: string;
}

/** Display copy, in the order strategies appear on the site. */
export const STRATEGY_COPY: Record<
	StrategySource,
	Record<string, { name: string; desc: string }>
> = {
	git: {
		velocity_analysis: {
			name: "Velocity Analysis",
			desc: "Lines added/removed per minute",
		},
		size_analysis: { name: "Size Analysis", desc: "Suspicious commit sizes" },
		timing_analysis: {
			name: "Timing Patterns",
			desc: "Rapid successive commits",
		},
		merge_commit_filter: {
			name: "Merge Commit Detection",
			desc: "Suspicious merge patterns",
		},
		file_dispersion_analysis: {
			name: "File Dispersion",
			desc: "Excessive files per commit",
		},
		ratio_analysis: {
			name: "Ratio Analysis",
			desc: "Addition/deletion ratios",
		},
		precision_analysis: {
			name: "Precision Analysis",
			desc: "Code structure consistency",
		},
		commit_message_analysis: {
			name: "Commit Messages",
			desc: "AI-like message patterns",
		},
		naming_pattern_analysis: {
			name: "Naming Patterns",
			desc: "Variable/function naming style",
		},
		structural_consistency_analysis: {
			name: "Structural Consistency",
			desc: "Code organization patterns",
		},
		burst_pattern_analysis: {
			name: "Burst Patterns",
			desc: "Rapid commit sequences",
		},
		error_handling_analysis: {
			name: "Error Handling",
			desc: "Exception pattern analysis",
		},
		template_pattern_analysis: {
			name: "Template Patterns",
			desc: "Boilerplate code detection",
		},
		file_extension_analysis: {
			name: "File Extensions",
			desc: "File type modification patterns",
		},
		StatisticalAnomaly: {
			name: "Statistical Anomalies",
			desc: "Outlier detection in metrics",
		},
		TimingAnomaly: { name: "Timing Anomalies", desc: "Unusual time patterns" },
		emoji_pattern_analysis: {
			name: "Emoji Usage",
			desc: "Excessive or unusual emoji patterns",
		},
		special_character_pattern_analysis: {
			name: "Special Characters",
			desc: "Overused hyphens, dashes, unusual punctuation",
		},
	},
	web: {
		overused_phrases: {
			name: "Overused Phrases",
			desc: '"in today\'s world", "furthermore"',
		},
		generic_language: {
			name: "Generic Language",
			desc: '"enhance", "empower", "streamline"',
		},
		excessive_structure: {
			name: "Excessive Structure",
			desc: "Rigid formatting patterns",
		},
		perfect_grammar: {
			name: "Perfect Grammar",
			desc: "Unnaturally perfect construction",
		},
		boilerplate_text: {
			name: "Boilerplate Text",
			desc: "Template-like content",
		},
		repetitive_patterns: {
			name: "Repetitive Patterns",
			desc: "Repeated sentence structures",
		},
		missing_nuance: {
			name: "Missing Nuance",
			desc: "Lack of specific details",
		},
		excessive_transitions: {
			name: "Excessive Transitions",
			desc: "Too many connector words",
		},
		uniform_sentence_length: {
			name: "Uniform Sentences",
			desc: "Consistent sentence length",
		},
		ai_vocabulary: {
			name: "AI Vocabulary",
			desc: "Characteristic AI word choices",
		},
		emoji_overuse: {
			name: "Emoji Overuse",
			desc: "Excessive or misplaced emojis",
		},
		special_characters: {
			name: "Special Characters",
			desc: "Unusual special character usage patterns",
		},
		missing_alt_text: {
			name: "Missing Alt Text",
			desc: "Images without accessibility descriptions",
		},
		semantic_html_issues: {
			name: "Semantic HTML",
			desc: "Divs instead of semantic tags",
		},
		accessibility_markers: {
			name: "Accessibility Markers",
			desc: "Missing aria-labels, roles, lang attributes",
		},
		heading_hierarchy_issues: {
			name: "Heading Hierarchy",
			desc: "Non-sequential heading levels",
		},
		hardcoded_values: {
			name: "Hardcoded Values",
			desc: "Fixed pixels, colors instead of variables",
		},
		form_issues: {
			name: "Form Issues",
			desc: "Missing labels, improper input types",
		},
		link_text_quality: {
			name: "Generic Link Text",
			desc: '"Click here", "Read more" patterns',
		},
		generic_styling: {
			name: "Generic Styling",
			desc: "Default colors, no custom theming",
		},
	},
};

export const registryStrategies: StrategyInfo[] = strategies;

/** "file_extension_analysis" / "TimingAnomaly" -> "File Extension Analysis" / "Timing Anomaly" */
export function humanizeStrategyName(id: string): string {
	return id
		.replace(/([a-z])([A-Z])/g, "$1 $2")
		.split(/[_\s]+/)
		.filter(Boolean)
		.map((w) => w[0].toUpperCase() + w.slice(1))
		.join(" ");
}

function forSource(source: StrategySource): DisplayStrategy[] {
	const copy = STRATEGY_COPY[source];
	const inRegistry = registryStrategies.filter((s) =>
		s.source_types?.includes(source),
	);
	const byId = new Map(inRegistry.map((s) => [s.name, s]));

	// Curated order first, then any new registry strategies that lack copy yet.
	const ordered = [
		...Object.keys(copy).filter((id) => byId.has(id)),
		...inRegistry.map((s) => s.name).filter((id) => !(id in copy)),
	];

	return ordered.map((id) => {
		const s = byId.get(id) as StrategyInfo;
		return {
			id,
			name: copy[id]?.name ?? humanizeStrategyName(id),
			desc: copy[id]?.desc ?? s.description,
			category: s.category,
		};
	});
}

export const gitStrategies = forSource("git");
export const webStrategies = forSource("web");

export const strategyCounts = {
	total: strategiesManifest.total,
	git: gitStrategies.length,
	web: webStrategies.length,
};
