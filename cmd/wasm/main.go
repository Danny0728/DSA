//go:build js && wasm

// Command wasm exposes every topic's demos to the website.
// topics_gen.go, which imports the topics, is written by web/scripts/catalog.mjs.
package main

import (
	"encoding/json"
	"syscall/js"

	"github.com/Danny0728/GrokkingAlgorithms/viz"
)

func main() {
	viz.OutLen = func() int {
		if n := js.Global().Get("__dsaOut"); n.Type() == js.TypeNumber {
			return n.Int()
		}
		return 0
	}
	js.Global().Set("dsaTopics", js.FuncOf(func(js.Value, []js.Value) any {
		type demo struct {
			Name   string      `json:"name"`
			Inputs []viz.Input `json:"inputs"`
		}
		out := map[string][]demo{}
		for slug, ds := range viz.Topics() {
			for _, d := range ds {
				out[slug] = append(out[slug], demo{d.Name, d.Inputs})
			}
		}
		return encode(out)
	}))
	js.Global().Set("dsaRun", js.FuncOf(func(_ js.Value, a []js.Value) any {
		in := viz.In{}
		if err := json.Unmarshal([]byte(a[2].String()), &in); err != nil {
			return encode(viz.Trace{Error: err.Error()})
		}
		return encode(viz.Play(a[0].String(), a[1].Int(), in))
	}))
	select {}
}

func encode(v any) string {
	b, err := json.Marshal(v)
	if err != nil {
		return `{"error":"could not encode trace"}`
	}
	return string(b)
}
