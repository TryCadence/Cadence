/**
 * @cadence/types: the Cadence API contract.
 *
 * Everything in `api.gen.ts` is generated from the Go structs in
 * apps/cli/internal/api. Edit those, then run `bun run generate`.
 */
export * from "./api.gen";

import type { StreamEventMap } from "./api.gen";

/** A parsed Server-Sent Event from a streaming analysis endpoint. */
export type StreamEvent = {
	[K in keyof StreamEventMap]: { type: K; data: StreamEventMap[K] };
}[keyof StreamEventMap];
