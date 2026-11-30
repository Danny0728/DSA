// Package photoshelf keeps the photos opened most often.
package photoshelf

import "container/list"

type photo struct{ id, data, opened int }

// Shelf has a list for each count. Each list has the photo opened last at its front.
type Shelf struct {
	room  int
	least int // the lowest count on the shelf
	spot  map[int]*list.Element
	lists map[int]*list.List
}

// NewShelf returns an empty shelf with room for some photos.
func NewShelf(room int) *Shelf {
	return &Shelf{room: room, spot: map[int]*list.Element{}, lists: map[int]*list.List{}}
}

// Get returns a photo, or -1 if it isn't there.
func (s *Shelf) Get(id int) int {
	at, ok := s.spot[id]
	if !ok {
		return -1
	}
	return s.open(at).data
}

// Put saves a photo. If the shelf is full, the one opened least goes.
func (s *Shelf) Put(id, data int) {
	if at, ok := s.spot[id]; ok {
		s.open(at).data = data
		return
	}
	if len(s.spot) == s.room {
		row := s.lists[s.least]
		gone := row.Remove(row.Back()).(*photo)
		delete(s.spot, gone.id)
		if row.Len() == 0 {
			delete(s.lists, s.least)
		}
	}
	s.add(&photo{id, data, 1})
	s.least = 1
}

// open moves a photo to the list for one more opening.
func (s *Shelf) open(at *list.Element) *photo {
	p := at.Value.(*photo)
	row := s.lists[p.opened]
	row.Remove(at)
	if row.Len() == 0 {
		delete(s.lists, p.opened)
		if s.least == p.opened {
			s.least++
		}
	}
	p.opened++
	s.add(p)
	return p
}

func (s *Shelf) add(p *photo) {
	row := s.lists[p.opened]
	if row == nil {
		row = list.New()
		s.lists[p.opened] = row
	}
	s.spot[p.id] = row.PushFront(p)
}
