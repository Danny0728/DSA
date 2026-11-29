// Package hashtable finds a value by turning its key into a bucket number.
package hashtable

import "github.com/Danny0728/GrokkingAlgorithms/viz"

type entry struct {
	key   string
	value int
	next  *entry
}

// Table keeps a chain of entries in each bucket.
type Table struct {
	buckets []*entry
}

// New makes a table with n buckets.
func New(n int) *Table {
	return &Table{buckets: make([]*entry, n)}
}

// index turns a key into a bucket number.
func (t *Table) index(key string) int {
	sum := 0
	for _, r := range key {
		sum = sum*31 + int(r)
	}
	i := sum % len(t.buckets)
	if i < 0 {
		i = -i
	}
	viz.Step(viz.F("Hash %q and take the remainder by %d. It belongs in bucket %d.", key, len(t.buckets), i), viz.Active(i), viz.Var("bucket", i))
	return i
}

// Put stores a value, replacing any earlier one for the same key.
func (t *Table) Put(key string, value int) {
	i := t.index(key)
	for e := t.buckets[i]; e != nil; e = e.next {
		viz.Step(viz.F("Bucket %d already holds %q. Same key?", i, e.key), viz.Active(i), viz.Compare(e))
		if e.key == key {
			e.value = value
			viz.Step("Same key, so replace its value.", viz.Done(e))
			return
		}
	}
	t.buckets[i] = &entry{key, value, t.buckets[i]}
	viz.Step(viz.F("Add %q to the front of the chain.", key), viz.Active(i), viz.Done(t.buckets[i]))
}

// Get looks in one bucket only.
func (t *Table) Get(key string) (int, bool) {
	i := t.index(key)
	for e := t.buckets[i]; e != nil; e = e.next {
		viz.Step(viz.F("Is %q the key we want?", e.key), viz.Active(i), viz.Compare(e))
		if e.key == key {
			viz.Step(viz.F("Found it. The value is %d.", e.value), viz.Done(e))
			return e.value, true
		}
	}
	viz.Step(viz.F("The chain ended, so %q is not stored.", key), viz.Active(i))
	return 0, false
}
