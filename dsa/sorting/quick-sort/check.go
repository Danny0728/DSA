package quicksort

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the sorts in this package.
func Check(t *check.T) {
	for _, c := range []struct{ in, want []int }{
		{[]int{}, []int{}}, {[]int{1}, []int{1}}, {[]int{2, 1}, []int{1, 2}}, {[]int{1, 2, 3}, []int{1, 2, 3}}, {[]int{3, 2, 1}, []int{1, 2, 3}},
		{[]int{2, 3, 2, 1, 2}, []int{1, 2, 2, 2, 3}}, {[]int{0, -5, 9, -1}, []int{-5, -1, 0, 9}}, {[]int{13, 2, 8, 10, 5, 0}, []int{0, 2, 5, 8, 10, 13}},
	} {
		c := c
		t.Case(fmt.Sprintf("QuickSort(%v)", c.in), c.want, func() any {
			// The pivot is random, so it is tried a few times.
			var out []int
			for i := 0; i < 20; i++ {
				out = QuickSort(append([]int{}, c.in...))
				if fmt.Sprint(out) != fmt.Sprint(c.want) {
					break
				}
			}
			return out
		})
		t.Case(fmt.Sprintf("InPlaceQuickSort(%v, %d, 0)", c.in, len(c.in)-1), c.want, func() any {
			arr := append([]int{}, c.in...)
			InPlaceQuickSort(arr, len(arr)-1, 0)
			return arr
		})
	}
	t.Case("InPlaceQuickSort([9 8 7 6 5], 3, 1) sorts only that part", []int{9, 6, 7, 8, 5}, func() any {
		arr := []int{9, 8, 7, 6, 5}
		InPlaceQuickSort(arr, 3, 1)
		return arr
	})
	for _, c := range []struct {
		in   []int
		want int
	}{{[]int{3, 1, 4, 2}, 1}, {[]int{1, 2, 3}, 2}, {[]int{3, 2, 1}, 0}} {
		c := c
		t.Case(fmt.Sprintf("Partition(%v, %d, 0) returns where the pivot went", c.in, len(c.in)-1), c.want, func() any {
			return Partition(append([]int{}, c.in...), len(c.in)-1, 0)
		})
	}
}
