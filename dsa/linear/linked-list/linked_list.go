// Package linkedlist is a chain of nodes where each one points to the next.
package linkedlist

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// Node holds one value and the address of the next node.
type Node struct {
	Value int
	Next  *Node
}

// LinkedList only remembers where the chain starts.
type LinkedList struct {
	head *Node
	size int
}

// InsertHead adds a value to the front.
func (l *LinkedList) InsertHead(value int) {
	node := &Node{Value: value}
	viz.Step(viz.F("Create a node holding %d. Nothing points to it yet.", value), viz.At("node", node), viz.Active(node))
	node.Next = l.head
	viz.Step("Point it at the current head, so the rest of the list is not lost.", viz.At("node", node), viz.Active(node))
	l.head = node
	viz.Step(viz.F("Move head to the new node. %d is now first.", value), viz.Done(node))
	l.size++
}

// InsertTail adds a value to the end.
func (l *LinkedList) InsertTail(value int) {
	node := &Node{Value: value}
	viz.Step(viz.F("Create a node holding %d.", value), viz.At("node", node), viz.Active(node))
	l.size++
	if l.head == nil {
		l.head = node
		viz.Step("The list was empty, so the new node is the head.", viz.Done(node))
		return
	}
	curr := l.head
	viz.Step("There is no shortcut to the end. Start at the head.", viz.At("curr", curr), viz.At("node", node), viz.Active(curr))
	for curr.Next != nil {
		curr = curr.Next
		viz.Step("Follow the link to the next node.", viz.At("curr", curr), viz.At("node", node), viz.Active(curr))
	}
	curr.Next = node
	viz.Step("curr has no next node, so it is the last one. Link it to the new node.", viz.Done(node))
}

// Search returns the position of value, or -1.
func (l *LinkedList) Search(value int) int {
	index := 0
	for curr := l.head; curr != nil; curr = curr.Next {
		viz.Step(viz.F("Is %d equal to %d?", curr.Value, value), viz.At("curr", curr), viz.Compare(curr), viz.Var("index", index))
		if curr.Value == value {
			viz.Step(viz.F("Yes. Found at position %d.", index), viz.At("curr", curr), viz.Done(curr), viz.Var("index", index))
			return index
		}
		index++
	}
	viz.Step(viz.F("Reached the end without finding %d.", value))
	return -1
}

// Delete removes the first node holding value.
func (l *LinkedList) Delete(value int) bool {
	var prev *Node
	for curr := l.head; curr != nil; curr = curr.Next {
		viz.Step(viz.F("Is %d the one to delete?", curr.Value), viz.At("prev", prev), viz.At("curr", curr), viz.Compare(curr))
		if curr.Value == value {
			if prev == nil {
				l.head = curr.Next
				viz.Step("It is the first node, so move head past it.", viz.At("curr", curr), viz.Dim(curr))
			} else {
				prev.Next = curr.Next
				viz.Step("Link prev straight to the node after curr. curr is skipped.", viz.At("prev", prev), viz.At("curr", curr), viz.Dim(curr))
			}
			l.size--
			return true
		}
		prev = curr
	}
	viz.Step(viz.F("%d is not in the list.", value))
	return false
}

// Reverse flips every link in place.
func (l *LinkedList) Reverse() {
	var prev *Node
	curr := l.head
	viz.Step("Walk the list, turning each link around.", viz.At("prev", prev), viz.At("curr", curr))
	for curr != nil {
		next := curr.Next
		viz.Step("Remember the next node before breaking the link.", viz.At("prev", prev), viz.At("curr", curr), viz.At("next", next), viz.Active(curr))
		curr.Next = prev
		viz.Step("Turn the link around.", viz.At("prev", prev), viz.At("curr", curr), viz.At("next", next), viz.Swap(curr))
		prev = curr
		curr = next
		viz.Step("Move both pointers forward.", viz.At("prev", prev), viz.At("curr", curr))
	}
	l.head = prev
	viz.Step("prev stopped on the old last node. It is the new head.", viz.Done(prev))
}
