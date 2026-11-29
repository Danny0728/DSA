package binarysearchtree

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	nodes := viz.Ints("insert order", "20, 10, 30, 5, 15, 25, 40")
	run := func(fn func(bst *BinarySearchTree, root *Node, v int) *Node) func(viz.In) {
		return func(in viz.In) {
			bst := NewBinarySearchTree(in.Ints("insert order"))
			var root *Node
			viz.Quiet(func() { root = bst.BuildBST() })
			viz.Watch("root", &root)
			root = fn(bst, root, in.Int("value"))
			viz.Step("Finished. Smaller values are on the left, larger on the right.")
		}
	}
	viz.Register("binary-search-tree",
		viz.Demo{Name: "Search", Inputs: []viz.Input{nodes, viz.Int("value", 25)}, Run: run(func(b *BinarySearchTree, r *Node, v int) *Node {
			b.Search(r, v)
			return r
		})},
		viz.Demo{Name: "Insert", Inputs: []viz.Input{nodes, viz.Int("value", 12)}, Run: run(func(b *BinarySearchTree, r *Node, v int) *Node {
			return b.Insert(r, v)
		})},
		viz.Demo{Name: "Delete", Inputs: []viz.Input{nodes, viz.Int("value", 20)}, Run: run(func(b *BinarySearchTree, r *Node, v int) *Node {
			return r.DeleteNode(v)
		})},
	)
}
