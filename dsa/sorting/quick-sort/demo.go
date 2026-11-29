package quicksort

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	viz.Register("quick-sort", viz.Demo{Name: "Sort",
		Inputs: []viz.Input{viz.Ints("numbers", "13, 4, 18, 7, 22, 2, 10, 15")},
		Run: func(in viz.In) {
			arr := in.Ints("numbers")
			viz.Watch("arr", &arr, viz.Bars)
			InPlaceQuickSort(arr, len(arr)-1, 0)
			all := make([]any, len(arr))
			for i := range arr {
				all[i] = i
			}
			viz.Step("Sorted.", viz.Done(all...))
		}})
}
