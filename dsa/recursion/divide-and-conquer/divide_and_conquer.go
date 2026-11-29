// Package divideandconquer solves a problem by solving a smaller copy of it.
package divideandconquer

import "github.com/Danny0728/GrokkingAlgorithms/viz"

// 4.1 write a recursive function to add in a list.
func AddNums(arr []int, index int) int {
	defer viz.Call("AddNums(index %d)", index)()
	if index == 0 {
		viz.Step(viz.F("Base case. The sum of one number is itself, %d.", arr[index]), viz.At("index", index), viz.Keep(viz.Done(index)))
		return arr[index]
	}
	viz.Step(viz.F("Set %d aside and ask for the sum of everything before it.", arr[index]), viz.At("index", index), viz.Active(index))
	return arr[index] + AddNums(arr, index-1)
}

// 4.2 write a recursive function to return no.of items in a list.
func CountItems(arr []int, index int) int {
	if index < 0 {
		return 0
	}
	return 1 + CountItems(arr, index-1)
}

// 4.3  write a recursive function to get the max int in a slice
func GetMaxNo(arr []int, index, maxNumber int) int {
	if index < 0 {
		return maxNumber
	}
	// fmt.Println(maxNumber)
	defer viz.Call("GetMaxNo(index %d, max %d)", index, maxNumber)()
	viz.Step(viz.F("Is %d larger than %d?", arr[index], maxNumber), viz.At("index", index), viz.Compare(index), viz.Var("maxNumber", maxNumber))
	if arr[index] > maxNumber {
		maxNumber = arr[index]
	}
	return GetMaxNo(arr, index-1, maxNumber)
}

/*4.4 write a binary search using recursive algorithm
 */
func BinarySearchRecursive(arr []int, high, low, noToSearch int) int {
	if high >= low {
		mid := low + (high-low)/2
		if arr[mid] == noToSearch {
			return mid
		}
		if arr[mid] < noToSearch {
			return BinarySearchRecursive(arr, high, mid+1, noToSearch)
		} else {
			return BinarySearchRecursive(arr, mid-1, low, noToSearch)
		}
	} else {
		return -1
	}
}
