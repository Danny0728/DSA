package divideandconquer

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	nums := viz.Ints("numbers", "13, 2, 8, 10, 5")
	get := func(in viz.In) []int {
		arr := in.Ints("numbers")
		if len(arr) == 0 {
			panic("numbers: enter at least one")
		}
		viz.Watch("arr", &arr)
		return arr
	}
	viz.Register("divide-and-conquer",
		viz.Demo{Name: "Sum", Inputs: []viz.Input{nums}, Run: func(in viz.In) {
			arr := get(in)
			sum := AddNums(arr, len(arr)-1)
			viz.Step(viz.F("Every waiting call adds its own number on the way back. The sum is %d.", sum), viz.Var("sum", sum))
		}},
		viz.Demo{Name: "Largest", Inputs: []viz.Input{nums}, Run: func(in viz.In) {
			arr := get(in)
			m := GetMaxNo(arr, len(arr)-1, arr[len(arr)-1])
			viz.Step(viz.F("The largest is %d.", m), viz.Var("max", m))
		}},
	)
}
