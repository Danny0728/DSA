// Package check says whether code gives the right answers. Each topic's check.go is written with it.
// The website compiles it with the reader's code, so it imports as little as it can.
package check

import (
	"fmt"
	"io"
	"os"
	"reflect"
	"strings"
	"time"
)

// T collects the results of one check.
type T struct {
	out    io.Writer
	cases  int
	failed bool
}

// Case compares what got returns with want. After the first failure, the rest are skipped.
func (t *T) Case(name string, want any, got func() any) { t.run(name, 0, want, got) }

// Fast is a Case that must also finish within a limit. A wrong answer counts before a late one.
func (t *T) Fast(name string, limit time.Duration, want any, got func() any) {
	t.run(name, limit, want, got)
}

func (t *T) run(name string, limit time.Duration, want any, got func() any) {
	if t.failed {
		return
	}
	t.cases++
	fmt.Fprintf(t.out, "\n{\"start\":%s}\n", quote(name)) // on a new line, whatever the code printed
	var value any
	started := time.Now()
	problem := try(func() { value = got() })
	took := time.Since(started)
	if problem != "" {
		t.fail(name, "", "", problem)
	} else if !same(value, want) {
		t.fail(name, show(value), show(want), "")
	} else if limit > 0 && took > limit {
		t.failed = true
		fmt.Fprintf(t.out, "\n{\"fail\":{\"name\":%s,\"took\":\"%.1f s\",\"limit\":\"%.1f s\"}}\n", quote(name), took.Seconds(), limit.Seconds())
	}
}

func (t *T) fail(name, got, want, problem string) {
	t.failed = true
	if problem != "" {
		fmt.Fprintf(t.out, "\n{\"fail\":{\"name\":%s,\"panic\":%s}}\n", quote(name), quote(problem))
		return
	}
	fmt.Fprintf(t.out, "\n{\"fail\":{\"name\":%s,\"got\":%s,\"want\":%s}}\n", quote(name), quote(got), quote(want))
}

// Report runs a check and writes one JSON object per line. The last line is the result.
func Report(w io.Writer, check func(*T)) {
	t := &T{out: w}
	if problem := try(func() { check(t) }); problem != "" && !t.failed {
		t.fail("the check", "", "", problem)
	}
	if t.cases == 0 && !t.failed {
		t.fail("the check", "", "", "it has no cases")
	}
	if !t.failed {
		fmt.Fprintf(w, "\n{\"pass\":%d}\n", t.cases)
	}
}

func try(f func()) (problem string) {
	defer func() {
		if r := recover(); r != nil {
			problem = fmt.Sprint(r)
		}
	}()
	f()
	return ""
}

func same(a, b any) bool {
	x, y := reflect.ValueOf(a), reflect.ValueOf(b)
	if x.IsValid() && y.IsValid() && x.Type() == y.Type() && x.Kind() == reflect.Slice && x.Len() == 0 && y.Len() == 0 {
		return true // nil and empty look the same to the reader
	}
	return reflect.DeepEqual(a, b)
}

func show(v any) string {
	switch v.(type) {
	case string, []string:
		return fmt.Sprintf("%q", v)
	}
	return fmt.Sprint(v)
}

func quote(s string) string {
	var b strings.Builder
	b.WriteByte('"')
	for _, r := range s {
		switch {
		case r == '"' || r == '\\':
			b.WriteByte('\\')
			b.WriteRune(r)
		case r < 0x20:
			fmt.Fprintf(&b, "\\u%04x", r)
		default:
			b.WriteRune(r)
		}
	}
	b.WriteByte('"')
	return b.String()
}

// Printed returns what f prints with fmt.
func Printed(f func()) string {
	file, err := os.CreateTemp("", "printed")
	if err != nil {
		panic(err)
	}
	before := os.Stdout
	os.Stdout = file
	defer func() {
		os.Stdout = before
		file.Close()
		os.Remove(file.Name())
	}()
	f()
	text, err := os.ReadFile(file.Name())
	if err != nil {
		panic(err)
	}
	return string(text)
}
