package doublylinkedlist

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// forward and backward stop after 100 nodes, so a list that loops back on itself still ends.
func (l *List) forward() []int {
	out := []int{}
	for n := l.head; n != nil && len(out) < 100; n = n.Next {
		out = append(out, n.Value)
	}
	return out
}

func (l *List) backward() []int {
	out := []int{}
	for n := l.tail; n != nil && len(out) < 100; n = n.Prev {
		out = append(out, n.Value)
	}
	return out
}

// listOf links the nodes by hand, so one broken method doesn't fail every case.
func listOf(values ...int) (*List, []*Node) {
	l, nodes := &List{}, []*Node{}
	for _, v := range values {
		node := &Node{Value: v, Prev: l.tail}
		if l.tail != nil {
			l.tail.Next = node
		} else {
			l.head = node
		}
		l.tail = node
		nodes = append(nodes, node)
	}
	return l, nodes
}

// Check tests the list in this package.
func Check(t *check.T) {
	after := func(name string, start, want []int, do func(l *List, nodes []*Node)) {
		t.Case(fmt.Sprintf("%s on %v, read forward", name, start), want, func() any {
			l, nodes := listOf(start...)
			do(l, nodes)
			return l.forward()
		})
		back := []int{}
		for i := len(want) - 1; i >= 0; i-- {
			back = append(back, want[i])
		}
		t.Case(fmt.Sprintf("%s on %v, read backward", name, start), back, func() any {
			l, nodes := listOf(start...)
			do(l, nodes)
			return l.backward()
		})
	}
	after("PushFront(9)", []int{}, []int{9}, func(l *List, _ []*Node) { l.PushFront(9) })
	after("PushFront(9)", []int{1, 2}, []int{9, 1, 2}, func(l *List, _ []*Node) { l.PushFront(9) })
	after("PushBack(9)", []int{}, []int{9}, func(l *List, _ []*Node) { l.PushBack(9) })
	after("PushBack(9)", []int{1, 2}, []int{1, 2, 9}, func(l *List, _ []*Node) { l.PushBack(9) })
	t.Case("PushFront(9) returns the new node", true, func() any {
		l, _ := listOf(1)
		node := l.PushFront(9)
		return node != nil && node == l.head
	})
	t.Case("PushBack(9) returns the new node", true, func() any {
		l, _ := listOf(1)
		node := l.PushBack(9)
		return node != nil && node == l.tail
	})

	for i, value := range []int{4, 6, 8} {
		i, value := i, value
		t.Case(fmt.Sprintf("Find(%d) on [4 6 8]", value), true, func() any {
			l, nodes := listOf(4, 6, 8)
			return l.Find(value) == nodes[i]
		})
	}
	t.Case("Find(7) on [4 6 8] returns nil", true, func() any {
		l, _ := listOf(4, 6, 8)
		return l.Find(7) == nil
	})
	t.Case("Find(4) on [4 4] returns the first one", true, func() any {
		l, nodes := listOf(4, 4)
		return l.Find(4) == nodes[0]
	})

	after("Remove the first node", []int{1, 2, 3}, []int{2, 3}, func(l *List, n []*Node) { l.Remove(n[0]) })
	after("Remove the middle node", []int{1, 2, 3}, []int{1, 3}, func(l *List, n []*Node) { l.Remove(n[1]) })
	after("Remove the last node", []int{1, 2, 3}, []int{1, 2}, func(l *List, n []*Node) { l.Remove(n[2]) })
	after("Remove the only node", []int{1}, []int{}, func(l *List, n []*Node) { l.Remove(n[0]) })
	after("Remove(nil)", []int{1, 2}, []int{1, 2}, func(l *List, _ []*Node) { l.Remove(nil) })
	t.Case("a removed node points at nothing", true, func() any {
		l, nodes := listOf(1, 2, 3)
		l.Remove(nodes[1])
		return nodes[1].Prev == nil && nodes[1].Next == nil
	})
}
