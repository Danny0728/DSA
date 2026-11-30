package stack

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the stack in this package.
func Check(t *check.T) {
	t.Case("Push 1, 2, 3, then pop three times", []int{3, 2, 1}, func() any {
		s, out := &Stack[int]{}, []int{}
		for _, v := range []int{1, 2, 3} {
			s.Push(v)
		}
		for i := 0; i < 3; i++ {
			v, _ := s.Pop()
			out = append(out, v)
		}
		return out
	})
	t.Case("Pop says whether an empty stack had an item", false, func() any {
		_, ok := (&Stack[int]{}).Pop()
		return ok
	})
	t.Case("Pop says whether a stack of one had an item", true, func() any {
		s := &Stack[int]{}
		s.Push(1)
		_, ok := s.Pop()
		return ok
	})
	t.Case("Len after two pushes and one pop", 1, func() any {
		s := &Stack[int]{}
		s.Push(1)
		s.Push(2)
		s.Pop()
		return s.Len()
	})
	t.Case("Pop until empty, then push 7 and pop", 7, func() any {
		s := &Stack[int]{}
		s.Push(1)
		s.Pop()
		s.Pop()
		s.Push(7)
		v, _ := s.Pop()
		return v
	})
	for _, c := range []struct {
		text string
		want bool
	}{{"", true}, {"()", true}, {"{[()]}", true}, {"()[]{}", true}, {"(", false}, {")", false}, {"([)]", false}, {"(]", false}, {"(()", false}} {
		c := c
		t.Case(fmt.Sprintf("Balanced(%q)", c.text), c.want, func() any { return Balanced(c.text) })
	}
}
