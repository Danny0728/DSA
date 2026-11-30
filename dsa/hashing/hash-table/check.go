package hashtable

import (
	"fmt"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check tests the table in this package.
func Check(t *check.T) {
	keys := []string{"ant", "bee", "cat", "dog", "eel", "", "naïve", "a very long key that makes the sum wrap around", "another long key, for luck"}
	for _, n := range []int{1, 4, 16} {
		n := n
		t.Case(fmt.Sprintf("Put %d keys in %d buckets, then Get them", len(keys), n), []int{0, 1, 2, 3, 4, 5, 6, 7, 8}, func() any {
			table, out := New(n), []int{}
			for i, key := range keys {
				table.Put(key, i)
			}
			for _, key := range keys {
				v, ok := table.Get(key)
				if !ok {
					v = -1
				}
				out = append(out, v)
			}
			return out
		})
	}
	t.Case("Get says whether it found a key that is there", true, func() any {
		table := New(4)
		table.Put("ant", 7)
		_, ok := table.Get("ant")
		return ok
	})
	t.Case("Get says whether it found a key in an empty table", false, func() any {
		_, ok := New(4).Get("ant")
		return ok
	})
	t.Case("Get says whether it found a key that shares a bucket", false, func() any {
		table := New(1)
		table.Put("ant", 7)
		_, ok := table.Get("bee")
		return ok
	})
	t.Case("Put the same key twice, then Get it", 2, func() any {
		table := New(4)
		table.Put("ant", 1)
		table.Put("ant", 2)
		v, _ := table.Get("ant")
		return v
	})
	t.Case("Put the same key twice keeps one entry", 1, func() any {
		table := New(1)
		table.Put("ant", 1)
		table.Put("ant", 2)
		n := 0
		for e := table.buckets[0]; e != nil && n < 100; e = e.next {
			n++
		}
		return n
	})
	t.Case("a key that shares a bucket keeps its own value", 1, func() any {
		table := New(1)
		table.Put("ant", 1)
		table.Put("bee", 2)
		v, _ := table.Get("ant")
		return v
	})
}
