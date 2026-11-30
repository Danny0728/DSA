// Package checktest runs a topic's check under go test. It is apart from check so the website doesn't load testing.
package checktest

import (
	"strings"
	"testing"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Run fails the test with the check's first failure.
func Run(t *testing.T, c func(*check.T)) {
	t.Helper()
	var b strings.Builder
	check.Report(&b, c)
	lines := strings.Split(strings.TrimSpace(b.String()), "\n")
	if result := lines[len(lines)-1]; !strings.HasPrefix(result, `{"pass"`) {
		t.Fatal(result)
	}
}
