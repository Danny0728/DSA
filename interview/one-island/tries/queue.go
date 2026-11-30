//go:build ignore

// want: pass

package main

// Breadth-first, with a queue instead of recursion.
func CountLakes(grid [][]int, row, col int) int {
	rows, cols := len(grid)+2, len(grid[0])+2
	mark := make([]int, rows*cols)
	spread := func(start, as int, can func(r, c int) bool) {
		mark[start] = as
		queue := []int{start}
		for len(queue) > 0 {
			at := queue[0]
			queue = queue[1:]
			r, c := at/cols, at%cols
			for _, d := range [][2]int{{1, 0}, {-1, 0}, {0, 1}, {0, -1}} {
				nr, nc := r+d[0], c+d[1]
				if nr >= 0 && nc >= 0 && nr < rows && nc < cols && mark[nr*cols+nc] == 0 && can(nr, nc) {
					mark[nr*cols+nc] = as
					queue = append(queue, nr*cols+nc)
				}
			}
		}
	}
	spread((row+1)*cols+col+1, 1, func(r, c int) bool {
		return r > 0 && c > 0 && r < rows-1 && c < cols-1 && grid[r-1][c-1] == 1
	})
	any := func(r, c int) bool { return true }
	spread(0, 2, any)
	lakes := 0
	for i := range mark {
		if mark[i] == 0 {
			lakes++
			spread(i, 2, any)
		}
	}
	return lakes
}
