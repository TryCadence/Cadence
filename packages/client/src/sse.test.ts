import { describe, expect, it } from "vitest";
import { parseSSE, type RawSSEMessage } from "./sse";
import { streamOf } from "./test-utils";

async function collect(stream: ReadableStream<Uint8Array>): Promise<RawSSEMessage[]> {
	const out: RawSSEMessage[] = [];
	for await (const msg of parseSSE(stream)) out.push(msg);
	return out;
}

describe("parseSSE", () => {
	it("parses events in a single chunk", async () => {
		const msgs = await collect(
			streamOf('event: progress\ndata: {"a":1}\n\nevent: result\ndata: {}\n\n'),
		);
		expect(msgs).toEqual([
			{ event: "progress", data: '{"a":1}' },
			{ event: "result", data: "{}" },
		]);
	});

	it("reassembles events split across chunks, including mid-line", async () => {
		const msgs = await collect(
			streamOf("event: prog", "ress\nda", 'ta: {"phase":"x"}', "\n", "\n"),
		);
		expect(msgs).toEqual([{ event: "progress", data: '{"phase":"x"}' }]);
	});

	it("handles CRLF and a CRLF split across chunks", async () => {
		const msgs = await collect(streamOf("event: a\r\ndata: 1\r", "\n\r\n"));
		expect(msgs).toEqual([{ event: "a", data: "1" }]);
	});

	it("joins multi-line data and accepts no space after the colon", async () => {
		const msgs = await collect(streamOf("event:x\ndata:line1\ndata: line2\n\n"));
		expect(msgs).toEqual([{ event: "x", data: "line1\nline2" }]);
	});

	it("skips heartbeat comments and events without data", async () => {
		const msgs = await collect(streamOf(":heartbeat\n\nevent: lonely\n\nevent: real\ndata: 1\n\n"));
		expect(msgs).toEqual([{ event: "real", data: "1" }]);
	});

	it("defaults the event name to 'message'", async () => {
		expect(await collect(streamOf("data: hi\n\n"))).toEqual([{ event: "message", data: "hi" }]);
	});

	it("discards an unterminated final event", async () => {
		expect(await collect(streamOf("event: a\ndata: 1\n\nevent: b\ndata: 2"))).toEqual([
			{ event: "a", data: "1" },
		]);
	});
});
