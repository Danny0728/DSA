package queue

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	viz.Register("queue", viz.Demo{Name: "Join and serve",
		Inputs: []viz.Input{viz.Ints("join", "6, 2, 9"), viz.Int("serve", 2), viz.Ints("join later", "4, 7, 1")},
		Run: func(in viz.In) {
			q := New(5)
			viz.Watch("queue", q, viz.AsQueue)
			for _, v := range in.Ints("join") {
				q.Enqueue(v)
			}
			for i := 0; i < in.Int("serve"); i++ {
				q.Dequeue()
			}
			for _, v := range in.Ints("join later") {
				q.Enqueue(v)
			}
		}})
}
