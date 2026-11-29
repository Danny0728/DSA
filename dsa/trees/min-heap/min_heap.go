// Package minheap keeps the smallest value at the top of a tree stored in a slice.
package minheap

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// MinHeap stores the children of index i at 2i+1 and 2i+2.
type MinHeap struct {
	items []int
}

// Push adds a value and lets it rise.
func (h *MinHeap) Push(value int) {
	h.items = append(h.items, value)
	i := len(h.items) - 1
	viz.Step(viz.F("Put %d in the next free spot.", value), viz.Active(i), viz.At("i", i))
	for i > 0 {
		parent := (i - 1) / 2
		viz.Step(viz.F("Compare %d with its parent %d.", h.items[i], h.items[parent]), viz.Compare(i, parent), viz.At("i", i), viz.At("parent", parent))
		if h.items[parent] <= h.items[i] {
			break
		}
		h.items[i], h.items[parent] = h.items[parent], h.items[i]
		viz.Step("The child is smaller, so swap them.", viz.Swap(i, parent))
		i = parent
	}
}

// Pop removes the smallest value.
func (h *MinHeap) Pop() (int, bool) {
	if len(h.items) == 0 {
		return 0, false
	}
	smallest := h.items[0]
	last := len(h.items) - 1
	viz.Step(viz.F("The smallest value, %d, is always at the top.", smallest), viz.Done(0), viz.Var("smallest", smallest))
	h.items[0] = h.items[last]
	h.items = h.items[:last]
	viz.Step("Move the last value to the top, then let it sink.", viz.Var("smallest", smallest))
	i := 0
	for {
		left, right, next := 2*i+1, 2*i+2, i
		if left < len(h.items) && h.items[left] < h.items[next] {
			next = left
		}
		if right < len(h.items) && h.items[right] < h.items[next] {
			next = right
		}
		if next == i {
			viz.Step("No child is smaller, so it stays here.", viz.Var("smallest", smallest))
			return smallest, true
		}
		h.items[i], h.items[next] = h.items[next], h.items[i]
		viz.Step("Swap with the smaller child.", viz.Swap(i, next), viz.Var("smallest", smallest))
		i = next
	}
}
