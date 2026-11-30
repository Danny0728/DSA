//go:build ignore

// want: fail

package main

// Counts water that reaches the edge of the photo as a lake.
func CountLakes(grid [][]int, row, col int) int {
	rows, cols := len(grid), len(grid[0])
	seen := make([][]bool, rows)
	for r := range seen {
		seen[r] = make([]bool, cols)
	}
	var walk func(r, c int, island bool)
	walk = func(r, c int, island bool) {
		if r < 0 || c < 0 || r == rows || c == cols || seen[r][c] || island && grid[r][c] == 0 {
			return
		}
		seen[r][c] = true
		walk(r-1, c, island)
		walk(r+1, c, island)
		walk(r, c-1, island)
		walk(r, c+1, island)
	}
	walk(row, col, true)
	lakes := 0
	for r := range seen {
		for c := range seen[r] {
			if !seen[r][c] {
				lakes++
				walk(r, c, false)
			}
		}
	}
	return lakes
}
