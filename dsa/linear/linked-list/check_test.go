package linkedlist

import (
	"testing"

	"github.com/Danny0728/GrokkingAlgorithms/check/checktest"
)

func TestCheck(t *testing.T) { checktest.Run(t, Check) }

func TestCycleStops(t *testing.T) {
	l := listOf(1, 2)
	l.head.Next.Next = l.head
	if n := len(l.values()); n != 100 {
		t.Fatal(n)
	}
}
