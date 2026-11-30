package binarysearchtree

import (
	"fmt"
	"strings"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// draw shows a tree as "20(10,30)". It stops after 50 levels, so a tree that loops back on itself still ends.
func draw(n *Node, depth int) string {
	if n == nil {
		return ""
	}
	if depth > 50 {
		return "..."
	}
	if n.left == nil && n.right == nil {
		return fmt.Sprint(n.data)
	}
	return fmt.Sprintf("%d(%s,%s)", n.data, draw(n.left, depth+1), draw(n.right, depth+1))
}

// sample is 20(10(5,15),30(25,40)), built by hand, so one broken function doesn't fail every case.
func sample() *Node {
	leaf := func(data int) *Node { return &Node{data: data} }
	return &Node{data: 20, left: &Node{data: 10, left: leaf(5), right: leaf(15)}, right: &Node{data: 30, left: leaf(25), right: leaf(40)}}
}

// Check tests the tree in this package.
func Check(t *check.T) {
	for _, c := range []struct {
		values []int
		want   string
	}{
		{[]int{}, ""}, {[]int{7}, "7"}, {[]int{20, 10, 30, 5, 15, 25, 40}, "20(10(5,15),30(25,40))"},
		{[]int{1, 2, 3}, "1(,2(,3))"}, {[]int{3, 2, 1}, "3(2(1,),)"}, {[]int{5, 5, 5}, "5"},
	} {
		c := c
		t.Case(fmt.Sprintf("BuildBST from %v", c.values), c.want, func() any { return draw(NewBinarySearchTree(c.values).BuildBST(), 0) })
	}
	bst := &BinarySearchTree{}
	for _, c := range []struct {
		value int
		want  string
	}{{12, "20(10(5,15(12,)),30(25,40))"}, {50, "20(10(5,15),30(25,40(,50)))"}, {15, "20(10(5,15),30(25,40))"}} {
		c := c
		t.Case(fmt.Sprintf("Insert %d", c.value), c.want, func() any { return draw(bst.Insert(sample(), c.value), 0) })
	}
	t.Case("Insert 4 into an empty tree", "4", func() any { return draw(bst.Insert(nil, 4), 0) })

	for _, value := range []int{20, 10, 30, 5, 15, 25, 40, 1, 12, 99} {
		value := value
		want := value != 1 && value != 12 && value != 99
		t.Case(fmt.Sprintf("Search %d in %s", value, draw(sample(), 0)), want, func() any { return bst.Search(sample(), value) })
	}
	t.Case("Search 1 in an empty tree", false, func() any { return bst.Search(nil, 1) })

	for _, c := range []struct {
		value int
		want  string
	}{
		{5, "20(10(,15),30(25,40))"}, {40, "20(10(5,15),30(25,))"}, {10, "20(15(5,),30(25,40))"}, {20, "25(10(5,15),30(,40))"}, {99, "20(10(5,15),30(25,40))"},
	} {
		c := c
		t.Case(fmt.Sprintf("DeleteNode(%d) from %s", c.value, draw(sample(), 0)), c.want, func() any { return draw(sample().DeleteNode(c.value), 0) })
	}
	t.Case("DeleteNode(2) when 2 has only a left child", "5(1,)", func() any {
		return draw((&Node{data: 5, left: &Node{data: 2, left: &Node{data: 1}}}).DeleteNode(2), 0)
	})
	t.Case("DeleteNode(2) when 2 has only a right child", "5(3,)", func() any {
		return draw((&Node{data: 5, left: &Node{data: 2, right: &Node{data: 3}}}).DeleteNode(2), 0)
	})
	t.Case("DeleteNode(7) when 7 is the whole tree", "", func() any { return draw((&Node{data: 7}).DeleteNode(7), 0) })
	t.Case("InOrderSuccessor of the right side", 25, func() any { return sample().right.InOrderSuccessor().data })

	printed := func(name, want string, f func()) {
		t.Case(name, want, func() any {
			return strings.Join(strings.Fields(check.Printed(f)), " ")
		})
	}
	printed("InOrderTraversalBST", "5 10 15 20 25 30 40", func() { sample().InOrderTraversalBST() })
	printed("PrintInRange(10, 25)", "10 15 20 25", func() { sample().PrintInRange(10, 25) })
	printed("PrintInRange(1, 4)", "", func() { sample().PrintInRange(1, 4) })
	printed("PrintInRange(26, 50)", "30 40", func() { sample().PrintInRange(26, 50) })
	printed("PrintRootToLeafPaths", "20->10->5 20->10->15 20->30->25 20->30->40", func() { sample().PrintRootToLeafPaths(nil) })
	printed("PrintRootToLeafPaths with one child", "2->1", func() { (&Node{data: 2, left: &Node{data: 1}}).PrintRootToLeafPaths(nil) })
}
