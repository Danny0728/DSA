//go:build ignore

// want: fail

package main

// Cuts a, and forgets that a can be the longer list.
func KthCheapest(a, b []int, k int) int {
	low, high := 0, len(a)
	for low <= high {
		i := (low + high) / 2
		j := k - i
		switch {
		case i > 0 && j < len(b) && a[i-1] > b[j]:
			high = i - 1
		case j > 0 && i < len(a) && b[j-1] > a[i]:
			low = i + 1
		case i == 0:
			return b[j-1]
		case j == 0:
			return a[i-1]
		case a[i-1] > b[j-1]:
			return a[i-1]
		default:
			return b[j-1]
		}
	}
	return 0
}
