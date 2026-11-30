package webhook

import "time"

// WebhookJob represents an analysis job triggered by a webhook event
type WebhookJob struct {
	ID        string
	EventType string // "push", "pull_request", etc.
	RepoURL   string
	RepoName  string
	Branch    string
	Commits   []WebhookCommit
	Author    string
	Timestamp time.Time
	Status    string // StatusPending, StatusProcessing, StatusCompleted, StatusFailed
	Error     string
	Progress  string // Current step being processed (e.g., "cloning", "analyzing", "detecting")
	Result    *JobResult
}

// WebhookCommit represents a commit from webhook payload
type WebhookCommit struct {
	Hash      string
	Message   string
	Author    string
	Email     string
	Timestamp time.Time
	Added     []string
	Modified  []string
	Removed   []string
}

type GithubPushPayload struct {
	Ref        string `json:"ref"`
	Before     string `json:"before"`
	After      string `json:"after"`
	Repository struct {
		ID       int    `json:"id"`
		Name     string `json:"name"`
		FullName string `json:"full_name"`
		URL      string `json:"clone_url"`
	} `json:"repository"`
	Pusher struct {
		Name  string `json:"name"`
		Email string `json:"email"`
	} `json:"pusher"`
	Commits []struct {
		ID        string `json:"id"`
		Message   string `json:"message"`
		Timestamp string `json:"timestamp"`
		Author    struct {
			Name  string `json:"name"`
			Email string `json:"email"`
		} `json:"author"`
		Added    []string `json:"added"`
		Modified []string `json:"modified"`
		Removed  []string `json:"removed"`
	} `json:"commits"`
}
