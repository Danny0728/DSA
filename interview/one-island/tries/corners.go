//go:build ignore

// want: fail

package main

// Joins water and land at corners too.
func CountLakes(grid [][]int, row, col int) int {
	// One more square on every side, all sea, joins up the water outside.
	rows, cols := len(grid)+2, len(grid[0])+2
	seen := make([][]bool, rows)
	for r := range seen {
		seen[r] = make([]bool, cols)
	}

	land := func(r, c int) bool {
		return r > 0 && c > 0 && r < rows-1 && c < cols-1 && grid[r-1][c-1] == 1
	}
	var walk func(r, c int, island bool)
	walk = func(r, c int, island bool) {
		if r < 0 || c < 0 || r == rows || c == cols || seen[r][c] || island && !land(r, c) {
			return
		}
		seen[r][c] = true
		walk(r-1, c, island)
		walk(r+1, c, island)
		walk(r, c-1, island)
		walk(r, c+1, island)
		walk(r-1, c-1, island)
		walk(r-1, c+1, island)
		walk(r+1, c-1, island)
		walk(r+1, c+1, island)
	}

	walk(row+1, col+1, true) // the island, and only it
	walk(0, 0, false)        // everything outside it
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
