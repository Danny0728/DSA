package oneisland

import (
	"fmt"
	"strings"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// Check says whether CountLakes gives the right answers.
func Check(t *check.T) {
	photo := func(rows []string) [][]int {
		grid := make([][]int, len(rows))
		for r, row := range rows {
			for _, square := range row {
				grid[r] = append(grid[r], int(square-'0'))
			}
		}
		return grid
	}
	// The rows are written as one string, with spaces between them.
	one := func(what string, want int, rows string, row, col int) {
		name := fmt.Sprintf("%s: rows %s, from row %d, column %d", what, strings.ReplaceAll(rows, " ", ", "), row, col)
		t.Case(name, want, func() any { return CountLakes(photo(strings.Fields(rows)), row, col) })
	}
	one("the example", 2, "111101 101101 110101 111101", 0, 0)
	one("no lake", 0, "111 111", 1, 1)
	one("one square", 0, "1", 0, 0)
	one("one square in the sea", 0, "000 010 000", 1, 1)
	one("the island fills the edge", 1, "111 101 111", 0, 0)
	one("water that reaches the edge", 0, "111 100 111", 0, 0)
	one("a lake beside a missing corner", 1, "011 101 111", 1, 0)
	one("water that leaves across another island", 0, "0110 1001 1111", 2, 0)
	one("a lake of three squares", 1, "11111 10001 11111", 0, 2)
	one("lakes that touch only at a corner", 2, "1111 1011 1101 1111", 0, 0)

	two := "11100111 10100101 11100111"
	one("two islands, from the left", 1, two, 0, 0)
	one("two islands, from the right", 1, two, 2, 7)
	inside := "11111 10001 10101 10001 11111"
	one("a tiny island in a lake", 1, inside, 0, 0)
	one("that tiny island", 0, inside, 2, 2)
	one("a tiny island across a lake, corner to corner", 1, "11111 10011 10101 11001 11111", 0, 0)
	nested := "1111111 1000001 1011101 1010101 1011101 1000001 1111111"
	one("an island with a lake, inside a lake", 1, nested, 0, 0)
	one("the inner island", 1, nested, 2, 2)
	together := "01100 10010 10010 01100"
	one("water held by several islands", 0, together, 0, 1)
	one("the same water, from another of them", 0, together, 1, 0)

	// Land that winds through the whole photo, 60 by 60, and closes one lake at its end.
	snake := make([][]int, 60)
	for r := range snake {
		snake[r] = make([]int, 60)
		for c := range snake[r] {
			if r%2 == 0 || r%4 == 1 && c == 59 || r%4 == 3 && c == 0 {
				snake[r][c] = 1
			}
		}
	}
	snake[57][57] = 1
	t.Case("land that winds through a photo of 60 by 60", 1, func() any { return CountLakes(snake, 0, 0) })
	full := make([][]int, 60)
	for r := range full {
		full[r] = make([]int, 60)
		for c := range full[r] {
			full[r][c] = 1
		}
	}
	t.Case("a photo of 60 by 60 that is all land", 0, func() any { return CountLakes(full, 30, 30) })
}
