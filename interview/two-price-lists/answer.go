// Package twopricelists finds a price in two sorted lists without merging them.
package twopricelists

// KthCheapest returns the price in position k, counting from 1, as if both lists were one.
func KthCheapest(a, b []int, k int) int {
	for {
		if len(a) == 0 {
			return b[k-1]
		}
		if len(b) == 0 {
			return a[k-1]
		}
		if k == 1 {
			if a[0] < b[0] {
				return a[0]
			}
			return b[0]
		}
		// Look about k/2 prices into each list.
		i, j := k/2, k/2
		if i > len(a) {
			i = len(a)
		}
		if j > len(b) {
			j = len(b)
		}
		// Everything up to the cheaper of the two comes before position k.
		if a[i-1] < b[j-1] {
			a, k = a[i:], k-i
		} else {
			b, k = b[j:], k-j
		}
	}
}
