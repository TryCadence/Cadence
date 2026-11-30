import type {
	AnalysisType,
	DetectionEvent,
	JobResultResponse,
	ProgressEvent,
} from "@cadence/client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createCadenceClient } from "./api";

export type StreamStatus =
	| "idle"
	| "connecting"
	| "streaming"
	| "complete"
	| "error";

export interface StreamingState {
	status: StreamStatus;
	progress: ProgressEvent | null;
	detections: DetectionEvent[];
	result: JobResultResponse | null;
	error: string | null;
	analysisType: AnalysisType | null;
	targetUrl: string;
}

export interface StreamingActions {
	startAnalysis: (type: AnalysisType, url: string, branch?: string) => void;
	cancel: () => void;
	reset: () => void;
}

const INITIAL_STATE: StreamingState = {
	status: "idle",
	progress: null,
	detections: [],
	result: null,
	error: null,
	analysisType: null,
	targetUrl: "",
};

export function useStreamingAnalysis(
	apiUrl: string,
): [StreamingState, StreamingActions] {
	const [state, setState] = useState<StreamingState>(INITIAL_STATE);
	const controllerRef = useRef<AbortController | null>(null);
	const client = useMemo(() => createCadenceClient(apiUrl), [apiUrl]);

	// Abort any in-flight stream when the component unmounts.
	useEffect(() => () => controllerRef.current?.abort(), []);

	const startAnalysis = useCallback(
		(type: AnalysisType, url: string, branch?: string) => {
			controllerRef.current?.abort();
			const controller = new AbortController();
			controllerRef.current = controller;

			setState({
				...INITIAL_STATE,
				status: "connecting",
				analysisType: type,
				targetUrl: url,
			});

			// Ignore updates from a stream that has since been replaced/cancelled.
			const update = (fn: (prev: StreamingState) => StreamingState) => {
				if (controllerRef.current === controller) setState(fn);
			};

			const stream =
				type === "repository"
					? client.streamRepository(
							{ repository_url: url, ...(branch && { branch }) },
							{ signal: controller.signal },
						)
					: client.streamWebsite({ url }, { signal: controller.signal });

			void client.consumeStream(stream, {
				onProgress: (event) =>
					update((prev) => ({ ...prev, status: "streaming", progress: event })),
				onDetection: (event) =>
					update((prev) => ({
						...prev,
						status: "streaming",
						detections: [...prev.detections, event],
					})),
				onResult: (result) =>
					update((prev) => ({ ...prev, status: "complete", result })),
				onError: (message) =>
					update((prev) => ({ ...prev, status: "error", error: message })),
			});
		},
		[client],
	);

	const cancel = useCallback(() => {
		controllerRef.current?.abort();
		controllerRef.current = null;
		setState((prev) => ({
			...prev,
			status: "idle",
			error: "Analysis cancelled",
		}));
	}, []);

	const reset = useCallback(() => {
		controllerRef.current?.abort();
		controllerRef.current = null;
		setState(INITIAL_STATE);
	}, []);

	return [state, { startAnalysis, cancel, reset }];
}
