package doublylinkedlist

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func build(values []int) *List {
	l := &List{}
	for _, v := range values {
		n := &Node{Value: v, Prev: l.tail}
		if l.tail != nil {
			l.tail.Next = n
		} else {
			l.head = n
		}
		l.tail = n
	}
	viz.Watch("list", l)
	return l
}

func init() {
	list := viz.Ints("list", "5, 18, 23")
	viz.Register("doubly-linked-list",
		viz.Demo{Name: "Remove", Inputs: []viz.Input{list, viz.Int("value", 18)}, Run: func(in viz.In) {
			l := build(in.Ints("list"))
			l.Remove(l.Find(in.Int("value")))
		}},
		viz.Demo{Name: "Push front", Inputs: []viz.Input{list, viz.Int("value", 99)}, Run: func(in viz.In) {
			build(in.Ints("list")).PushFront(in.Int("value"))
		}},
		viz.Demo{Name: "Push back", Inputs: []viz.Input{list, viz.Int("value", 99)}, Run: func(in viz.In) {
			build(in.Ints("list")).PushBack(in.Int("value"))
		}},
	)
}
