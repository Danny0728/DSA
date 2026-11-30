//go:build ignore

// want: fail

package main

import "container/list"

type photo struct{ id, data int }

// Shelf drops the photo left alone for longest, however often it was opened.
type Shelf struct {
	room int
	spot map[int]*list.Element
	list *list.List
}

func NewShelf(room int) *Shelf {
	return &Shelf{room, map[int]*list.Element{}, list.New()}
}

func (s *Shelf) Get(id int) int {
	at, ok := s.spot[id]
	if !ok {
		return -1
	}
	s.list.MoveToFront(at)
	return at.Value.(*photo).data
}

func (s *Shelf) Put(id, data int) {
	if s.Get(id) != -1 {
		s.spot[id].Value.(*photo).data = data
		return
	}
	if len(s.spot) == s.room {
		delete(s.spot, s.list.Remove(s.list.Back()).(*photo).id)
	}
	s.spot[id] = s.list.PushFront(&photo{id, data})
}
