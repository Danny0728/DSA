package mergesort

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the sort in this package.
func Check(t *check.T) {
	for _, c := range []struct{ in, want []int }{
		{[]int{}, []int{}}, {[]int{1}, []int{1}}, {[]int{2, 1}, []int{1, 2}}, {[]int{1, 2, 3}, []int{1, 2, 3}}, {[]int{3, 2, 1}, []int{1, 2, 3}},
		{[]int{2, 3, 2, 1, 2}, []int{1, 2, 2, 2, 3}}, {[]int{0, -5, 9, -1}, []int{-5, -1, 0, 9}}, {[]int{13, 2, 8, 10, 5, 0}, []int{0, 2, 5, 8, 10, 13}},
	} {
		c := c
		t.Case(fmt.Sprintf("MergeSort(%v, 0, %d)", c.in, len(c.in)-1), c.want, func() any {
			arr := append([]int{}, c.in...)
			MergeSort(arr, 0, len(arr)-1)
			return arr
		})
	}
	t.Case("MergeSort([9 8 7 6 5], 1, 3) sorts only that part", []int{9, 6, 7, 8, 5}, func() any {
		arr := []int{9, 8, 7, 6, 5}
		MergeSort(arr, 1, 3)
		return arr
	})
}
