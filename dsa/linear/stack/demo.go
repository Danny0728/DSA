package stack

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	viz.Register("stack",
		viz.Demo{Name: "Push and pop", Inputs: []viz.Input{viz.Ints("push", "14, 8, 27"), viz.Int("pops", 2)}, Run: func(in viz.In) {
			s := &Stack[int]{}
			viz.Watch("stack", s, viz.AsStack)
			for _, v := range in.Ints("push") {
				s.Push(v)
			}
			for i := 0; i < in.Int("pops"); i++ {
				s.Pop()
			}
		}},
		viz.Demo{Name: "Balanced brackets", Inputs: []viz.Input{viz.Text("text", "{[()]}")}, Run: func(in viz.In) {
			var chars []string
			for _, r := range in.Text("text") {
				chars = append(chars, string(r))
			}
			viz.Watch("text", &chars)
			Balanced(in.Text("text"))
		}},
	)
}
