package main

import (
	"encoding/json"
	"fmt"
	"io"
	"os"
	"sort"
	"text/tabwriter"

	"github.com/spf13/cobra"

	"github.com/TryCadence/Cadence/internal/analysis"
	"github.com/TryCadence/Cadence/internal/api"
)

var strategiesFlags struct {
	source string
	json   bool
	output string
}

var strategiesCmd = &cobra.Command{
	Use:   "strategies",
	Short: "List the detection strategies Cadence uses",
	Long: `List every detection strategy with its category, confidence weight and description.

Use --json for machine-readable output (the website is generated from this).`,
	Example: `  cadence strategies
  cadence strategies --source web
  cadence strategies --json -o strategies.json`,
	RunE: runStrategies,
}

func init() {
	strategiesCmd.Flags().StringVar(&strategiesFlags.source, "source", "", "only show strategies for a source type (git or web)")
	strategiesCmd.Flags().BoolVar(&strategiesFlags.json, "json", false, "output JSON")
	strategiesCmd.Flags().StringVarP(&strategiesFlags.output, "output", "o", "", "write output to a file instead of stdout")
}

func collectStrategies(source string) ([]analysis.StrategyInfo, error) {
	var reg *analysis.StrategyRegistry
	switch source {
	case "":
		reg = analysis.DefaultRegistry()
	case "git":
		reg = analysis.DefaultGitRegistry()
	case "web":
		reg = analysis.DefaultWebRegistry()
	default:
		return nil, fmt.Errorf("unknown source %q (expected git or web)", source)
	}

	list := reg.All()
	// Registry is map-backed; sort for stable output (source, then name).
	sort.Slice(list, func(i, j int) bool {
		si, sj := firstSource(list[i]), firstSource(list[j])
		if si != sj {
			return si < sj
		}
		return list[i].Name < list[j].Name
	})
	return list, nil
}

func firstSource(s analysis.StrategyInfo) string {
	if len(s.SourceTypes) == 0 {
		return ""
	}
	return s.SourceTypes[0]
}

func runStrategies(cmd *cobra.Command, _ []string) error {
	list, err := collectStrategies(strategiesFlags.source)
	if err != nil {
		return err
	}

	out := cmd.OutOrStdout()
	if strategiesFlags.output != "" {
		f, err := os.Create(strategiesFlags.output)
		if err != nil {
			return fmt.Errorf("create output file: %w", err)
		}
		defer f.Close()
		out = f
	}

	if strategiesFlags.json {
		return writeStrategiesJSON(out, list)
	}
	return writeStrategiesTable(out, list)
}

func writeStrategiesJSON(w io.Writer, list []analysis.StrategyInfo) error {
	counts := map[string]int{}
	for _, s := range list {
		for _, src := range s.SourceTypes {
			counts[src]++
		}
	}
	manifest := api.StrategiesManifest{
		Total:      len(list),
		Counts:     counts,
		Strategies: list,
	}
	enc := json.NewEncoder(w)
	enc.SetIndent("", "  ")
	return enc.Encode(manifest)
}

func writeStrategiesTable(w io.Writer, list []analysis.StrategyInfo) error {
	tw := tabwriter.NewWriter(w, 0, 0, 2, ' ', 0)
	fmt.Fprintln(tw, "SOURCE\tNAME\tCATEGORY\tCONFIDENCE\tDESCRIPTION")
	for _, s := range list {
		fmt.Fprintf(tw, "%s\t%s\t%s\t%.1f\t%s\n", firstSource(s), s.Name, s.Category, s.Confidence, s.Description)
	}
	if err := tw.Flush(); err != nil {
		return err
	}
	_, err := fmt.Fprintf(w, "\n%d strategies\n", len(list))
	return err
}
