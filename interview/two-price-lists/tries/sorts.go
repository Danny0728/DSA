//go:build ignore

// want: slow

package main

import "sort"

func KthCheapest(a, b []int, k int) int {
	both := append(append([]int{}, a...), b...)
	sort.Ints(both)
	return both[k-1]
}
