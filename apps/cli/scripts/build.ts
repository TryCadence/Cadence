#!/usr/bin/env bun
// Usage: bun scripts/build.ts [--all]. Set CADENCE_VERSION to override the git tag.
import { $ } from "bun";
import { mkdirSync } from "node:fs";

const MODULE = "github.com/TryCadence/Cadence";
const TARGETS = [
	["linux", "amd64"],
	["linux", "arm64"],
	["darwin", "amd64"],
	["darwin", "arm64"],
	["windows", "amd64"],
] as const;

async function git(args: string[], fallback: string): Promise<string> {
	try {
		const out = await $`git ${args}`.quiet().text();
		return out.trim() || fallback;
	} catch {
		return fallback;
	}
}

const version =
	process.env.CADENCE_VERSION ||
	(await git(["describe", "--tags", "--abbrev=0"], "v0.0.0-dev"));
const commit = process.env.CADENCE_COMMIT || (await git(["rev-parse", "--short=8", "HEAD"], "unknown"));
const buildTime = new Date().toISOString().replace(/\.\d+Z$/, "Z");

const ldflags = [
	"-s -w",
	`-X ${MODULE}/internal/version.Version=${version}`,
	`-X ${MODULE}/internal/version.GitCommit=${commit}`,
	`-X ${MODULE}/internal/version.BuildTime=${buildTime}`,
].join(" ");

async function build(goos: string, goarch: string, out: string) {
	console.log(`  ${goos}/${goarch} -> ${out}`);
	await $`go build -trimpath -ldflags=${ldflags} -o ${out} ./cmd/cadence`.env({
		...process.env,
		GOOS: goos,
		GOARCH: goarch,
		CGO_ENABLED: "0",
	});
}

mkdirSync("bin", { recursive: true });
console.log(`Building Cadence ${version} (${commit})`);

if (process.argv.includes("--all")) {
	for (const [goos, goarch] of TARGETS) {
		const ext = goos === "windows" ? ".exe" : "";
		await build(goos, goarch, `bin/cadence-${goos}-${goarch}${ext}`);
	}
} else {
	const goos = (await $`go env GOOS`.text()).trim();
	const goarch = (await $`go env GOARCH`.text()).trim();
	await build(goos, goarch, `bin/cadence${goos === "windows" ? ".exe" : ""}`);
}
