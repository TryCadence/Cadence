package config

import "testing"

// Nested keys must be settable from the environment (webhook.secret ->
// CADENCE_WEBHOOK_SECRET). The Docker image and Dokploy deploy rely on this.
func TestLoadReadsNestedKeysFromEnv(t *testing.T) {
	t.Setenv("CADENCE_WEBHOOK_SECRET", "from-env")
	t.Setenv("CADENCE_WEBHOOK_PORT", "9123")
	t.Setenv("CADENCE_WEBHOOK_ALLOWED_ORIGINS", "https://noslop.tech,https://www.noslop.tech")

	cfg, err := Load("")
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Webhook.Secret != "from-env" {
		t.Errorf("Secret = %q, want from-env", cfg.Webhook.Secret)
	}
	if cfg.Webhook.Port != 9123 {
		t.Errorf("Port = %d, want 9123", cfg.Webhook.Port)
	}
	if cfg.Webhook.AllowedOrigins != "https://noslop.tech,https://www.noslop.tech" {
		t.Errorf("AllowedOrigins = %q", cfg.Webhook.AllowedOrigins)
	}
}

func TestLoadDefaultsAllowedOriginsToAny(t *testing.T) {
	cfg, err := Load("")
	if err != nil {
		t.Fatal(err)
	}
	if cfg.Webhook.AllowedOrigins != "*" {
		t.Errorf("AllowedOrigins = %q, want *", cfg.Webhook.AllowedOrigins)
	}
}
