// Package breadthfirstsearch explores a graph in rings, nearest vertices first.
package breadthfirstsearch

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// BFS returns every reachable vertex in the order it was visited.
func BFS(graph map[string][]string, start string) []string {
	visited := map[string]bool{start: true}
	queue := []string{start}
	var order []string
	viz.Watch("queue", &queue, viz.AsQueue)
	viz.Watch("order", &order)
	viz.Step(viz.F("Put %s in the queue and mark it visited.", start), viz.On("graph", viz.Keep(viz.Active(start))))

	for len(queue) > 0 {
		vertex := queue[0]
		queue = queue[1:]
		order = append(order, vertex)
		viz.Step(viz.F("Take %s from the front of the queue.", vertex), viz.On("graph", viz.At("vertex", vertex), viz.Keep(viz.Done(vertex))))
		for _, next := range graph[vertex] {
			if visited[next] {
				viz.Step(viz.F("%s has been seen already. Skip it.", next), viz.On("graph", viz.At("vertex", vertex), viz.Compare(next)))
				continue
			}
			visited[next] = true
			queue = append(queue, next)
			viz.Step(viz.F("%s is new. It joins the back of the queue.", next), viz.On("graph", viz.At("vertex", vertex), viz.Keep(viz.Active(next))))
		}
	}
	return order
}
