// Package api defines the JSON wire format of the Cadence HTTP API.
//
// Every request body, response body and SSE event payload the server sends or
// accepts is declared here. TypeScript types for @cadence/types are generated
// from this package (see tools/tsgen), so changing a struct here changes the
// client contract. Keep it free of behaviour: data shapes only.
//
// Field tag `ts:"Name"` overrides the generated TypeScript type for that field
// (used to narrow plain strings to the string-literal unions below).
package api

import (
	"time"

	"github.com/TryCadence/Cadence/internal/analysis"
)

// ---------------------------------------------------------------------------
// Enumerations (exported to TypeScript as string-literal unions)
// ---------------------------------------------------------------------------

// Job status values.
const (
	StatusPending    = "pending"
	StatusProcessing = "processing"
	StatusCompleted  = "completed"
	StatusFailed     = "failed"
)

// JobStatuses lists every job status value.
var JobStatuses = []string{StatusPending, StatusProcessing, StatusCompleted, StatusFailed}

// SSE event names (the `event:` line of each Server-Sent Event).
const (
	EventProgress  = "progress"
	EventDetection = "detection"
	EventResult    = "result"
	EventError     = "error"
)

// StreamEventTypes lists every SSE event name.
var StreamEventTypes = []string{EventProgress, EventDetection, EventResult, EventError}

// Analysis source types.
const (
	SourceRepository = "repository"
	SourceWebsite    = "website"
)

// AnalysisTypes lists every analysis source type accepted by the API.
var AnalysisTypes = []string{SourceRepository, SourceWebsite}

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

// AnalyzeRepositoryRequest is the body of POST /api/analyze/repository and
// POST /api/stream/repository.
type AnalyzeRepositoryRequest struct {
	RepositoryURL string `json:"repository_url"`
	Branch        string `json:"branch,omitempty"`
}

// AnalyzeWebsiteRequest is the body of POST /api/analyze/website and
// POST /api/stream/website.
type AnalyzeWebsiteRequest struct {
	URL string `json:"url"`
}

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

// ErrorResponse is returned with any 4xx/5xx status.
type ErrorResponse struct {
	Error string `json:"error"`
}

// AnalysisResponse is returned (202) when an analysis job is queued.
type AnalysisResponse struct {
	JobID  string `json:"job_id"`
	Status string `json:"status" ts:"JobStatus"`
}

// HealthResponse is returned by GET /health.
type HealthResponse struct {
	Status string    `json:"status"`
	Time   time.Time `json:"time"`
}

// Suspicion is one flagged commit in a repository analysis.
type Suspicion struct {
	CommitHash  string   `json:"commit_hash"`
	CommitIndex int      `json:"commit_index"`
	Message     string   `json:"message"`
	Severity    string   `json:"severity"`
	Reasons     []string `json:"reasons"`
	Score       float64  `json:"score"`
}

// WebPattern is one web content strategy result (flagged or passed).
type WebPattern struct {
	Type        string   `json:"type"`
	Severity    float64  `json:"severity"`
	Description string   `json:"description"`
	Examples    []string `json:"examples,omitempty"`
	Passed      bool     `json:"passed"`
}

// JobResultResponse is the full analysis result. It is returned by
// GET /api/results/:id and sent as the SSE `result` event.
// Repository and website analyses populate different subsets of fields.
type JobResultResponse struct {
	JobID    string `json:"job_id"`
	Status   string `json:"status" ts:"JobStatus"`
	Error    string `json:"error,omitempty"`
	Progress string `json:"progress,omitempty"`

	// Repository fields
	RepoName          string      `json:"repo_name,omitempty"`
	TotalCommits      int         `json:"total_commits,omitempty"`
	SuspiciousCommits int         `json:"suspicious_commits,omitempty"`
	Suspicions        []Suspicion `json:"suspicions,omitempty"`
	Velocity          string      `json:"velocity,omitempty"`
	TimeSpan          string      `json:"time_span,omitempty"`
	UniqueAuthors     int         `json:"unique_authors,omitempty"`
	AverageCommitSize int         `json:"average_commit_size,omitempty"`
	OverallSuspicion  float64     `json:"overall_suspicion,omitempty"`

	// Website fields
	URL             string       `json:"url,omitempty"`
	WordCount       int          `json:"word_count,omitempty"`
	CharacterCount  int          `json:"character_count,omitempty"`
	HeadingCount    int          `json:"heading_count,omitempty"`
	Headings        []string     `json:"headings,omitempty"`
	QualityScore    float64      `json:"quality_score,omitempty"`
	ConfidenceScore int          `json:"confidence_score,omitempty"`
	SuspicionRate   float64      `json:"suspicion_rate,omitempty"`
	PatternCount    int          `json:"pattern_count,omitempty"`
	Assessment      string       `json:"assessment,omitempty"`
	WebPatterns     []WebPattern `json:"web_patterns,omitempty"`
	PassedPatterns  []WebPattern `json:"passed_patterns,omitempty"`

	// Cross-source metrics
	ItemsAnalyzed  int     `json:"items_analyzed,omitempty"`
	ItemsFlagged   int     `json:"items_flagged,omitempty"`
	StrategiesUsed int     `json:"strategies_used,omitempty"`
	StrategiesHit  int     `json:"strategies_hit,omitempty"`
	AverageScore   float64 `json:"average_score,omitempty"`
	CoverageRate   float64 `json:"coverage_rate,omitempty"`

	// Common
	AnalyzedAt time.Time `json:"analyzed_at,omitempty"`
}

// JobResult is the stored result of a queued (webhook or polling) job.
type JobResult struct {
	JobID             string      `json:"job_id"`
	RepoName          string      `json:"repo_name,omitempty"`
	URL               string      `json:"url,omitempty"`
	TotalCommits      int         `json:"total_commits,omitempty"`
	SuspiciousCommits int         `json:"suspicious_commits,omitempty"`
	Suspicions        []Suspicion `json:"suspicions,omitempty"`
	AnalyzedAt        time.Time   `json:"analyzed_at"`
	// Timing fields
	StartedAt   time.Time `json:"started_at"`
	CompletedAt time.Time `json:"completed_at"`
	DurationMs  int64     `json:"duration_ms"`
	// Git-specific fields
	Velocity          string  `json:"velocity,omitempty"`
	TimeSpan          string  `json:"time_span,omitempty"`
	UniqueAuthors     int     `json:"unique_authors,omitempty"`
	AverageCommitSize int     `json:"average_commit_size,omitempty"`
	OverallSuspicion  float64 `json:"overall_suspicion,omitempty"`
	// Web-specific fields
	WordCount       int          `json:"word_count,omitempty"`
	CharacterCount  int          `json:"character_count,omitempty"`
	HeadingCount    int          `json:"heading_count,omitempty"`
	Headings        []string     `json:"headings,omitempty"`
	QualityScore    float64      `json:"quality_score,omitempty"`
	ConfidenceScore int          `json:"confidence_score,omitempty"`
	SuspicionRate   float64      `json:"suspicion_rate,omitempty"`
	PatternCount    int          `json:"pattern_count,omitempty"`
	Assessment      string       `json:"assessment,omitempty"`
	WebPatterns     []WebPattern `json:"web_patterns,omitempty"`
	PassedPatterns  []WebPattern `json:"passed_patterns,omitempty"`
	// Cross-source metrics
	ItemsAnalyzed  int     `json:"items_analyzed,omitempty"`
	ItemsFlagged   int     `json:"items_flagged,omitempty"`
	StrategiesUsed int     `json:"strategies_used,omitempty"`
	StrategiesHit  int     `json:"strategies_hit,omitempty"`
	AverageScore   float64 `json:"average_score,omitempty"`
	CoverageRate   float64 `json:"coverage_rate,omitempty"`
}

// JobStatusResponse is returned by GET /jobs/:id.
type JobStatusResponse struct {
	ID        string     `json:"id"`
	Status    string     `json:"status" ts:"JobStatus"`
	Repo      string     `json:"repo"`
	Branch    string     `json:"branch"`
	Timestamp time.Time  `json:"timestamp"`
	Error     string     `json:"error"`
	Result    *JobResult `json:"result"`
}

// JobSummary is one entry in GET /jobs.
type JobSummary struct {
	ID        string    `json:"id"`
	Status    string    `json:"status" ts:"JobStatus"`
	Repo      string    `json:"repo"`
	Branch    string    `json:"branch"`
	Timestamp time.Time `json:"timestamp"`
	Author    string    `json:"author"`
}

// JobListResponse is returned by GET /jobs.
type JobListResponse struct {
	Total int          `json:"total"`
	Jobs  []JobSummary `json:"jobs"`
}

// StatusResponse is a bare acknowledgement, e.g. POST /api/cache/clear or a
// queued GitLab webhook.
type StatusResponse struct {
	Status string `json:"status"`
}

// StrategyInfo describes one detection strategy.
type StrategyInfo = analysis.StrategyInfo

// PluginListResponse is returned by GET /api/plugins.
type PluginListResponse struct {
	Plugins []StrategyInfo `json:"plugins"`
	Count   int            `json:"count"`
}

// StrategiesManifest is the output of `cadence strategies --json`.
type StrategiesManifest struct {
	Total      int            `json:"total"`
	Counts     map[string]int `json:"counts"`
	Strategies []StrategyInfo `json:"strategies"`
}

// ---------------------------------------------------------------------------
// SSE event payloads (POST /api/stream/{repository,website})
// ---------------------------------------------------------------------------

// ProgressEvent is the payload of the SSE `progress` event.
type ProgressEvent struct {
	Phase     string  `json:"phase"`
	Message   string  `json:"message"`
	Current   int     `json:"current,omitempty"`
	Total     int     `json:"total,omitempty"`
	ElapsedMs int64   `json:"elapsed_ms,omitempty"`
	Percent   float64 `json:"percent,omitempty"`
}

// DetectionEvent is the payload of the SSE `detection` event.
type DetectionEvent struct {
	Strategy    string   `json:"strategy"`
	Detected    bool     `json:"detected"`
	Severity    string   `json:"severity"`
	Score       float64  `json:"score"`
	Category    string   `json:"category"`
	Description string   `json:"description"`
	Examples    []string `json:"examples,omitempty"`
}

// ErrorEvent is the payload of the SSE `error` event.
type ErrorEvent struct {
	Message string `json:"message"`
}
