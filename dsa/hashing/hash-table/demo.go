package hashtable

import "github.com/Danny0728/GrokkingAlgorithms/viz"

func fill(words []string) *Table {
	t := New(5)
	viz.Watch("table", t)
	for i, w := range words {
		t.Put(w, (i+1)*10)
	}
	return t
}

func init() {
	viz.Register("hash-table",
		viz.Demo{Name: "Put", Inputs: []viz.Input{viz.Text("keys", "ana, ben, cy, dev, eli")}, Run: func(in viz.In) {
			fill(in.Words("keys"))
		}},
		viz.Demo{Name: "Get", Inputs: []viz.Input{viz.Text("keys", "ana, ben, cy, dev, eli"), viz.Text("find", "ben")}, Run: func(in viz.In) {
			var t *Table
			viz.Quiet(func() { t = fill(in.Words("keys")) })
			t.Get(in.Text("find"))
		}},
	)
}
