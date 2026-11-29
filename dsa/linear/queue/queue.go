// Package queue is a line where the first item in is the first one out.
package queue

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// Queue is a fixed ring. The front and back chase each other around it.
type Queue struct {
	items []int
	front int
	size  int
}

// New makes a queue that holds up to capacity items.
func New(capacity int) *Queue {
	return &Queue{items: make([]int, capacity)}
}

// Enqueue joins the back of the line.
func (q *Queue) Enqueue(value int) bool {
	if q.size == len(q.items) {
		viz.Step(viz.F("All %d slots are taken, so %d has to wait.", q.size, value), viz.At("front", q.front), viz.Var("size", q.size))
		return false
	}
	back := (q.front + q.size) % len(q.items)
	q.items[back] = value
	q.size++
	viz.Step(viz.F("%d joins at slot %d.", value, back), viz.At("front", q.front), viz.At("back", back), viz.Active(back), viz.Var("size", q.size))
	return true
}

// Dequeue serves the front of the line.
func (q *Queue) Dequeue() (int, bool) {
	if q.size == 0 {
		viz.Step("The line is empty.", viz.Var("size", q.size))
		return 0, false
	}
	value := q.items[q.front]
	viz.Step(viz.F("%d has waited longest, so it goes first.", value), viz.At("front", q.front), viz.Swap(q.front), viz.Var("size", q.size))
	q.items[q.front] = 0
	q.front = (q.front + 1) % len(q.items)
	q.size--
	viz.Step("Move front forward, wrapping to slot 0 at the end. Nobody shuffles along.", viz.At("front", q.front), viz.Var("size", q.size))
	return value, true
}
