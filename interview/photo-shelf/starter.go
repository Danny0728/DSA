//go:build ignore

package photoshelf

// Shelf is yours to design.
type Shelf struct {
}

// NewShelf returns an empty shelf with room for some photos.
func NewShelf(room int) *Shelf {
	return &Shelf{}
}

// Get returns a photo, or -1 if it isn't there.
func (s *Shelf) Get(id int) int {
	return 0
}

// Put saves a photo. If the shelf is full, the one opened least goes.
func (s *Shelf) Put(id, photo int) {
}
