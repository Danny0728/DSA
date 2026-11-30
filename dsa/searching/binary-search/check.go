package binarysearch

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the searches in this package.
func Check(t *check.T) {
	numbers := []int{2, 5, 8, 12, 16, 23}
	for _, c := range []struct{ find, want int }{{2, 0}, {8, 2}, {12, 3}, {23, 5}, {1, -1}, {9, -1}, {99, -1}} {
		c := c
		t.Case(fmt.Sprintf("BinarySearch(%v, %d)", numbers, c.find), c.want, func() any { return BinarySearch(numbers, c.find) })
	}
	t.Case("BinarySearch([], 1)", -1, func() any { return BinarySearch([]int{}, 1) })
	t.Case("BinarySearch([4], 4)", 0, func() any { return BinarySearch([]int{4}, 4) })
	t.Case("BinarySearch([4], 5)", -1, func() any { return BinarySearch([]int{4}, 5) })

	words := []string{"ant", "bee", "cat", "dog", "eel"}
	for _, c := range []struct {
		find string
		want int
	}{{"ant", 0}, {"cat", 2}, {"eel", 4}, {"aaa", -1}, {"cow", -1}, {"zoo", -1}} {
		c := c
		t.Case(fmt.Sprintf("BinarySearch(%q, %q)", words, c.find), c.want, func() any { return BinarySearch(words, c.find) })
	}
	t.Case("BinarySearch of a type it doesn't support", -1, func() any { return BinarySearch([]bool{true}, true) })

	for _, c := range []struct{ number, want int }{{0, 0}, {1, 1}, {15, 3}, {16, 4}, {17, 4}, {100, 10}} {
		c := c
		t.Case(fmt.Sprintf("BinarySearchFindSqrtRoot(%d)", c.number), c.want, func() any { return BinarySearchFindSqrtRoot(c.number) })
	}
}
