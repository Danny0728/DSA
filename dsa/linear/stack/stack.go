// Package stack is a pile where the last item in is the first one out.
package stack

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// Stack keeps its top at the end of a slice, where adding is cheap.
type Stack[T any] struct {
	items []T
}

// Push puts an item on top.
func (s *Stack[T]) Push(item T) {
	s.items = append(s.items, item)
	viz.Step(viz.F("Push %v onto the top.", item), viz.Active(len(s.items)-1))
}

// Pop takes the top item off.
func (s *Stack[T]) Pop() (T, bool) {
	var zero T
	if len(s.items) == 0 {
		viz.Step("The stack is empty, so there is nothing to pop.")
		return zero, false
	}
	top := len(s.items) - 1
	item := s.items[top]
	viz.Step(viz.F("%v is on top, so it comes off first.", item), viz.Swap(top))
	s.items = s.items[:top]
	viz.Step("Shrink the slice by one.", viz.Var("popped", item))
	return item, true
}

// Len reports how many items are stacked.
func (s *Stack[T]) Len() int { return len(s.items) }
