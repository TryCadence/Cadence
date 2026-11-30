import type {
	AnalysisResponse,
	AnalyzeRepositoryRequest,
	AnalyzeWebsiteRequest,
	HealthResponse,
	JobListResponse,
	JobResultResponse,
	JobStatusResponse,
	PluginListResponse,
	StatusResponse,
	StreamEvent,
	StreamEventMap,
} from "@cadence/types";
import { StreamEventTypes } from "@cadence/types";
import { CadenceApiError, CadenceNetworkError, isAbortError, isNetworkFailure } from "./errors";
import { parseSSE } from "./sse";

export interface CadenceClientOptions {
	/** API origin, e.g. "https://api.noslop.tech". Trailing slashes are ignored. */
	baseUrl: string;
	/** Custom fetch (tests, Workers service bindings). Defaults to globalThis.fetch. */
	fetch?: typeof fetch;
	/** Extra headers sent with every request. */
	headers?: Record<string, string>;
}

export interface RequestOptions {
	signal?: AbortSignal;
}

export interface WaitOptions extends RequestOptions {
	/** Delay between polls. Default 2000 ms. */
	intervalMs?: number;
	/** Give up after this long. Default 10 minutes. */
	timeoutMs?: number;
	/** Called with every intermediate status. */
	onUpdate?: (result: JobResultResponse) => void;
}

/** Callbacks for {@link CadenceClient.consumeStream}. */
export interface StreamHandlers {
	onProgress?: (event: StreamEventMap["progress"]) => void;
	onDetection?: (event: StreamEventMap["detection"]) => void;
	onResult?: (result: StreamEventMap["result"]) => void;
	onError?: (message: string) => void;
}

const KNOWN_EVENTS = new Set<string>(StreamEventTypes);

/** Typed client for the Cadence analysis API. */
export class CadenceClient {
	readonly baseUrl: string;
	private readonly fetchImpl: typeof fetch;
	private readonly headers: Record<string, string>;

	constructor(options: CadenceClientOptions) {
		this.baseUrl = options.baseUrl.replace(/\/+$/, "");
		this.fetchImpl = options.fetch ?? globalThis.fetch.bind(globalThis);
		this.headers = options.headers ?? {};
	}

	// ---- Health ----

	health(options?: RequestOptions): Promise<HealthResponse> {
		return this.request("GET", "/health", undefined, options);
	}

	/** Resolves true if the API answers /health with 2xx; never throws. */
	async isHealthy(options?: RequestOptions): Promise<boolean> {
		try {
			await this.health(options);
			return true;
		} catch {
			return false;
		}
	}

	// ---- Queued (polling) analysis ----

	analyzeRepository(
		body: AnalyzeRepositoryRequest,
		options?: RequestOptions,
	): Promise<AnalysisResponse> {
		return this.request("POST", "/api/analyze/repository", body, options);
	}

	analyzeWebsite(body: AnalyzeWebsiteRequest, options?: RequestOptions): Promise<AnalysisResponse> {
		return this.request("POST", "/api/analyze/website", body, options);
	}

	getResult(jobId: string, options?: RequestOptions): Promise<JobResultResponse> {
		return this.request("GET", `/api/results/${encodeURIComponent(jobId)}`, undefined, options);
	}

	/** Polls a queued job until it completes or fails. */
	async waitForResult(jobId: string, options: WaitOptions = {}): Promise<JobResultResponse> {
		const { intervalMs = 2000, timeoutMs = 10 * 60_000, onUpdate, signal } = options;
		const deadline = Date.now() + timeoutMs;

		while (true) {
			const result = await this.getResult(jobId, { signal });
			onUpdate?.(result);
			if (result.status === "completed") return result;
			if (result.status === "failed") {
				throw new CadenceApiError(
					200,
					JSON.stringify(result),
					`Analysis failed: ${result.error ?? "unknown error"}`,
				);
			}
			if (Date.now() + intervalMs > deadline) {
				throw new CadenceNetworkError(`Timed out waiting for job ${jobId}`);
			}
			await sleep(intervalMs, signal);
		}
	}

	// ---- Jobs, plugins, cache ----

	getJob(jobId: string, options?: RequestOptions): Promise<JobStatusResponse> {
		return this.request("GET", `/jobs/${encodeURIComponent(jobId)}`, undefined, options);
	}

	listJobs(limit = 50, options?: RequestOptions): Promise<JobListResponse> {
		return this.request("GET", `/jobs?limit=${limit}`, undefined, options);
	}

	listPlugins(options?: RequestOptions): Promise<PluginListResponse> {
		return this.request("GET", "/api/plugins", undefined, options);
	}

	clearCache(options?: RequestOptions): Promise<StatusResponse> {
		return this.request("POST", "/api/cache/clear", undefined, options);
	}

	// ---- Streaming (SSE) analysis ----

	/** Streams a repository analysis. Ends after a `result` or `error` event. */
	streamRepository(
		body: AnalyzeRepositoryRequest,
		options?: RequestOptions,
	): AsyncGenerator<StreamEvent> {
		return this.stream("/api/stream/repository", body, options);
	}

	/** Streams a website analysis. Ends after a `result` or `error` event. */
	streamWebsite(
		body: AnalyzeWebsiteRequest,
		options?: RequestOptions,
	): AsyncGenerator<StreamEvent> {
		return this.stream("/api/stream/website", body, options);
	}

	/**
	 * Drives a stream with callbacks. All failures (HTTP, network, server
	 * `error` events, streams that end early) are reported via `onError`;
	 * aborting via the signal is silent. Never throws.
	 */
	async consumeStream(stream: AsyncIterable<StreamEvent>, handlers: StreamHandlers): Promise<void> {
		try {
			for await (const ev of stream) {
				switch (ev.type) {
					case "progress":
						handlers.onProgress?.(ev.data);
						break;
					case "detection":
						handlers.onDetection?.(ev.data);
						break;
					case "result":
						handlers.onResult?.(ev.data);
						break;
					case "error":
						handlers.onError?.(ev.data.message || "Unknown error");
						break;
				}
			}
		} catch (err) {
			if (isAbortError(err)) return;
			handlers.onError?.(err instanceof Error ? err.message : String(err));
		}
	}

	private async *stream(
		path: string,
		body: unknown,
		options?: RequestOptions,
	): AsyncGenerator<StreamEvent> {
		const response = await this.send("POST", path, body, options, { Accept: "text/event-stream" });
		if (!response.body) {
			throw new CadenceNetworkError("No response body; this runtime does not support streaming.");
		}

		let terminal = false;
		try {
			for await (const msg of parseSSE(response.body)) {
				if (!KNOWN_EVENTS.has(msg.event)) continue;
				let data: unknown;
				try {
					data = JSON.parse(msg.data);
				} catch {
					continue; // ignore malformed payloads
				}
				const event = { type: msg.event, data } as StreamEvent;
				if (event.type === "result" || event.type === "error") terminal = true;
				yield event;
				if (terminal) return;
			}
		} catch (err) {
			if (isAbortError(err)) throw err;
			if (isNetworkFailure(err)) {
				throw new CadenceNetworkError(
					"The connection to the server was lost. The analysis may still be running, please try again.",
					{ cause: err },
				);
			}
			throw err;
		}

		if (!terminal) {
			throw new CadenceNetworkError(
				"The analysis stream ended unexpectedly without returning results. Please try again.",
			);
		}
	}

	// ---- Transport ----

	private async request<T>(
		method: string,
		path: string,
		body?: unknown,
		options?: RequestOptions,
	): Promise<T> {
		const response = await this.send(method, path, body, options, { Accept: "application/json" });
		return (await response.json()) as T;
	}

	private async send(
		method: string,
		path: string,
		body: unknown,
		options: RequestOptions | undefined,
		extraHeaders: Record<string, string>,
	): Promise<Response> {
		const headers: Record<string, string> = { ...this.headers, ...extraHeaders };
		if (body !== undefined) headers["Content-Type"] = "application/json";

		let response: Response;
		try {
			response = await this.fetchImpl(`${this.baseUrl}${path}`, {
				method,
				headers,
				body: body === undefined ? undefined : JSON.stringify(body),
				signal: options?.signal,
			});
		} catch (err) {
			if (isAbortError(err)) throw err;
			throw new CadenceNetworkError(
				`Unable to connect to the Cadence API at ${this.baseUrl}. The server may be offline or unreachable.`,
				{ cause: err },
			);
		}

		if (!response.ok) {
			const text = await response.text().catch(() => response.statusText);
			throw new CadenceApiError(response.status, text);
		}
		return response;
	}
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(signal.reason);
		const t = setTimeout(resolve, ms);
		signal?.addEventListener(
			"abort",
			() => {
				clearTimeout(t);
				reject(signal.reason);
			},
			{ once: true },
		);
	});
}
