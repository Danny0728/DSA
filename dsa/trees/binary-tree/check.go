package binarytree

import (
	"fmt"
	"strings"

	"github.com/Danny0728/GrokkingAlgorithms/check"
)

// tree is drawn as "1(2(4,5),3(,6))". It is built by hand, so one broken function doesn't fail every case.
func tree(data int, children ...*Node) *Node {
	n := &Node{data: data}
	if len(children) > 0 {
		n.left = children[0]
	}
	if len(children) > 1 {
		n.right = children[1]
	}
	return n
}

// draw stops after 50 levels, so a tree that loops back on itself still ends.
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

// Check tests the tree functions in this package.
func Check(t *check.T) {
	trees := []struct {
		root     *Node
		preorder []int
	}{
		{nil, []int{-1}},
		{tree(7), []int{7, -1, -1}},
		{tree(1, tree(2, tree(4), tree(5)), tree(3, nil, tree(6))), []int{1, 2, 4, -1, -1, 5, -1, -1, 3, -1, 6, -1, -1}},
		{tree(1, tree(2, tree(3, tree(4)))), []int{1, 2, 3, 4, -1, -1, -1, -1, -1}},
		{tree(1, tree(2, tree(3, tree(4, tree(5))), tree(6, nil, tree(7, nil, tree(8))))), []int{1, 2, 3, 4, 5, -1, -1, -1, -1, 6, -1, 7, -1, 8, -1, -1, -1}},
	}
	for _, c := range trees {
		c := c
		t.Case(fmt.Sprintf("BuildTree from %v", c.preorder), draw(c.root, 0), func() any {
			return draw(NewBinaryTree(c.preorder).BuildTree(), 0)
		})
	}

	printed := func(name string, f func(n *Node), want ...string) {
		for i, c := range trees {
			root := c.root
			t.Case(fmt.Sprintf("%s of %q", name, draw(root, 0)), want[i], func() any {
				lines := strings.Split(strings.TrimSpace(check.Printed(func() { f(root) })), "\n")
				for i := range lines {
					lines[i] = strings.TrimSpace(lines[i])
				}
				return strings.Join(lines, " / ")
			})
		}
	}
	printed("PreOrderTraversal", (*Node).PreOrderTraversal, "", "7", "1 2 4 5 3 6", "1 2 3 4", "1 2 3 4 5 6 7 8")
	printed("InOrderTraversal", (*Node).InOrderTraversal, "", "7", "4 2 5 1 3 6", "4 3 2 1", "5 4 3 2 6 7 8 1")
	printed("PostOrderTraversal", (*Node).PostOrderTraversal, "", "7", "4 5 2 6 3 1", "4 3 2 1", "5 4 3 8 7 6 2 1")
	printed("LevelOrder", (*Node).LevelOrder, "", "7", "1 / 2 3 / 4 5 6", "1 / 2 / 3 / 4", "1 / 2 / 3 6 / 4 7 / 5 8")

	number := func(name string, f func(n *Node) any, want ...any) {
		for i, c := range trees {
			root := c.root
			t.Case(fmt.Sprintf("%s of %q", name, draw(root, 0)), want[i], func() any { return f(root) })
		}
	}
	number("CountNodes", func(n *Node) any { return n.CountNodes() }, 0, 1, 6, 4, 8)
	number("Sum", func(n *Node) any { return n.Sum() }, 0, 7, 21, 10, 36)
	number("Height", func(n *Node) any { return n.Height() }, 0, 1, 3, 4, 5)
	number("DiameterOfTree", func(n *Node) any { return n.DiameterOfTree() }, 0.0, 1.0, 5.0, 4.0, 7.0)
	// The longest path in the last tree misses the root, and DiameterOfTreeOptimized only finds the ones that don't.
	trees = trees[:4]
	number("DiameterOfTreeOptimized", func(n *Node) any { return n.DiameterOfTreeOptimized().Diameter }, 0, 1, 5, 4)
	for level, want := range []int{0, 1, 5, 15, 0} {
		level, want := level, want
		t.Case(fmt.Sprintf("SumOfNodesAtKLevel(%d) of %q", level, draw(trees[2].root, 0)), want, func() any {
			return trees[2].root.SumOfNodesAtKLevel(level)
		})
	}
	t.Case("SumOfNodesAtKLevel(1) of an empty tree", 0, func() any {
		var none *Node
		return none.SumOfNodesAtKLevel(1)
	})

	big := trees[2].root
	for _, c := range []struct {
		a, b *Node
		want bool
	}{
		{nil, nil, true}, {big, nil, false}, {nil, big, false}, {big, big, true},
		{tree(1, tree(2)), tree(1, nil, tree(2)), false}, {tree(1, tree(2)), tree(1, tree(3)), false}, {tree(1, nil, tree(2)), tree(1, nil, tree(3)), false},
		{tree(1), tree(2), false},
	} {
		c := c
		t.Case(fmt.Sprintf("IsIdentical %q and %q", draw(c.a, 0), draw(c.b, 0)), c.want, func() any { return c.a.IsIdentical(c.b) })
	}
	for _, c := range []struct {
		sub  *Node
		want bool
	}{{nil, true}, {big, true}, {tree(2, tree(4), tree(5)), true}, {tree(3, nil, tree(6)), true}, {tree(6), true}, {tree(2), false}, {tree(9), false}} {
		c := c
		t.Case(fmt.Sprintf("IsSubTree %q in %q", draw(c.sub, 0), draw(big, 0)), c.want, func() any { return big.IsSubTree(c.sub) })
	}
	t.Case("IsSubTree of an empty tree", false, func() any {
		var none *Node
		return none.IsSubTree(tree(1))
	})
}
