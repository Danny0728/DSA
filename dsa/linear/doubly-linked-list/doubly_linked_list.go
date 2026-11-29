// Package doublylinkedlist is a chain you can walk in both directions.
package doublylinkedlist

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// Node knows both of its neighbours.
type Node struct {
	Value int
	Prev  *Node
	Next  *Node
}

// List remembers both ends.
type List struct {
	head *Node
	tail *Node
}

// PushFront adds a value before the head.
func (l *List) PushFront(value int) *Node {
	node := &Node{Value: value, Next: l.head}
	viz.Step(viz.F("Create %d with its next link on the current head.", value), viz.At("node", node), viz.Active(node))
	if l.head != nil {
		l.head.Prev = node
		viz.Step("Link the old head back to the new node.", viz.At("node", node), viz.Active(node))
	} else {
		l.tail = node
	}
	l.head = node
	viz.Step("Move head to the new node.", viz.Done(node))
	return node
}

// PushBack adds a value after the tail, with no walking.
func (l *List) PushBack(value int) *Node {
	node := &Node{Value: value, Prev: l.tail}
	viz.Step(viz.F("Create %d with its prev link on the current tail.", value), viz.At("node", node), viz.Active(node))
	if l.tail != nil {
		l.tail.Next = node
		viz.Step("Link the old tail forward to the new node.", viz.At("node", node), viz.Active(node))
	} else {
		l.head = node
	}
	l.tail = node
	viz.Step("Move tail to the new node. No walking needed.", viz.Done(node))
	return node
}

// Find returns the first node holding value, or nil.
func (l *List) Find(value int) *Node {
	for curr := l.head; curr != nil; curr = curr.Next {
		viz.Step(viz.F("Is %d equal to %d?", curr.Value, value), viz.At("curr", curr), viz.Compare(curr))
		if curr.Value == value {
			return curr
		}
	}
	viz.Step(viz.F("%d is not in the list.", value))
	return nil
}

// Remove unlinks a node you already hold, in constant time.
func (l *List) Remove(node *Node) {
	if node == nil {
		return
	}
	if node.Prev != nil {
		node.Prev.Next = node.Next
		viz.Step("The node before now skips ahead.", viz.At("node", node), viz.Swap(node))
	} else {
		l.head = node.Next
		viz.Step("It was the head, so head moves forward.", viz.At("node", node), viz.Swap(node))
	}
	if node.Next != nil {
		node.Next.Prev = node.Prev
		viz.Step("The node after now skips back. Nobody points here any more.", viz.At("node", node), viz.Dim(node))
	} else {
		l.tail = node.Prev
		viz.Step("It was the tail, so tail moves back.", viz.At("node", node), viz.Dim(node))
	}
	node.Prev, node.Next = nil, nil
	viz.Step("Clear its own links. Removed.")
}
