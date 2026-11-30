import type { JobResultResponse, StreamEvent } from "@cadence/types";
import { describe, expect, it, vi } from "vitest";
import { CadenceClient } from "./client";
import { CadenceApiError, CadenceNetworkError, parseAnalysisError } from "./errors";
import { streamOf } from "./test-utils";

const json = (body: unknown, status = 200) =>
	new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

const sse = (...events: Array<[string, unknown]>) =>
	new Response(streamOf(...events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`)), {
		headers: { "Content-Type": "text/event-stream" },
	});

function client(handler: (url: string, init: RequestInit) => Response | Promise<Response>) {
	const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) =>
		handler(String(input), init ?? {}),
	);
	return { api: new CadenceClient({ baseUrl: "https://api.test/", fetch }), fetch };
}

async function collect(gen: AsyncIterable<StreamEvent>) {
	const out: StreamEvent[] = [];
	for await (const ev of gen) out.push(ev);
	return out;
}

const result: JobResultResponse = {
	job_id: "j1",
	status: "completed",
	analyzed_at: "2026-01-01T00:00:00Z",
};

describe("CadenceClient requests", () => {
	it("strips trailing slashes and sends JSON bodies", async () => {
		const { api, fetch } = client(() => json({ job_id: "j1", status: "pending" }, 202));
		const res = await api.analyzeRepository({
			repository_url: "https://github.com/a/b",
			branch: "main",
		});

		expect(res).toEqual({ job_id: "j1", status: "pending" });
		const [url, init] = fetch.mock.calls[0];
		expect(url).toBe("https://api.test/api/analyze/repository");
		expect(init?.method).toBe("POST");
		expect(JSON.parse(String(init?.body))).toEqual({
			repository_url: "https://github.com/a/b",
			branch: "main",
		});
		expect((init?.headers as Record<string, string>)["Content-Type"]).toBe("application/json");
	});

	it("turns ErrorResponse bodies into CadenceApiError", async () => {
		const { api } = client(() => json({ error: "repository_url is required" }, 400));
		const err = await api.analyzeRepository({ repository_url: "" }).catch((e) => e);
		expect(err).toBeInstanceOf(CadenceApiError);
		expect(err.status).toBe(400);
		expect(err.message).toBe("repository_url is required");
	});

	it("wraps connection failures in CadenceNetworkError", async () => {
		const { api } = client(() => {
			throw new TypeError("Failed to fetch");
		});
		await expect(api.health()).rejects.toBeInstanceOf(CadenceNetworkError);
		expect(await api.isHealthy()).toBe(false);
	});

	it("encodes job ids in paths", async () => {
		const { api, fetch } = client(() => json(result));
		await api.getResult("a/b");
		expect(fetch.mock.calls[0][0]).toBe("https://api.test/api/results/a%2Fb");
	});

	it("waitForResult polls until completed", async () => {
		const statuses = ["pending", "processing", "completed"];
		const { api } = client(() => json({ ...result, status: statuses.shift() }));
		const updates: string[] = [];
		const final = await api.waitForResult("j1", {
			intervalMs: 1,
			onUpdate: (r) => updates.push(r.status),
		});
		expect(final.status).toBe("completed");
		expect(updates).toEqual(["pending", "processing", "completed"]);
	});

	it("waitForResult throws on failed jobs", async () => {
		const { api } = client(() => json({ ...result, status: "failed", error: "clone failed" }));
		await expect(api.waitForResult("j1", { intervalMs: 1 })).rejects.toThrow(
			"Analysis failed: clone failed",
		);
	});
});

describe("CadenceClient streaming", () => {
	it("yields typed events and stops after the result", async () => {
		const { api } = client(() =>
			sse(
				["progress", { phase: "cloning", message: "Cloning" }],
				[
					"detection",
					{
						strategy: "s",
						detected: true,
						severity: "high",
						score: 1,
						category: "c",
						description: "d",
					},
				],
				["result", result],
				["progress", { phase: "late", message: "should not be yielded" }],
			),
		);
		const events = await collect(api.streamRepository({ repository_url: "x" }));
		expect(events.map((e) => e.type)).toEqual(["progress", "detection", "result"]);
	});

	it("ignores unknown events and malformed JSON", async () => {
		const { api } = client(
			() =>
				new Response(
					streamOf(
						'event: mystery\ndata: {}\n\nevent: progress\ndata: {oops\n\nevent: error\ndata: {"message":"boom"}\n\n',
					),
				),
		);
		expect(await collect(api.streamWebsite({ url: "x" }))).toEqual([
			{ type: "error", data: { message: "boom" } },
		]);
	});

	it("throws if the stream ends without a result or error", async () => {
		const { api } = client(() => sse(["progress", { phase: "x", message: "y" }]));
		await expect(collect(api.streamWebsite({ url: "x" }))).rejects.toThrow(/ended unexpectedly/);
	});

	it("consumeStream routes events to handlers and reports failures via onError", async () => {
		const { api } = client(() =>
			sse(["progress", { phase: "p", message: "m" }], ["result", result]),
		);
		const seen: string[] = [];
		await api.consumeStream(api.streamRepository({ repository_url: "x" }), {
			onProgress: (e) => seen.push(`progress:${e.phase}`),
			onResult: (r) => seen.push(`result:${r.job_id}`),
			onError: (m) => seen.push(`error:${m}`),
		});
		expect(seen).toEqual(["progress:p", "result:j1"]);

		const failing = client(() => json({ error: "url is required" }, 400));
		const errors: string[] = [];
		await failing.api.consumeStream(failing.api.streamWebsite({ url: "" }), {
			onError: (m) => errors.push(m),
		});
		expect(errors).toEqual(["url is required"]);
	});

	it("consumeStream is silent when aborted", async () => {
		const controller = new AbortController();
		const { api } = client((_url, init) => {
			controller.abort();
			throw init.signal?.reason ?? new DOMException("aborted", "AbortError");
		});
		const onError = vi.fn();
		await api.consumeStream(api.streamWebsite({ url: "x" }, { signal: controller.signal }), {
			onError,
		});
		expect(onError).not.toHaveBeenCalled();
	});
});

describe("parseAnalysisError", () => {
	it("recognises bot protection", () => {
		expect(parseAnalysisError("fetch failed: 403 Forbidden")).toMatchObject({
			title: "Website Blocked Analysis",
			isRetryable: false,
		});
	});

	it("falls back to the raw message", () => {
		expect(parseAnalysisError("weird")).toMatchObject({
			title: "Analysis Failed",
			message: "weird",
		});
	});
});
