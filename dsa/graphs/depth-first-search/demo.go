package depthfirstsearch

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	viz.Register("depth-first-search", viz.Demo{Name: "Explore",
		Inputs: []viz.Input{viz.Edges("edges", "A-B, A-C, B-D, C-D, C-E, D-F, E-F"), viz.Text("start", "A")},
		Run: func(in viz.In) {
			g := in.Graph("edges")
			start := in.Text("start")
			if _, ok := g[start]; !ok {
				panic("start: there is no vertex called " + start)
			}
			viz.Watch("graph", &g)
			DFS(g, start)
			viz.Step("Every reachable vertex has been visited.")
		}})
}
