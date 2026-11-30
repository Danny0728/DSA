//go:build ignore

// want: pass

package main

// Writes on the photo itself instead of keeping a second grid.
func CountLakes(grid [][]int, row, col int) int {
	rows, cols := len(grid), len(grid[0])
	var island, fill func(r, c int) bool
	island = func(r, c int) bool {
		if r < 0 || c < 0 || r == rows || c == cols || grid[r][c] != 1 {
			return false
		}
		grid[r][c] = 2
		island(r-1, c)
		island(r+1, c)
		island(r, c-1)
		island(r, c+1)
		return true
	}
	// Reports whether the water stays inside.
	fill = func(r, c int) bool {
		if r < 0 || c < 0 || r == rows || c == cols {
			return false
		}
		if grid[r][c] > 1 {
			return true
		}
		grid[r][c] = 3
		up, down := fill(r-1, c), fill(r+1, c)
		left, right := fill(r, c-1), fill(r, c+1)
		return up && down && left && right
	}
	island(row, col)
	lakes := 0
	for r := range grid {
		for c := range grid[r] {
			if grid[r][c] < 2 && fill(r, c) {
				lakes++
			}
		}
	}
	return lakes
}
