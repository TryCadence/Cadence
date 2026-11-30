/** Thrown when the API returns a non-2xx response. */
export class CadenceApiError extends Error {
	readonly status: number;
	readonly body: string;

	constructor(status: number, body: string, message?: string) {
		super(message ?? (extractErrorMessage(body) || `Request failed with status ${status}`));
		this.name = "CadenceApiError";
		this.status = status;
		this.body = body;
	}
}

/** Thrown when the API can't be reached or a stream breaks off. */
export class CadenceNetworkError extends Error {
	constructor(message: string, options?: { cause?: unknown }) {
		super(message, options);
		this.name = "CadenceNetworkError";
	}
}

/** Pulls `error` out of an ErrorResponse JSON body, if it is one. */
export function extractErrorMessage(body: string): string {
	try {
		const parsed: unknown = JSON.parse(body);
		if (
			parsed &&
			typeof parsed === "object" &&
			"error" in parsed &&
			typeof parsed.error === "string"
		) {
			return parsed.error;
		}
	} catch {
		// not JSON
	}
	return body.trim();
}

/**
 * Network failures surface differently per runtime:
 * Chrome "Failed to fetch", Firefox "NetworkError when attempting to fetch
 * resource.", Safari "Load failed" / "The Internet connection appears to be
 * offline.", Node/undici "fetch failed".
 */
export function isNetworkFailure(err: unknown): boolean {
	if (!(err instanceof Error)) return false;
	const m = err.message.toLowerCase();
	return (
		m.includes("network") ||
		m.includes("failed to fetch") ||
		m.includes("fetch failed") ||
		m.includes("load failed") ||
		m.includes("internet connection") ||
		m.includes("net::")
	);
}

export function isAbortError(err: unknown): boolean {
	return (
		(err instanceof DOMException || err instanceof Error) &&
		(err.name === "AbortError" || err.name === "TimeoutError")
	);
}

/** User-facing explanation of an analysis failure. */
export interface ParsedError {
	title: string;
	message: string;
	suggestion?: string;
	isRetryable: boolean;
}

const RULES: Array<{ test: (s: string) => boolean; result: ParsedError }> = [
	{
		test: (s) => s.includes("403") || s.includes("forbidden"),
		result: {
			title: "Website Blocked Analysis",
			message:
				"The website appears to have bot protection enabled (Cloudflare, WAF, or similar) that prevented analysis.",
			suggestion:
				"Try analyzing a different website, or check if the site is publicly accessible without special headers.",
			isRetryable: false,
		},
	},
	{
		test: (s) => s.includes("404") || s.includes("not found"),
		result: {
			title: "Website Not Found",
			message: "The URL could not be reached or no longer exists.",
			suggestion: "Verify the URL is correct and the website is online.",
			isRetryable: true,
		},
	},
	{
		test: (s) => s.includes("timeout") || s.includes("timed out"),
		result: {
			title: "Connection Timeout",
			message: "The request took too long and was cancelled.",
			suggestion: "The website may be slow or unresponsive. Try again in a moment.",
			isRetryable: true,
		},
	},
	{
		test: (s) =>
			s.includes("dns") ||
			s.includes("net::") ||
			s.includes("econnrefused") ||
			s.includes("enotfound"),
		result: {
			title: "Network Error",
			message: "Could not connect to the website due to a network issue.",
			suggestion: "Check if the domain name is correct and the website is online.",
			isRetryable: true,
		},
	},
	{
		test: (s) => s.includes("ssl") || s.includes("certificate") || s.includes("tls"),
		result: {
			title: "SSL/Certificate Error",
			message: "The website has an SSL certificate issue.",
			suggestion: "The website's SSL certificate may be invalid or expired.",
			isRetryable: false,
		},
	},
	{
		test: (s) => s.includes("rate limit") || s.includes("429"),
		result: {
			title: "Rate Limited",
			message: "Too many requests were sent too quickly.",
			suggestion: "Please wait a moment before trying again.",
			isRetryable: true,
		},
	},
	{
		test: (s) => s.includes("failed to fetch"),
		result: {
			title: "Failed to Fetch",
			message:
				"Could not fetch the website. This may be due to network issues or website protection.",
			suggestion: "Check your internet connection or try analyzing a different website.",
			isRetryable: true,
		},
	},
];

/** Maps a raw error string from the API to a friendly title/message/suggestion. */
export function parseAnalysisError(errorText: string): ParsedError {
	const lower = errorText.toLowerCase();
	for (const rule of RULES) {
		if (rule.test(lower)) {
			return { ...rule.result };
		}
	}
	return {
		title: "Analysis Failed",
		message: errorText || "An unknown error occurred during analysis.",
		suggestion: "Please try again or contact support if the issue persists.",
		isRetryable: true,
	};
}
