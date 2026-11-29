// Package depthfirstsearch follows one path to its end before trying another.
package depthfirstsearch

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// DFS returns every reachable vertex in the order it was visited.
func DFS(graph map[string][]string, start string) []string {
	visited := map[string]bool{}
	var order []string
	viz.Watch("order", &order)

	var visit func(vertex string)
	visit = func(vertex string) {
		defer viz.Call("visit(%s)", vertex)()
		visited[vertex] = true
		order = append(order, vertex)
		viz.Step(viz.F("Visit %s.", vertex), viz.On("graph", viz.At("vertex", vertex), viz.Keep(viz.Active(vertex))))
		for _, next := range graph[vertex] {
			if visited[next] {
				continue
			}
			visit(next)
			viz.Step(viz.F("Back at %s. Look for another way on.", vertex), viz.On("graph", viz.At("vertex", vertex), viz.Compare(vertex)))
		}
		viz.Step(viz.F("%s has nowhere new to go, so return.", vertex), viz.On("graph", viz.At("vertex", vertex), viz.Keep(viz.Done(vertex))))
	}
	visit(start)
	return order
}
