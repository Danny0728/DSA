package linkedlist

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// values walks the list. It stops after 100 nodes, so a list that loops back on itself still ends.
func (l *LinkedList) values() []int {
	out := []int{}
	for n := l.head; n != nil && len(out) < 100; n = n.Next {
		out = append(out, n.Value)
	}
	return out
}

func listOf(values ...int) *LinkedList {
	l := &LinkedList{size: len(values)}
	for i := len(values) - 1; i >= 0; i-- {
		l.head = &Node{Value: values[i], Next: l.head}
	}
	return l
}

// Check tests the list in this package.
func Check(t *check.T) {
	after := func(name string, start, want []int, do func(l *LinkedList)) {
		t.Case(fmt.Sprintf("%s on %v", name, start), want, func() any {
			l := listOf(start...)
			do(l)
			return l.values()
		})
	}
	after("InsertHead(9)", []int{}, []int{9}, func(l *LinkedList) { l.InsertHead(9) })
	after("InsertHead(9)", []int{1, 2}, []int{9, 1, 2}, func(l *LinkedList) { l.InsertHead(9) })
	after("InsertTail(9)", []int{}, []int{9}, func(l *LinkedList) { l.InsertTail(9) })
	after("InsertTail(9)", []int{1}, []int{1, 9}, func(l *LinkedList) { l.InsertTail(9) })
	after("InsertTail(9)", []int{1, 2, 3}, []int{1, 2, 3, 9}, func(l *LinkedList) { l.InsertTail(9) })
	for _, value := range []int{4, 6, 8, 7} {
		value := value
		t.Case(fmt.Sprintf("Search(%d) on [4 6 8]", value), map[int]int{4: 0, 6: 1, 8: 2, 7: -1}[value], func() any {
			return listOf(4, 6, 8).Search(value)
		})
	}
	t.Case("Search(1) on []", -1, func() any { return listOf().Search(1) })
	after("Delete(1)", []int{1, 2, 3}, []int{2, 3}, func(l *LinkedList) { l.Delete(1) })
	after("Delete(2)", []int{1, 2, 3}, []int{1, 3}, func(l *LinkedList) { l.Delete(2) })
	after("Delete(3)", []int{1, 2, 3}, []int{1, 2}, func(l *LinkedList) { l.Delete(3) })
	after("Delete(2)", []int{2, 1, 2}, []int{1, 2}, func(l *LinkedList) { l.Delete(2) })
	after("Delete(9)", []int{1, 2, 3}, []int{1, 2, 3}, func(l *LinkedList) { l.Delete(9) })
	t.Case("Delete says whether it found 2 in [1 2]", true, func() any { return listOf(1, 2).Delete(2) })
	t.Case("Delete says whether it found 9 in [1 2]", false, func() any { return listOf(1, 2).Delete(9) })
	t.Case("size after two inserts and one delete", 1, func() any {
		l := &LinkedList{}
		l.InsertHead(1)
		l.InsertTail(2)
		l.Delete(1)
		return l.size
	})
	after("Reverse", []int{}, []int{}, func(l *LinkedList) { l.Reverse() })
	after("Reverse", []int{1}, []int{1}, func(l *LinkedList) { l.Reverse() })
	after("Reverse", []int{1, 2, 3, 4}, []int{4, 3, 2, 1}, func(l *LinkedList) { l.Reverse() })
}
