//go:build ignore

// want: slow

package main

func KthCheapest(a, b []int, k int) int {
	i, j := 0, 0
	for {
		price := 0
		if j == len(b) || i < len(a) && a[i] < b[j] {
			price = a[i]
			i++
		} else {
			price = b[j]
			j++
		}
		k--
		if k == 0 {
			return price
		}
	}
}
