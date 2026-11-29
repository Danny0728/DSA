// Package mergesort sorts each half, then merges two sorted halves into one.
package mergesort

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// MergeSort sorts arr from index low up to and including high.
func MergeSort(arr []int, low, high int) {
	defer viz.Call("MergeSort(%d, %d)", low, high)()
	if low >= high {
		return
	}
	mid := low + (high-low)/2
	viz.Step(viz.F("Split indexes %d to %d after index %d.", low, high, mid), viz.At("low", low), viz.At("mid", mid), viz.At("high", high), viz.Window(low, high))
	MergeSort(arr, low, mid)
	MergeSort(arr, mid+1, high)
	merge(arr, low, mid, high)
}

// merge joins two sorted neighbours using a spare slice.
func merge(arr []int, low, mid, high int) {
	merged := make([]int, 0, high-low+1)
	viz.Watch("merged", &merged)
	left, right := low, mid+1
	for left <= mid && right <= high {
		viz.Step(viz.F("Which is smaller, %d or %d?", arr[left], arr[right]), viz.At("left", left), viz.At("right", right), viz.Compare(left, right), viz.Window(low, high))
		if arr[left] <= arr[right] {
			merged = append(merged, arr[left])
			left++
		} else {
			merged = append(merged, arr[right])
			right++
		}
	}
	merged = append(merged, arr[left:mid+1]...)
	merged = append(merged, arr[right:high+1]...)
	viz.Step("One side ran out, so the rest follows as it is.", viz.Window(low, high))
	copy(arr[low:], merged)
	viz.Step(viz.F("Copy it back. Indexes %d to %d are sorted.", low, high), viz.Window(low, high))
	viz.Unwatch("merged")
}
