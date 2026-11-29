package minheap

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	values := viz.Ints("values", "9, 4, 7, 1, 8, 2")
	viz.Register("min-heap",
		viz.Demo{Name: "Push", Inputs: []viz.Input{values}, Run: func(in viz.In) {
			h := &MinHeap{}
			viz.Watch("heap", h, viz.AsHeap)
			for _, v := range in.Ints("values") {
				h.Push(v)
			}
		}},
		viz.Demo{Name: "Pop", Inputs: []viz.Input{values}, Run: func(in viz.In) {
			h := &MinHeap{}
			viz.Quiet(func() {
				for _, v := range in.Ints("values") {
					h.Push(v)
				}
			})
			viz.Watch("heap", h, viz.AsHeap)
			viz.Step("No parent is larger than its children.")
			h.Pop()
		}},
	)
}
