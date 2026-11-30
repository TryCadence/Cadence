package webhook

import "github.com/TryCadence/Cadence/internal/api"

// Wire types live in internal/api (the source for generated TypeScript types).
// These aliases keep existing webhook code and tests using the short names.

const (
	StatusPending    = api.StatusPending
	StatusProcessing = api.StatusProcessing
	StatusCompleted  = api.StatusCompleted
	StatusFailed     = api.StatusFailed
)

const (
	SSEEventProgress  = api.EventProgress
	SSEEventDetection = api.EventDetection
	SSEEventResult    = api.EventResult
	SSEEventError     = api.EventError
)

type (
	JobResult                = api.JobResult
	Suspicion                = api.Suspicion
	WebPattern               = api.WebPattern
	AnalyzeRepositoryRequest = api.AnalyzeRepositoryRequest
	AnalyzeWebsiteRequest    = api.AnalyzeWebsiteRequest
	AnalysisResponse         = api.AnalysisResponse
	JobResultResponse        = api.JobResultResponse
	SSEProgressEvent         = api.ProgressEvent
	SSEDetectionEvent        = api.DetectionEvent
)

// errorJSON is the standard error body for non-2xx responses.
func errorJSON(msg string) api.ErrorResponse {
	return api.ErrorResponse{Error: msg}
}
