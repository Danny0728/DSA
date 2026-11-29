// Package selectionsort finds the smallest remaining value and puts it next.
package selectionsort

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// SelectionSort sorts a slice of integers in ascending order using the Selection Sort algorithm
/*
Average time complexity - O(n^2)
Worst Case - O(n^2)
BestCase - O(n^2)
*/
func SelectionSort(arr []int) {

	for i := 0; i < len(arr)-1; i++ {
		min_index := i
		viz.Step(viz.F("Find the smallest value from index %d on. Assume it is %d.", i, arr[i]), viz.At("i", i), viz.Target(i))
		for j := i + 1; j < len(arr); j++ {
			viz.Step(viz.F("Is %d smaller than %d?", arr[j], arr[min_index]), viz.At("i", i), viz.At("j", j), viz.Compare(j), viz.Target(min_index))
			if arr[j] < arr[min_index] {
				min_index = j
				viz.Step(viz.F("Yes. %d is the smallest so far.", arr[j]), viz.At("i", i), viz.At("j", j), viz.Target(min_index))
			}
		}
		//this improves efficiency as it reduces unnecessary swap if that element is already in correct position.
		if min_index != i {
			arr[i], arr[min_index] = arr[min_index], arr[i]
			viz.Step(viz.F("Swap %d into index %d.", arr[i], i), viz.Swap(i, min_index))
		}
		viz.Step(viz.F("%d is in its final place.", arr[i]), viz.Keep(viz.Done(i)))
	}
}
