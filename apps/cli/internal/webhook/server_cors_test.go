package webhook

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func corsHeader(t *testing.T, allowed, origin string) string {
	t.Helper()
	srv, err := NewServer(&ServerConfig{WebhookSecret: "s", AllowedOrigins: allowed}, NewDefaultProcessor())
	if err != nil {
		t.Fatal(err)
	}
	req := httptest.NewRequest(http.MethodGet, "/health", http.NoBody)
	req.Header.Set("Origin", origin)
	resp, err := srv.GetApp().Test(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	return resp.Header.Get("Access-Control-Allow-Origin")
}

func TestCORSAllowlist(t *testing.T) {
	const site = "https://noslop.tech"
	allow := site + ",https://www.noslop.tech"

	if got := corsHeader(t, allow, site); got != site {
		t.Errorf("allowed origin: got %q, want %q", got, site)
	}
	if got := corsHeader(t, allow, "https://evil.example"); got != "" {
		t.Errorf("disallowed origin: got %q, want no header", got)
	}
	if got := corsHeader(t, "", "https://anything.example"); got != "*" {
		t.Errorf("default: got %q, want *", got)
	}
}
