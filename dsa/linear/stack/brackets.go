package stack

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// Balanced checks that every bracket is closed in the right order.
func Balanced(text string) bool {
	pairs := map[rune]rune{')': '(', ']': '[', '}': '{'}
	open := &Stack[string]{}
	viz.Watch("open", open, viz.AsStack)

	for i, r := range text {
		viz.Step(viz.F("Read %c.", r), viz.On("text", viz.At("i", i), viz.Active(i)))
		switch r {
		case '(', '[', '{':
			open.Push(string(r))
		case ')', ']', '}':
			last, ok := open.Pop()
			if !ok || last != string(pairs[r]) {
				viz.Step(viz.F("%c does not match. Not balanced.", r), viz.On("text", viz.Target(i)))
				return false
			}
			viz.Step(viz.F("%s and %c match.", last, r), viz.On("text", viz.Keep(viz.Done(i))))
		}
	}
	viz.Step(viz.F("Brackets left open: %d. Balanced: %v.", open.Len(), open.Len() == 0))
	return open.Len() == 0
}
