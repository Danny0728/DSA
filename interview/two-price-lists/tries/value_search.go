//go:build ignore

// want: pass

package main

import "sort"

// Searches for the price itself: the lowest that at least k prices are no higher than.
func KthCheapest(a, b []int, k int) int {
	low, high := 0, 0
	for _, list := range [][]int{a, b} {
		if len(list) > 0 && list[len(list)-1] > high {
			high = list[len(list)-1]
		}
	}
	for low < high {
		mid := (low + high) / 2
		if sort.SearchInts(a, mid+1)+sort.SearchInts(b, mid+1) >= k {
			high = mid
		} else {
			low = mid + 1
		}
	}
	return low
}
