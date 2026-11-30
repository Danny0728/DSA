package check

import (
	"fmt"
	"os"
	"strings"
	"testing"
	"time"
)

func report(check func(*T)) []string {
	var b strings.Builder
	Report(&b, check)
	return strings.Split(strings.TrimSpace(b.String()), "\n")
}

func last(lines []string) string { return lines[len(lines)-1] }

func TestReportPass(t *testing.T) {
	lines := report(func(t *T) {
		t.Case("one", 1, func() any { return 1 })
		t.Case("two", []int{1, 2}, func() any { return []int{1, 2} })
	})
	if last(lines) != `{"pass":2}` {
		t.Fatal(lines)
	}
	if lines[0] != `{"start":"one"}` {
		t.Fatal(lines)
	}
}

func TestReportFirstFailure(t *testing.T) {
	ran := false
	lines := report(func(t *T) {
		t.Case("add", 4, func() any { return 3 })
		t.Case("later", 1, func() any { ran = true; return 1 })
	})
	if last(lines) != `{"fail":{"name":"add","got":"3","want":"4"}}` || ran {
		t.Fatal(lines, ran)
	}
}

func TestReportPanic(t *testing.T) {
	lines := report(func(t *T) {
		t.Case("index", 1, func() any {
			a, i := []int{1}, 3
			return a[i]
		})
	})
	if !strings.Contains(last(lines), `"panic":"runtime error: index out of range [3] with length 1"`) {
		t.Fatal(lines)
	}
}

// A check that breaks between cases must not look like a pass.
func TestReportPanicOutsideCase(t *testing.T) {
	lines := report(func(t *T) {
		t.Case("one", 1, func() any { return 1 })
		panic("oh no")
	})
	if !strings.Contains(last(lines), `"panic":"oh no"`) {
		t.Fatal(lines)
	}
}

func TestReportNothing(t *testing.T) {
	if got := last(report(func(t *T) {})); strings.Contains(got, "pass") {
		t.Fatal(got)
	}
}

func TestQuoting(t *testing.T) {
	lines := report(func(t *T) {
		t.Case("say \"hi\"\n", "a\tb", func() any { return "é\x00" })
	})
	want := `{"fail":{"name":"say \"hi\"\u000a","got":"\"é\\x00\"","want":"\"a\\tb\""}}`
	if last(lines) != want {
		t.Fatal(last(lines))
	}
}

func TestEmptySlices(t *testing.T) {
	lines := report(func(t *T) {
		t.Case("empty", []int{}, func() any { return []int(nil) })
	})
	if last(lines) != `{"pass":1}` {
		t.Fatal(lines)
	}
}

func TestPrinted(t *testing.T) {
	before := os.Stdout
	if got := Printed(func() { fmt.Print("a b"); fmt.Println(" c") }); got != "a b c\n" {
		t.Fatalf("%q", got)
	}
	func() {
		defer func() { recover() }()
		Printed(func() { panic("stop") })
	}()
	if os.Stdout != before {
		t.Fatal("stdout was not put back")
	}
}

func TestPrintingOnTheSameStream(t *testing.T) {
	var b strings.Builder
	Report(&b, func(t *T) {
		t.Case("one", 1, func() any { b.WriteString("debug "); return 1 })
	})
	if last(strings.Split(strings.TrimSpace(b.String()), "\n")) != `{"pass":1}` {
		t.Fatal(b.String())
	}
}

func TestFastPass(t *testing.T) {
	lines := report(func(t *T) {
		t.Fast("quick", time.Minute, 1, func() any { return 1 })
	})
	if last(lines) != `{"pass":1}` || lines[0] != `{"start":"quick"}` {
		t.Fatal(lines)
	}
}

func TestFastLate(t *testing.T) {
	ran := false
	lines := report(func(t *T) {
		t.Fast("big", time.Millisecond, 1, func() any { time.Sleep(30 * time.Millisecond); return 1 })
		t.Case("later", 1, func() any { ran = true; return 1 })
	})
	if !strings.HasPrefix(last(lines), `{"fail":{"name":"big","took":"0.0 s","limit":"0.0 s"}}`) || ran {
		t.Fatal(lines, ran)
	}
}

func TestFastWrongAndLate(t *testing.T) {
	lines := report(func(t *T) {
		t.Fast("big", time.Millisecond, 2, func() any { time.Sleep(30 * time.Millisecond); return 1 })
	})
	if last(lines) != `{"fail":{"name":"big","got":"1","want":"2"}}` {
		t.Fatal(lines)
	}
}

func TestFastPanic(t *testing.T) {
	lines := report(func(t *T) {
		t.Fast("big", time.Millisecond, 2, func() any { panic("oh no") })
	})
	if last(lines) != `{"fail":{"name":"big","panic":"oh no"}}` {
		t.Fatal(lines)
	}
}
