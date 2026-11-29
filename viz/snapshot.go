package viz

import (
	"fmt"
	"reflect"
	"sort"
	"strconv"
	"strings"
)

// View is one drawn value.
type View struct {
	Name  string `json:"name"`
	Kind  string `json:"kind"` // array bars stack queue heap list tree graph buckets map grid value
	Cells []Cell `json:"cells,omitempty"`
	Nodes []Node `json:"nodes,omitempty"`
	Edges []Edge `json:"edges,omitempty"`
	Tags  []Tag  `json:"tags,omitempty"`
	Rows  int    `json:"rows,omitempty"`
	Cols  int    `json:"cols,omitempty"`
	Both  bool   `json:"both,omitempty"` // list with back links
	Dir   bool   `json:"dir,omitempty"`  // directed graph
}

// Cell is one slot of a slice, map, or grid.
type Cell struct {
	Key  string   `json:"key,omitempty"`
	V    string   `json:"v"`
	Mark []string `json:"mark,omitempty"`
}

// Node is one struct or vertex.
type Node struct {
	ID   string   `json:"id"`
	V    string   `json:"v"`
	Addr string   `json:"addr,omitempty"`
	Slot int      `json:"slot"` // bucket index, or -1
	Free bool     `json:"free,omitempty"`
	Mark []string `json:"mark,omitempty"`
}

// Edge joins two nodes. Role is the field name it came from.
type Edge struct {
	From string `json:"from"`
	To   string `json:"to"`
	Role string `json:"role,omitempty"`
}

// Tag is a label that points at a cell index or node ID; At is "" for nil.
type Tag struct {
	Label string `json:"label"`
	At    string `json:"at"`
}

type watch struct {
	name  string
	ptr   any
	style string
}

// deref follows the pointer given to Watch once, so later changes are seen.
func (w *watch) value() reflect.Value {
	v := reflect.ValueOf(w.ptr)
	if v.Kind() == reflect.Pointer && !v.IsNil() && nodeType(v.Type().Elem()) == nil {
		return v.Elem()
	}
	return v
}

func (w *watch) indexable() bool {
	v := w.value()
	if v.Kind() == reflect.Struct { // Stack{items []int}
		for i := 0; i < v.NumField(); i++ {
			if k := v.Field(i).Kind(); k == reflect.Slice || k == reflect.Array {
				return ptrNode(v.Field(i).Type().Elem()) == nil
			}
		}
	}
	return v.Kind() == reflect.Slice || v.Kind() == reflect.Array
}

// nodeType returns t when t is a struct that links to its own kind.
func nodeType(t reflect.Type) reflect.Type {
	if t.Kind() != reflect.Struct {
		return nil
	}
	for i := 0; i < t.NumField(); i++ {
		f := t.Field(i).Type
		switch f.Kind() {
		case reflect.Pointer:
			if f.Elem() == t {
				return t
			}
		case reflect.Slice, reflect.Map, reflect.Array:
			if f.Elem().Kind() == reflect.Pointer && f.Elem().Elem() == t {
				return t
			}
		}
	}
	return nil
}

func ptrNode(t reflect.Type) reflect.Type {
	if t.Kind() == reflect.Pointer {
		return nodeType(t.Elem())
	}
	return nil
}

func id(v reflect.Value) string { return fmt.Sprintf("p%x", v.Pointer()) }

// label is the text inside a node: its plain fields, joined.
func label(v reflect.Value) string {
	if v.Kind() != reflect.Struct {
		return scalar(v)
	}
	var parts []string
	for i := 0; i < v.NumField(); i++ {
		if s, ok := plain(v.Field(i)); ok {
			parts = append(parts, s)
		}
	}
	return strings.Join(parts, ": ")
}

func plain(v reflect.Value) (string, bool) {
	switch v.Kind() {
	case reflect.Pointer, reflect.Slice, reflect.Map, reflect.Struct, reflect.Func, reflect.Interface, reflect.Array, reflect.Chan:
		return "", false
	}
	return scalar(v), true
}

func scalar(v reflect.Value) string {
	switch v.Kind() {
	case reflect.Int, reflect.Int8, reflect.Int16, reflect.Int32, reflect.Int64:
		return strconv.FormatInt(v.Int(), 10)
	case reflect.Uint, reflect.Uint8, reflect.Uint16, reflect.Uint32, reflect.Uint64:
		return strconv.FormatUint(v.Uint(), 10)
	case reflect.Float32, reflect.Float64:
		return strconv.FormatFloat(v.Float(), 'g', 5, 64)
	case reflect.Bool:
		return strconv.FormatBool(v.Bool())
	case reflect.String:
		return v.String()
	case reflect.Pointer, reflect.Interface:
		if v.IsNil() {
			return "nil"
		}
		return scalar(v.Elem())
	case reflect.Struct:
		return label(v)
	}
	return fmt.Sprint(v)
}

type builder struct {
	view  View
	seen  map[string]bool
	ntype reflect.Type
}

func (w *watch) snapshot(s *step, marks []mark, owner bool) View {
	v := w.value()
	b := &builder{view: View{Name: w.name}, seen: map[string]bool{}}
	switch v.Kind() {
	case reflect.Slice, reflect.Array:
		b.slice(v, w.style)
	case reflect.Map:
		b.mapping(v)
	case reflect.Pointer:
		if nt := ptrNode(v.Type()); nt != nil {
			b.ntype = nt
			b.setKind()
			b.walk(v, -1, false)
		} else {
			b.view.Kind = "value"
			b.view.Cells = []Cell{{V: scalar(v)}}
		}
	case reflect.Struct:
		b.holder(v, w.style)
	default:
		b.view.Kind = "value"
		b.view.Cells = []Cell{{V: scalar(v)}}
	}
	b.annotate(w, s, marks, owner)
	if b.view.Kind == "list" {
		b.order()
	}
	return b.view
}

func (b *builder) slice(v reflect.Value, kind string) {
	elem := v.Type().Elem()
	if nt := ptrNode(elem); nt != nil { // []*node: hash table buckets
		b.ntype = nt
		b.view.Kind = "buckets"
		b.view.Rows = v.Len()
		for i := 0; i < v.Len(); i++ {
			b.walk(v.Index(i), i, false)
		}
		return
	}
	if elem.Kind() == reflect.Slice || elem.Kind() == reflect.Array {
		b.view.Kind = "grid"
		b.view.Rows = v.Len()
		for i := 0; i < v.Len(); i++ {
			row := v.Index(i)
			if row.Len() > b.view.Cols {
				b.view.Cols = row.Len()
			}
			for j := 0; j < row.Len(); j++ {
				b.view.Cells = append(b.view.Cells, Cell{Key: fmt.Sprintf("%d,%d", i, j), V: scalar(row.Index(j))})
			}
		}
		return
	}
	if kind == "" {
		kind = "array"
	}
	b.view.Kind = kind
	for i := 0; i < v.Len(); i++ {
		b.view.Cells = append(b.view.Cells, Cell{V: scalar(v.Index(i))})
	}
}

func (b *builder) mapping(v reflect.Value) {
	keys := v.MapKeys()
	sort.Slice(keys, func(i, j int) bool {
		a, c := keys[i], keys[j]
		if a.CanInt() {
			return a.Int() < c.Int()
		}
		return scalar(a) < scalar(c)
	})
	if v.Type().Elem().Kind() == reflect.Slice { // adjacency list
		b.view.Kind = "graph"
		have := map[string]bool{}
		for _, k := range keys {
			b.vertex(scalar(k))
			nbrs := v.MapIndex(k)
			for i := 0; i < nbrs.Len(); i++ {
				from, to := scalar(k), scalar(nbrs.Index(i))
				b.vertex(to)
				have[from+"\x00"+to] = true
				b.view.Edges = append(b.view.Edges, Edge{From: from, To: to})
			}
		}
		for _, e := range b.view.Edges {
			if !have[e.To+"\x00"+e.From] {
				b.view.Dir = true
			}
		}
		return
	}
	b.view.Kind = "map"
	for _, k := range keys {
		b.view.Cells = append(b.view.Cells, Cell{Key: scalar(k), V: scalar(v.MapIndex(k))})
	}
}

func (b *builder) vertex(name string) {
	if !b.seen[name] {
		b.seen[name] = true
		b.view.Nodes = append(b.view.Nodes, Node{ID: name, V: name, Slot: -1})
	}
}

// holder draws a struct that owns nodes, such as LinkedList{head, tail, size}.
func (b *builder) holder(v reflect.Value, style string) {
	t := v.Type()
	for i := 0; i < t.NumField(); i++ {
		f := v.Field(i)
		name := t.Field(i).Name
		if nt := ptrNode(f.Type()); nt != nil {
			b.ntype = nt
			b.setKind()
			b.walk(f, -1, false)
			b.view.Tags = append(b.view.Tags, Tag{name, ref(f)})
			continue
		}
		switch f.Kind() {
		case reflect.Slice, reflect.Array:
			if b.view.Kind == "" {
				b.slice(f, style)
			}
		}
	}
	if b.view.Kind == "" {
		b.view.Kind = "value"
		b.view.Cells = []Cell{{V: label(v)}}
	}
}

func ref(v reflect.Value) string {
	if v.IsNil() {
		return ""
	}
	return id(v)
}

func (b *builder) setKind() {
	b.view.Kind = "tree"
	self := 0
	for i := 0; i < b.ntype.NumField(); i++ {
		f := b.ntype.Field(i)
		if f.Type.Kind() != reflect.Pointer {
			if f.Type.Kind() == reflect.Slice || f.Type.Kind() == reflect.Map || f.Type.Kind() == reflect.Array {
				return
			}
			continue
		}
		self++
		switch strings.ToLower(f.Name) {
		case "next":
			b.view.Kind = "list"
		case "prev", "previous":
			b.view.Both = true
		}
	}
	if self == 1 {
		b.view.Kind = "list"
	}
}

func (b *builder) walk(v reflect.Value, slot int, free bool) {
	if v.IsNil() || b.seen[id(v)] {
		return
	}
	me := id(v)
	b.seen[me] = true
	n := v.Elem()
	at := len(b.view.Nodes)
	b.view.Nodes = append(b.view.Nodes, Node{
		ID: me, V: label(n), Addr: fmt.Sprintf("0x%x", v.Pointer()&0xffffff), Slot: slot, Free: free,
	})
	for i := 0; i < n.NumField(); i++ {
		f, name := n.Field(i), n.Type().Field(i).Name
		switch {
		case ptrNode(f.Type()) == b.ntype:
			if !f.IsNil() {
				b.view.Edges = append(b.view.Edges, Edge{me, id(f), strings.ToLower(name)})
				b.walk(f, slot, free)
			}
		case f.Kind() == reflect.Slice || f.Kind() == reflect.Array:
			for j := 0; j < f.Len() && ptrNode(f.Type().Elem()) == b.ntype; j++ {
				if !f.Index(j).IsNil() {
					b.view.Edges = append(b.view.Edges, Edge{me, id(f.Index(j)), ""})
					b.walk(f.Index(j), slot, free)
				}
			}
		case f.Kind() == reflect.Map && ptrNode(f.Type().Elem()) == b.ntype:
			keys := f.MapKeys()
			sort.Slice(keys, func(x, y int) bool { return scalar(keys[x]) < scalar(keys[y]) })
			for _, k := range keys {
				b.view.Edges = append(b.view.Edges, Edge{me, id(f.MapIndex(k)), mapKey(k)})
				b.walk(f.MapIndex(k), slot, free)
			}
		}
	}
	if b.view.Nodes[at].V == "" {
		b.view.Nodes[at].V = "•"
	}
}

func mapKey(k reflect.Value) string {
	if k.Kind() == reflect.Int32 { // rune
		return string(rune(k.Int()))
	}
	return scalar(k)
}

// order puts list nodes in chain order, with detached chains last.
func (b *builder) order() {
	sort.SliceStable(b.view.Nodes, func(i, j int) bool { return !b.view.Nodes[i].Free && b.view.Nodes[j].Free })
}

func (b *builder) annotate(w *watch, s *step, marks []mark, owner bool) {
	for _, t := range s.tags {
		if t.view != "" && t.view != w.name {
			continue
		}
		rv := reflect.ValueOf(t.at)
		if b.ntype != nil && rv.IsValid() && ptrNode(rv.Type()) == b.ntype {
			if !rv.IsNil() {
				b.walk(rv, -1, true) // nodes only reachable from a local variable
			}
			b.tag(t.label, ref(rv))
			continue
		}
		if k, ok := b.position(t.at, owner || t.view == w.name); ok {
			b.tag(t.label, k)
		}
	}
	for _, m := range marks {
		if m.view != "" && m.view != w.name {
			continue
		}
		if rv := reflect.ValueOf(m.at); b.ntype != nil && rv.IsValid() && ptrNode(rv.Type()) == b.ntype {
			if rv.IsNil() {
				continue
			}
			b.walk(rv, -1, true)
			b.markNode(id(rv), m.kind)
			continue
		}
		k, ok := b.position(m.at, owner || m.view == w.name)
		if !ok {
			continue
		}
		if len(b.view.Cells) > 0 {
			b.markCell(k, m.kind)
		} else {
			b.markNode(k, m.kind)
		}
	}
	if s.window != nil && (s.window.view == w.name || (s.window.view == "" && owner)) {
		for i := range b.view.Cells {
			if i < s.window.lo || i > s.window.hi {
				b.view.Cells[i].Mark = append(b.view.Cells[i].Mark, "dim")
			}
		}
	}
}

func (b *builder) tag(lbl, at string) {
	b.view.Tags = append(b.view.Tags, Tag{lbl, at})
}

// position turns an index, vertex, or [2]int into a key within this view.
func (b *builder) position(at any, mine bool) (string, bool) {
	switch b.view.Kind {
	case "graph":
		k := scalar(reflect.ValueOf(at))
		return k, b.seen[k]
	case "grid":
		if p, ok := at.([2]int); ok {
			return fmt.Sprintf("%d,%d", p[0], p[1]), true
		}
		return "", false
	case "map":
		k := scalar(reflect.ValueOf(at))
		for _, c := range b.view.Cells {
			if c.Key == k {
				return k, mine
			}
		}
		return "", false
	case "array", "bars", "stack", "queue", "heap":
		if i, ok := at.(int); ok && mine {
			return strconv.Itoa(i), true
		}
	case "buckets":
		if i, ok := at.(int); ok {
			return "slot" + strconv.Itoa(i), true
		}
	}
	return "", false
}

func (b *builder) markCell(k, kind string) {
	for i := range b.view.Cells {
		c := &b.view.Cells[i]
		if c.Key == k || (c.Key == "" && strconv.Itoa(i) == k) {
			c.Mark = append(c.Mark, kind)
		}
	}
}

func (b *builder) markNode(k, kind string) {
	if strings.HasPrefix(k, "slot") && b.view.Kind == "buckets" {
		b.tag("\x00"+kind, k)
		return
	}
	for i := range b.view.Nodes {
		if b.view.Nodes[i].ID == k {
			b.view.Nodes[i].Mark = append(b.view.Nodes[i].Mark, kind)
		}
	}
}
