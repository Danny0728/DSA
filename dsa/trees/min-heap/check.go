package minheap

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the heap in this package.
func Check(t *check.T) {
	// ordered says whether no child is smaller than its parent.
	ordered := func(items []int) bool {
		for i := 1; i < len(items); i++ {
			if items[i] < items[(i-1)/2] {
				return false
			}
		}
		return true
	}
	for _, values := range [][]int{{3, 1, 2}, {5, 4, 3, 2, 1}, {1, 2, 3, 4, 5}, {2, 2, 1, 1}, {9, 3, 7, 1, 8, 2, 5}} {
		values := values
		t.Case(fmt.Sprintf("Push %v, smallest on top", values), 1, func() any {
			h := &MinHeap{}
			for _, v := range values {
				h.Push(v)
			}
			return h.items[0]
		})
		t.Case(fmt.Sprintf("Push %v, every parent no larger than its children", values), true, func() any {
			h := &MinHeap{}
			for _, v := range values {
				h.Push(v)
			}
			return ordered(h.items) && len(h.items) == len(values)
		})
	}
	for _, c := range []struct{ items, want []int }{
		{[]int{1}, []int{1}}, {[]int{1, 2}, []int{1, 2}}, {[]int{1, 3, 2}, []int{1, 2, 3}}, {[]int{1, 2, 3, 4, 5}, []int{1, 2, 3, 4, 5}},
		{[]int{1, 4, 2, 5, 6, 3, 7}, []int{1, 2, 3, 4, 5, 6, 7}}, {[]int{1, 2, 2, 3}, []int{1, 2, 2, 3}},
	} {
		c := c
		t.Case(fmt.Sprintf("Pop everything from %v", c.items), c.want, func() any {
			h, out := &MinHeap{items: append([]int{}, c.items...)}, []int{}
			for len(out) < 20 {
				v, ok := h.Pop()
				if !ok {
					break
				}
				out = append(out, v)
			}
			return out
		})
	}
	t.Case("Pop leaves every parent no larger than its children", true, func() any {
		h := &MinHeap{items: []int{1, 4, 2, 5, 6, 3, 7}}
		h.Pop()
		return ordered(h.items)
	})
	t.Case("Pop says whether an empty heap had a value", false, func() any {
		_, ok := (&MinHeap{}).Pop()
		return ok
	})
}
