/** A raw Server-Sent Event: the `event:` name and the joined `data:` lines. */
export interface RawSSEMessage {
	event: string;
	data: string;
}

/**
 * Parses a Server-Sent Events byte stream (per the WHATWG spec's line rules):
 * handles CRLF/CR/LF line endings, multi-line `data:`, optional space after the
 * colon, and `:` comment lines (used by the server as heartbeats).
 */
export async function* parseSSE(body: ReadableStream<Uint8Array>): AsyncGenerator<RawSSEMessage> {
	const reader = body.getReader();
	const decoder = new TextDecoder();
	let buffer = "";
	let event = "";
	let data: string[] = [];

	const dispatch = (): RawSSEMessage | null => {
		const msg = data.length > 0 ? { event: event || "message", data: data.join("\n") } : null;
		event = "";
		data = [];
		return msg;
	};

	try {
		while (true) {
			const { done, value } = await reader.read();
			buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });

			// Process every complete line; keep a trailing partial line buffered.
			// A lone trailing "\r" might be the first half of "\r\n", so wait for more.
			let consumed = 0;
			for (const match of buffer.matchAll(/\r\n|\r(?!$)|\n/g)) {
				const line = buffer.slice(consumed, match.index);
				consumed = match.index + match[0].length;

				if (line === "") {
					const msg = dispatch();
					if (msg) yield msg;
					continue;
				}
				if (line.startsWith(":")) continue;

				const colon = line.indexOf(":");
				const field = colon === -1 ? line : line.slice(0, colon);
				let value = colon === -1 ? "" : line.slice(colon + 1);
				if (value.startsWith(" ")) value = value.slice(1);

				if (field === "event") event = value;
				else if (field === "data") data.push(value);
				// `id` and `retry` are not used by the Cadence API.
			}
			buffer = buffer.slice(consumed);

			if (done) {
				if (buffer.endsWith("\r")) buffer = buffer.slice(0, -1);
				// Per spec, an unterminated final event is discarded.
				return;
			}
		}
	} finally {
		reader.releaseLock();
	}
}
