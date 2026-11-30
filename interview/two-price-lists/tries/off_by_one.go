//go:build ignore

// want: fail

package main

import "sort"

func KthCheapest(a, b []int, k int) int {
	both := append(append([]int{}, a...), b...)
	sort.Ints(both)
	if k == len(both) {
		return both[k-1]
	}
	return both[k]
}
