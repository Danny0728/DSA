//go:build ignore

// want: slow

package main

type item struct{ id, photo, opened, last int }

// Shelf looks through every photo for the one to drop.
type Shelf struct {
	room, now int
	items     []item
	at        map[int]int
}

func NewShelf(room int) *Shelf { return &Shelf{room: room, at: map[int]int{}} }

func (s *Shelf) Get(id int) int {
	i, ok := s.at[id]
	if !ok {
		return -1
	}
	s.now++
	s.items[i].opened++
	s.items[i].last = s.now
	return s.items[i].photo
}

func (s *Shelf) Put(id, photo int) {
	if s.Get(id) != -1 {
		s.items[s.at[id]].photo = photo
		return
	}
	s.now++
	x := item{id, photo, 1, s.now}
	if len(s.items) < s.room {
		s.at[id] = len(s.items)
		s.items = append(s.items, x)
		return
	}
	worst := 0
	for i := range s.items {
		a, b := &s.items[i], &s.items[worst]
		if a.opened < b.opened || a.opened == b.opened && a.last < b.last {
			worst = i
		}
	}
	delete(s.at, s.items[worst].id)
	s.items[worst] = x
	s.at[id] = worst
}
