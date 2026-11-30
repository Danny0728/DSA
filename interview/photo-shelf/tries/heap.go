//go:build ignore

// want: pass

package main

import "container/heap"

type item struct{ id, photo, opened, last, at int }
type items []*item

func (h items) Len() int { return len(h) }
func (h items) Less(i, j int) bool {
	return h[i].opened < h[j].opened || h[i].opened == h[j].opened && h[i].last < h[j].last
}
func (h items) Swap(i, j int) { h[i], h[j] = h[j], h[i]; h[i].at, h[j].at = i, j }
func (h *items) Push(x any)   { x.(*item).at = len(*h); *h = append(*h, x.(*item)) }
func (h *items) Pop() any {
	old := *h
	x := old[len(old)-1]
	*h = old[:len(old)-1]
	return x
}

type Shelf struct {
	room, now int
	items     items
	byID      map[int]*item
}

func NewShelf(room int) *Shelf { return &Shelf{room: room, byID: map[int]*item{}} }

func (s *Shelf) open(x *item) {
	s.now++
	x.opened++
	x.last = s.now
	heap.Fix(&s.items, x.at)
}

func (s *Shelf) Get(id int) int {
	x := s.byID[id]
	if x == nil {
		return -1
	}
	s.open(x)
	return x.photo
}

func (s *Shelf) Put(id, photo int) {
	if x := s.byID[id]; x != nil {
		x.photo = photo
		s.open(x)
		return
	}
	if len(s.items) == s.room {
		delete(s.byID, heap.Pop(&s.items).(*item).id)
	}
	s.now++
	x := &item{id: id, photo: photo, opened: 1, last: s.now}
	s.byID[id] = x
	heap.Push(&s.items, x)
}
