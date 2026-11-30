package photoshelf

import (
	"testing"

	"github.com/Danny0728/GrokkingAlgorithms/check/checktest"
)

func TestCheck(t *testing.T) { checktest.Run(t, Check) }

// The space is for the photos on the shelf, not for every count there ever was.
func TestEmptyListsGo(t *testing.T) {
	s := NewShelf(1)
	for id := 1; id <= 50; id++ {
		s.Put(id, id)
		for n := 50; n > id; n-- {
			s.Get(id)
		}
	}
	if len(s.lists) != 1 {
		t.Fatalf("%d lists for one photo", len(s.lists))
	}
}
