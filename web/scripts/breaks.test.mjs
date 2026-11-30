import assert from 'node:assert/strict'
import { test } from 'node:test'
import { program } from '../src/check/program.mjs'
import { candidates, funcAt, hashOf, kept, lineAfterRemoval, sameRun, spread, without } from './breaks.mjs'

const code = `// Package list is a list.
package list

import "fmt"

type Node struct {
	Next *Node
}

func (l *List) Add(v int) {
	node := &Node{}
	// Link it.
	node.Next = l.head
	if l.head == nil {
		return
	}
	l.head = node
}`.split('\n')

test('only lines of logic can go missing', () => {
  assert.deepEqual(candidates(code), [11, 13, 15, 17])
})

test('a removed line leaves the rest in order', () => {
  assert.equal(without(code, 13).length, code.length - 1)
  assert.equal(without(code, 13)[12], code[13])
})

test('a step on the removed line moves to the line above', () => {
  assert.equal(lineAfterRemoval(12, 13), 12)
  assert.equal(lineAfterRemoval(13, 13), 12)
  assert.equal(lineAfterRemoval(14, 13), 13)
})

test('the function around a line is found', () => {
  assert.equal(funcAt(code, 13), 'Add')
  assert.equal(funcAt(code, 4), '')
})

const run = (addr, v, note = 'n') => ({ frames: [{ note, line: 3, views: [{ nodes: [{ id: addr.replace('0x', 'p31'), addr, v }], edges: [{ from: addr.replace('0x', 'p31'), to: 'nil' }] }] }] })
test('two runs match when only the addresses differ', () => {
  assert.equal(sameRun(run('0x3a1c0', '1'), run('0x3b2c0', '1')), true)
  assert.equal(sameRun(run('0x3a1c0', '1'), run('0x3a1c0', '2')), false)
  assert.equal(sameRun(run('0x3a1c0', '1'), run('0x3a1c0', '1', 'other')), false)
  assert.equal(sameRun(run('0x3a1c0', '1'), { ...run('0x3a1c0', '1'), error: 'stopped' }), false)
})

test('only a run that was stopped counts as endless', () => {
  const run = (n, error) => ({ frames: Array.from({ length: n }, (_, i) => i), error, out: '' })
  assert.deepEqual(kept(run(70)), run(70))
  assert.deepEqual(kept(run(5, 'index out of range')), run(5, 'index out of range'))
  assert.deepEqual(kept(run(1500, 'Stopped after 1500 steps. Try a smaller input.')), run(60, 'This never ends.'))
  assert.equal(kept(run(121)), null)
})

test('the hash changes with any file', () => {
  const a = hashOf([{ name: 'a.go', text: 'x' }])
  assert.equal(a, hashOf([{ name: 'a.go', text: 'x' }]))
  assert.notEqual(a, hashOf([{ name: 'a.go', text: 'y' }]))
  assert.equal(hashOf([{ name: 'a.go', text: 'x\r\ny' }]), hashOf([{ name: 'a.go', text: 'x\ny' }]))
})

test('a limit keeps lines from every function', () => {
  const list = [...'aaaaab'].map((func, i) => ({ func, i }))
  assert.deepEqual(spread(list, 3).map((b) => b.func), ['a', 'a', 'b'])
  assert.equal(spread(list, 10).length, 6)
})

test('a reader’s files become one program with the same line numbers', () => {
  const files = program([{ name: 'list.go', text: code.join('\n') }], 'package list\n\nfunc Check() {}', 'example.com/m')
  const list = files.find((f) => f.name === 'list.go').text.split('\n')
  assert.equal(list.length, code.length)
  assert.equal(list[1], 'package main')
  assert.match(files.find((f) => f.name === 'check.go').text, /^package main\n/)
  assert.match(files.find((f) => f.name === 'zz_main.go').text, /"example.com\/m\/check"/)
})

test('an emptied file still belongs to the program', () => {
  assert.equal(program([{ name: 'list.go', text: '' }], 'package list', 'm').find((f) => f.name === 'list.go').text, '')
})
