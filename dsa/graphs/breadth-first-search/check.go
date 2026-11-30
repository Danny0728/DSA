package breadthfirstsearch

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the search in this package. Neighbours are slices, so the order is always the same.
func Check(t *check.T) {
	for _, c := range []struct {
		name  string
		graph map[string][]string
		want  []string
	}{
		{"one vertex", map[string][]string{"A": {}}, []string{"A"}},
		{"a line", map[string][]string{"A": {"B"}, "B": {"C"}}, []string{"A", "B", "C"}},
		{"two branches", map[string][]string{"A": {"B", "C"}, "B": {"D"}, "C": {"E"}}, []string{"A", "B", "C", "D", "E"}},
		{"a circle", map[string][]string{"A": {"B"}, "B": {"C"}, "C": {"A"}}, []string{"A", "B", "C"}},
		{"a vertex reached twice", map[string][]string{"A": {"B", "C"}, "B": {"D"}, "C": {"D"}, "D": {"E"}}, []string{"A", "B", "C", "D", "E"}},
		{"a vertex that points at itself", map[string][]string{"A": {"A", "B"}}, []string{"A", "B"}},
		{"a part that can't be reached", map[string][]string{"A": {"B"}, "X": {"Y"}}, []string{"A", "B"}},
	} {
		c := c
		t.Case(fmt.Sprintf("BFS of %s: %v", c.name, c.graph), c.want, func() any { return BFS(c.graph, "A") })
	}
}
