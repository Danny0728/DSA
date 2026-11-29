package quicksort

import (
	"reflect"
	"sort"
	"testing"
)

func TestQuickSort(t *testing.T) {
	input := []int{13, 2, 3, 10, 5, 6, 7, 18, 22, 0, 8, 99, 1}
	expected := []int{0, 1, 2, 3, 5, 6, 7, 8, 10, 13, 18, 22, 99}

	result := QuickSort(input)
	if !reflect.DeepEqual(result, expected) {
		t.Errorf("QuickSort returned %v, \n Expected %v", result, expected)
	}
}

func TestInPlaceQuickSort(t *testing.T) {
	for _, input := range [][]int{{}, {1}, {1, 2, 3}, {3, 2, 1}, {2, 2, 2}, {13, 2, 3, 10, 5, 0, 99, 1}} {
		got := append([]int{}, input...)
		InPlaceQuickSort(got, len(got)-1, 0)
		want := append([]int{}, input...)
		sort.Ints(want)
		if !reflect.DeepEqual(got, want) {
			t.Errorf("InPlaceQuickSort(%v) = %v, want %v", input, got, want)
		}
	}
}
