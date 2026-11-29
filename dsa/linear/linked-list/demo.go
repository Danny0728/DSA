package linkedlist

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func build(values []int) *LinkedList {
	l := &LinkedList{}
	for i := len(values) - 1; i >= 0; i-- {
		l.head = &Node{Value: values[i], Next: l.head}
		l.size++
	}
	viz.Watch("list", l)
	return l
}

func init() {
	list := viz.Ints("list", "12, 7, 31, 4")
	viz.Register("linked-list",
		viz.Demo{Name: "Insert at head", Inputs: []viz.Input{list, viz.Int("value", 99)}, Run: func(in viz.In) {
			build(in.Ints("list")).InsertHead(in.Int("value"))
		}},
		viz.Demo{Name: "Insert at tail", Inputs: []viz.Input{list, viz.Int("value", 99)}, Run: func(in viz.In) {
			build(in.Ints("list")).InsertTail(in.Int("value"))
		}},
		viz.Demo{Name: "Search", Inputs: []viz.Input{list, viz.Int("value", 31)}, Run: func(in viz.In) {
			build(in.Ints("list")).Search(in.Int("value"))
		}},
		viz.Demo{Name: "Delete", Inputs: []viz.Input{list, viz.Int("value", 31)}, Run: func(in viz.In) {
			build(in.Ints("list")).Delete(in.Int("value"))
		}},
		viz.Demo{Name: "Reverse", Inputs: []viz.Input{list}, Run: func(in viz.In) {
			build(in.Ints("list")).Reverse()
		}},
	)
}
