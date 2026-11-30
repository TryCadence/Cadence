package main

import (
	"bytes"
	"encoding/json"
	"strings"
	"testing"

	"github.com/TryCadence/Cadence/internal/api"
)

func TestCollectStrategies(t *testing.T) {
	all, err := collectStrategies("")
	if err != nil {
		t.Fatal(err)
	}
	git, _ := collectStrategies("git")
	web, _ := collectStrategies("web")

	if len(all) != len(git)+len(web) {
		t.Errorf("all=%d, want git(%d)+web(%d)", len(all), len(git), len(web))
	}
	for _, s := range git {
		if firstSource(s) != "git" {
			t.Errorf("%s: source %q in git list", s.Name, firstSource(s))
		}
	}

	// Output must be stable so the generated website file doesn't churn.
	again, _ := collectStrategies("")
	for i := range all {
		if all[i].Name != again[i].Name {
			t.Fatalf("order not stable at %d: %s vs %s", i, all[i].Name, again[i].Name)
		}
	}

	if _, err := collectStrategies("svn"); err == nil {
		t.Error("expected error for unknown source")
	}
}

func TestWriteStrategiesJSON(t *testing.T) {
	list, _ := collectStrategies("")
	var buf bytes.Buffer
	if err := writeStrategiesJSON(&buf, list); err != nil {
		t.Fatal(err)
	}

	var m api.StrategiesManifest
	if err := json.Unmarshal(buf.Bytes(), &m); err != nil {
		t.Fatalf("invalid JSON: %v", err)
	}
	if m.Total != len(list) || len(m.Strategies) != len(list) {
		t.Errorf("total=%d strategies=%d, want %d", m.Total, len(m.Strategies), len(list))
	}
	if m.Counts["git"]+m.Counts["web"] != m.Total {
		t.Errorf("counts %v don't sum to total %d", m.Counts, m.Total)
	}
}

func TestWriteStrategiesTable(t *testing.T) {
	list, _ := collectStrategies("web")
	var buf bytes.Buffer
	if err := writeStrategiesTable(&buf, list); err != nil {
		t.Fatal(err)
	}
	out := buf.String()
	if !strings.HasPrefix(out, "SOURCE") || !strings.Contains(out, "overused_phrases") {
		t.Errorf("unexpected table output:\n%s", out)
	}
}
