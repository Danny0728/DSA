package queue

import (
	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the queue in this package.
func Check(t *check.T) {
	// serve takes everything out, but never more than 20 items.
	serve := func(q *Queue) []int {
		out := []int{}
		for len(out) < 20 {
			v, ok := q.Dequeue()
			if !ok {
				break
			}
			out = append(out, v)
		}
		return out
	}
	fill := func(q *Queue, values ...int) {
		for _, v := range values {
			q.Enqueue(v)
		}
	}
	t.Case("join 1, 2, 3, then serve everyone", []int{1, 2, 3}, func() any {
		q := New(3)
		fill(q, 1, 2, 3)
		return serve(q)
	})
	t.Case("Enqueue says there is room", true, func() any { return New(1).Enqueue(1) })
	t.Case("Enqueue says a full queue has no room", false, func() any {
		q := New(2)
		fill(q, 1, 2)
		return q.Enqueue(3)
	})
	t.Case("join 1, 2, 3 in a queue of two, then serve everyone", []int{1, 2}, func() any {
		q := New(2)
		fill(q, 1, 2, 3)
		return serve(q)
	})
	t.Case("Dequeue says an empty queue has nobody", false, func() any {
		_, ok := New(2).Dequeue()
		return ok
	})
	t.Case("Dequeue says a queue of one had somebody", true, func() any {
		q := New(2)
		fill(q, 1)
		_, ok := q.Dequeue()
		return ok
	})
	t.Case("join 1, 2, 3, serve two, join 4, 5, then serve everyone", []int{3, 4, 5}, func() any {
		q := New(3)
		fill(q, 1, 2, 3)
		q.Dequeue()
		q.Dequeue()
		fill(q, 4, 5)
		return serve(q)
	})
	t.Case("ten people pass through a queue of two", []int{1, 2, 3, 4, 5, 6, 7, 8, 9, 10}, func() any {
		q, out := New(2), []int{}
		for i := 1; i <= 10; i++ {
			q.Enqueue(i)
			v, _ := q.Dequeue()
			out = append(out, v)
		}
		return out
	})
}
