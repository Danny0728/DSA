//go:build ignore

// want: fail

package main

// Counts every lake in the photo, whichever island it is on.
func CountLakes(grid [][]int, row, col int) int {
	rows, cols := len(grid), len(grid[0])
	seen := map[[2]int]bool{}
	edge := false
	var walk func(r, c int)
	walk = func(r, c int) {
		if r < 0 || c < 0 || r == rows || c == cols {
			edge = true
			return
		}
		if grid[r][c] == 1 || seen[[2]int{r, c}] {
			return
		}
		seen[[2]int{r, c}] = true
		walk(r-1, c)
		walk(r+1, c)
		walk(r, c-1)
		walk(r, c+1)
	}
	lakes := 0
	for r := range grid {
		for c := range grid[r] {
			if grid[r][c] == 0 && !seen[[2]int{r, c}] {
				edge = false
				walk(r, c)
				if !edge {
					lakes++
				}
			}
		}
	}
	return lakes
}
