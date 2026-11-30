package divideandconquer

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the functions in this package.
func Check(t *check.T) {
	for _, c := range []struct {
		in       []int
		sum, max int
	}{{[]int{4}, 4, 4}, {[]int{1, 2, 3}, 6, 3}, {[]int{13, 2, 8, 10, 5}, 38, 13}, {[]int{-5, -2, -9}, -16, -2}} {
		c := c
		last := len(c.in) - 1
		t.Case(fmt.Sprintf("AddNums(%v, %d)", c.in, last), c.sum, func() any { return AddNums(c.in, last) })
		t.Case(fmt.Sprintf("CountItems(%v, %d)", c.in, last), len(c.in), func() any { return CountItems(c.in, last) })
		t.Case(fmt.Sprintf("GetMaxNo(%v, %d, %d)", c.in, last, c.in[last]), c.max, func() any { return GetMaxNo(c.in, last, c.in[last]) })
	}
	t.Case("CountItems([], -1)", 0, func() any { return CountItems([]int{}, -1) })
	arr := []int{2, 5, 8, 12, 16, 23}
	for _, c := range []struct{ find, want int }{{2, 0}, {5, 1}, {8, 2}, {16, 4}, {23, 5}, {1, -1}, {9, -1}, {99, -1}} {
		c := c
		t.Case(fmt.Sprintf("BinarySearchRecursive(%v, 5, 0, %d)", arr, c.find), c.want, func() any { return BinarySearchRecursive(arr, 5, 0, c.find) })
	}
	t.Case("BinarySearchRecursive([], -1, 0, 1)", -1, func() any { return BinarySearchRecursive([]int{}, -1, 0, 1) })
}
