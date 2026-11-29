// Package quicksort splits a slice around a pivot, then sorts each side.
package quicksort

import (
	"math/rand"

	"github.com/Danny0728/GrokkingAlgorithms/viz"
)

// quickSort uses divide&conquer and recursion for implementation
/*
Average time complexity - O(n logn)
Worst Case - O(n^2)
BestCase - O(n logn)
*/
func QuickSort(arr []int) []int {
	if len(arr) < 2 {
		return arr
	}

	pivotIndex := rand.Intn(len(arr))
	pivot := arr[pivotIndex]
	arr[0], arr[pivotIndex] = arr[pivotIndex], arr[0]
	var (
		leftArr, rightArr []int
	)

	for _, num := range arr[1:] {
		if num <= pivot {
			leftArr = append(leftArr, num)
		} else {
			rightArr = append(rightArr, num)
		}
	}

	sortedLeft := QuickSort(leftArr)
	sortedRight := QuickSort(rightArr)

	return append(append(sortedLeft, pivot), sortedRight...)
}

// I wanted to do inplace quickSort as selectionSort is also inplace inherently
func InPlaceQuickSort(arr []int, high, low int) {
	defer viz.Call("InPlaceQuickSort(high %d, low %d)", high, low)()
	if low < high {
		pivotIndex := Partition(arr, high, low)
		viz.Step(viz.F("%d is in its final place. Sort each side of it.", arr[pivotIndex]), viz.Window(low, high), viz.Keep(viz.Done(pivotIndex)))
		InPlaceQuickSort(arr, pivotIndex-1, low)
		InPlaceQuickSort(arr, high, pivotIndex+1)
	}
}

func Partition(arr []int, high, low int) int {
	pivot := arr[high]
	viz.Step(viz.F("Use the last value, %d, as the pivot.", pivot), viz.Window(low, high), viz.Target(high))
	i := low - 1 //i is just a conceptual counter, to let us understand that if an element is less that the pivot
	//they have a place to be.

	for j := low; j < high; j++ {
		viz.Step(viz.F("Is %d smaller than the pivot %d?", arr[j], pivot), viz.At("i", i), viz.At("j", j), viz.Compare(j), viz.Target(high), viz.Window(low, high))
		if arr[j] < pivot {
			i++
			arr[i], arr[j] = arr[j], arr[i]
			viz.Step("Yes. Move it to the smaller side.", viz.At("i", i), viz.At("j", j), viz.Swap(i, j), viz.Target(high), viz.Window(low, high))
		}
	}
	arr[i+1], arr[high] = arr[high], arr[i+1] //so that element to its left are lesser than pivot while to its right greater.
	viz.Step("Put the pivot between the two sides.", viz.Swap(i+1, high), viz.Window(low, high))
	return i + 1
}
