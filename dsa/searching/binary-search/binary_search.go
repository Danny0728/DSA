// Package binarysearch finds a value in a sorted slice by halving it.
package binarysearch

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func BinarySearch(arr interface{}, item interface{}) int {
	switch arr := arr.(type) {
	case []int:
		return BinarySearchForInt(arr, item.(int))
	case []string:
		return BinarySearchforString(arr, item.(string))
	default:
		return -1 // Unsupported type
	}
}

// array of int and one item tocheck
func BinarySearchForInt(arr []int, numberToCheck int) int {
	low := 0
	high := len(arr) - 1
	viz.Step(viz.F("The slice is sorted, so %d can only be between low and high.", numberToCheck), viz.At("low", low), viz.At("high", high), viz.Var("numberToCheck", numberToCheck))

	for low <= high { //not narrowed down to single element
		mid := (low + high) / 2
		guess := arr[mid]
		viz.Step(viz.F("Look in the middle. Index %d holds %d.", mid, guess), viz.At("low", low), viz.At("mid", mid), viz.At("high", high), viz.Window(low, high), viz.Compare(mid), viz.Var("numberToCheck", numberToCheck), viz.Var("guess", guess))
		if guess == numberToCheck {
			viz.Step(viz.F("%d is the number. Found at index %d.", guess, mid), viz.At("mid", mid), viz.Done(mid), viz.Window(mid, mid))
			return mid
		}
		if guess < numberToCheck {
			low = mid + 1
			viz.Step(viz.F("%d is too small. Everything up to index %d is ruled out.", guess, mid), viz.At("low", low), viz.At("high", high), viz.Window(low, high), viz.Var("numberToCheck", numberToCheck), viz.Var("guess", guess))
		} else {
			high = mid - 1
			viz.Step(viz.F("%d is too big. Everything from index %d on is ruled out.", guess, mid), viz.At("low", low), viz.At("high", high), viz.Window(low, high), viz.Var("numberToCheck", numberToCheck), viz.Var("guess", guess))
		}
	}
	viz.Step(viz.F("low has passed high. %d is not here.", numberToCheck), viz.Window(0, -1))
	return -1 // return -1 if item doesnt exists
}
func BinarySearchforString(arr []string, numberToCheck string) int {
	low := 0
	high := len(arr) - 1

	for low <= high { //not narrowed down to single element
		mid := (low + high) / 2
		guess := arr[mid]
		if guess == numberToCheck {
			return mid
		}
		if guess < numberToCheck {
			low = mid + 1
		} else {
			high = mid - 1
		}
	}
	return -1 // return -1 if item doesnt exists
}
func BinarySearchFindSqrtRoot(number int) int {
	left, right := 0, number+1
	for left < right {
		mid := (left + right) / 2
		if mid*mid > number {
			right = mid
		} else {
			left = mid + 1
		}
	}
	return left - 1
}
