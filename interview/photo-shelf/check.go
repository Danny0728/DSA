package photoshelf

import (
	"fmt"
	"math/rand"
	"strings"
	"time"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check says whether a Shelf keeps the right photos, quickly enough.
func Check(t *check.T) {
	// Plays steps such as "put 1 10" and "get 1", and compares what every get gives.
	play := func(what string, room int, steps string, want ...int) {
		name := fmt.Sprintf("%s: room %d, %s", what, room, steps)
		t.Case(name, want, func() any {
			var got []int
			shelf := NewShelf(room)
			for _, step := range strings.Split(steps, ", ") {
				var id, photo int
				if n, _ := fmt.Sscanf(step, "put %d %d", &id, &photo); n == 2 {
					shelf.Put(id, photo)
				} else if n, _ := fmt.Sscanf(step, "get %d", &id); n == 1 {
					got = append(got, shelf.Get(id))
				}
			}
			return got
		})
	}
	play("the example", 2, "put 1 10, put 2 20, get 1, put 3 30, get 2", 10, -1)
	play("and the others stay", 2, "put 1 10, put 2 20, get 1, put 3 30, get 1, get 3", 10, 10, 30)
	play("a missing photo", 2, "get 7, put 1 10, get 7", -1, -1)
	play("room for one", 1, "put 1 10, put 2 20, get 1, get 2", -1, 20)
	play("saving again replaces it", 2, "put 1 10, put 1 11, get 1", 11)
	play("saving again needs no room", 2, "put 1 10, put 2 20, put 2 21, get 1, get 2", 10, 21)
	play("saving again counts as opening", 2, "put 1 10, put 2 20, put 1 11, put 3 30, get 1, get 2", 11, -1)
	play("a tie drops the one left alone for longest", 2, "put 1 10, put 2 20, put 3 30, get 1, get 2, get 3", -1, 20, 30)
	play("a tie at two openings", 3, "put 1 10, put 2 20, put 3 30, get 3, get 1, get 2, put 4 40, get 3, get 1", 30, 10, 20, -1, 10)
	play("least opened goes, not left alone for longest", 2, "put 1 10, get 1, get 1, put 2 20, put 3 30, get 1, get 2", 10, 10, 10, -1)
	play("a newcomer is opened least", 2, "put 1 10, put 2 20, get 1, get 2, put 3 30, put 4 40, get 3, get 4, get 2", 10, 20, -1, 40, 20)
	play("a photo that comes back starts again", 2, "put 1 10, get 1, get 1, put 2 20, get 2, get 2, get 2, put 3 30, put 1 11, put 4 40, get 1, get 2", 10, 10, 20, 20, 20, -1, 20)
	play("one at the top stays there", 2, "put 1 10, get 1, get 1, put 2 20, put 3 30, put 4 40, get 1, get 4", 10, 10, 10, 40)

	t.Case("2,000 random steps on a shelf of 8, against a simple version", "the same", func() any {
		type kept struct{ id, photo, opened, last int }
		r := rand.New(rand.NewSource(1))
		var simple []*kept
		find := func(id int) *kept {
			for _, k := range simple {
				if k.id == id {
					return k
				}
			}
			return nil
		}
		shelf := NewShelf(8)
		for step := 1; step <= 2000; step++ {
			id := 1 + r.Intn(14)
			k := find(id)
			if k != nil {
				k.opened, k.last = k.opened+1, step
			}
			if r.Intn(2) == 0 {
				want := -1
				if k != nil {
					want = k.photo
				}
				if got := shelf.Get(id); got != want {
					return fmt.Sprintf("get %d at step %d gave %d, where %d was right", id, step, got, want)
				}
				continue
			}
			shelf.Put(id, step)
			if k != nil {
				k.photo = step
				continue
			}
			if len(simple) == 8 {
				worst := 0
				for i, s := range simple {
					w := simple[worst]
					if s.opened < w.opened || s.opened == w.opened && s.last < w.last {
						worst = i
					}
				}
				simple = append(simple[:worst], simple[worst+1:]...)
			}
			simple = append(simple, &kept{id, step, 1, step})
		}
		return "the same"
	})

	t.Fast("80,000 new photos on a shelf of 40,000", 2*time.Second, "all right", func() any {
		shelf := NewShelf(40_000)
		for id := 1; id <= 80_000; id++ {
			shelf.Put(id, id)
		}
		for id := 5; id <= 80_000; id += 10 {
			want := -1
			if id > 40_000 {
				want = id
			}
			if got := shelf.Get(id); got != want {
				return fmt.Sprintf("get %d gave %d, where %d was right", id, got, want)
			}
		}
		return "all right"
	})
}
