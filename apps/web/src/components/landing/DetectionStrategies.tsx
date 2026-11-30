import { GitBranch, Globe } from "lucide-react";
import { useState } from "react";
import {
	gitStrategies,
	type StrategySource,
	strategyCounts,
	webStrategies,
} from "../../lib/strategies";

const tabClass = (active: boolean) =>
	`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-medium transition-all ${
		active
			? "bg-white/10 text-white border border-white/20"
			: "bg-white/2 text-white/50 border border-white/5 hover:bg-white/5 hover:text-white/70"
	}`;

/** Git/Web tabbed grid of detection strategies. Data comes from the Go registry. */
export function StrategyBrowser() {
	const [activeTab, setActiveTab] = useState<StrategySource>("git");
	const strategies = activeTab === "git" ? gitStrategies : webStrategies;

	return (
		<>
			<div className="flex justify-center gap-2 mb-8">
				<button
					type="button"
					onClick={() => setActiveTab("git")}
					className={tabClass(activeTab === "git")}
				>
					<GitBranch className="w-4 h-4" />
					Git Repository
					<span className="px-1.5 py-0.5 rounded bg-white/10 text-xs">
						{strategyCounts.git}
					</span>
				</button>
				<button
					type="button"
					onClick={() => setActiveTab("web")}
					className={tabClass(activeTab === "web")}
				>
					<Globe className="w-4 h-4" />
					Web Content
					<span className="px-1.5 py-0.5 rounded bg-white/10 text-xs">
						{strategyCounts.web}
					</span>
				</button>
			</div>

			<div className="rounded-xl bg-white/2 border border-white/5 p-8">
				<div className="grid grid-cols-2 md:grid-cols-4 gap-6">
					{strategies.map((strategy) => (
						<div key={strategy.id} className="space-y-1">
							<div className="text-sm font-medium text-white/90">
								{strategy.name}
							</div>
							<div className="text-xs text-white/40">{strategy.desc}</div>
						</div>
					))}
				</div>
			</div>
		</>
	);
}

export function DetectionStrategies() {
	return (
		<section className="py-20 px-6">
			<div className="max-w-4xl mx-auto">
				<div className="text-center mb-12">
					<h2 className="text-3xl md:text-4xl font-bold text-white mb-4">
						Detection Strategies
					</h2>
					<p className="text-base text-white/50 max-w-2xl mx-auto">
						{strategyCounts.total} specialized detection strategies combining
						pattern analysis with statistical markers
					</p>
				</div>
				<StrategyBrowser />
			</div>
		</section>
	);
}
