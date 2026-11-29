package binarysearch

import (
	"sort"

	"github.com/Danny0728/GrokkingAlgorithms/viz"
)

func init() {
	viz.Register("binary-search", viz.Demo{Name: "Search",
		Inputs: []viz.Input{viz.Ints("numbers", "1, 2, 5, 6, 7, 12, 19, 24, 38, 51"), viz.Int("find", 38)},
		Run: func(in viz.In) {
			arr := in.Ints("numbers")
			sort.Ints(arr)
			viz.Watch("arr", &arr)
			BinarySearch(arr, in.Int("find"))
		}})
}
