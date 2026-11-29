package binarytree

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func init() {
	nodes := viz.Ints("preorder, -1 is nil", "1, 2, 4, -1, -1, 5, -1, -1, 3, -1, 6, -1, -1")
	nodes.Max = 32
	run := func(fn func(*Node)) func(viz.In) {
		return func(in viz.In) {
			root := NewBinaryTree(in.Ints(nodes.Name)).BuildTree()
			viz.Watch("root", &root)
			viz.Step("Start at the root.", viz.At("root", root))
			fn(root)
		}
	}
	in := []viz.Input{nodes}
	viz.Register("binary-tree",
		viz.Demo{Name: "Preorder", Inputs: in, Run: run((*Node).PreOrderTraversal)},
		viz.Demo{Name: "Inorder", Inputs: in, Run: run((*Node).InOrderTraversal)},
		viz.Demo{Name: "Postorder", Inputs: in, Run: run((*Node).PostOrderTraversal)},
		viz.Demo{Name: "Level order", Inputs: in, Run: run((*Node).LevelOrder)},
		viz.Demo{Name: "Height", Inputs: in, Run: run(func(n *Node) { n.Height() })},
	)
}
