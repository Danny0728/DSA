package twopricelists

import (
	"fmt"
	"math/rand"
	"sort"
	"time"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check says whether KthCheapest gives the right answers, quickly enough.
func Check(t *check.T) {
	one := func(want int, a, b []int, k int) {
		t.Case(fmt.Sprintf("KthCheapest(%v, %v, %d)", a, b, k), want, func() any { return KthCheapest(a, b, k) })
	}
	one(6, []int{2, 5, 9}, []int{1, 6, 7}, 4)
	one(1, []int{2, 5, 9}, []int{1, 6, 7}, 1)
	one(9, []int{2, 5, 9}, []int{1, 6, 7}, 6)
	one(3, []int{}, []int{1, 3}, 2)
	one(1, []int{1, 3}, []int{}, 1)
	one(4, []int{4}, []int{}, 1)
	one(8, []int{8}, []int{2}, 2)
	one(5, []int{5, 5, 5}, []int{5, 5}, 4)
	one(2, []int{1, 1, 2}, []int{1, 2, 2}, 4)
	one(3, []int{1, 2}, []int{3, 4, 5}, 3)
	one(2, []int{3, 4, 5}, []int{1, 2}, 2)
	one(7, []int{7}, []int{1, 2, 3, 4, 5, 6, 8}, 7)
	one(6, []int{1, 2, 3, 4, 5, 6, 8}, []int{7}, 6)

	r := rand.New(rand.NewSource(1))
	list := func(n, most int) []int {
		out := make([]int, n)
		for i := range out {
			out[i] = 1 + r.Intn(most)
		}
		sort.Ints(out)
		return out
	}
	for i := 0; i < 200; i++ {
		a, b := list(r.Intn(9), 20), list(1+r.Intn(8), 20)
		both := append(append([]int{}, a...), b...)
		sort.Ints(both)
		k := 1 + r.Intn(len(both))
		one(both[k-1], a, b, k)
	}

	const million = 1_000_000
	// Adding up small steps sorts a long list as it is made, so the check has little to do before your code runs.
	climb := func() []int {
		out, price := make([]int, million), 0
		for i := range out {
			price += r.Intn(3)
			out[i] = price
		}
		return out
	}
	a, b := climb(), climb()
	both := make([]int, 0, 2*million)
	for i, j := 0, 0; i < million || j < million; {
		if j == million || i < million && a[i] <= b[j] {
			both = append(both, a[i])
			i++
		} else {
			both = append(both, b[j])
			j++
		}
	}
	t.Fast("2,000 questions about two lists of a million", 500*time.Millisecond, "all right", func() any {
		for i := 1; i <= 2000; i++ {
			k := i * 1000
			if got := KthCheapest(a, b, k); got != both[k-1] {
				return fmt.Sprintf("%d for k = %d, where %d was right", got, k, both[k-1])
			}
		}
		return "all right"
	})
}
