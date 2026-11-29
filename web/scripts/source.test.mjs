import test from 'node:test'
import assert from 'node:assert/strict'
import { display, packageDoc } from './source.mjs'

test('hides recorder calls and maps them to the line above', () => {
  const { lines, map } = display('package a\n\nimport "x.com/m/viz"\n\nfunc F() {\n\tx := 1\n\tviz.Step("a (b",\n\t\tviz.At("x", x))\n\treturn\n}\n')
  assert.deepEqual(lines, ['package a', '', 'func F() {', '\tx := 1', '\treturn', '}'])
  assert.equal(map[7], 4)
  assert.equal(map[9], 5)
})

test('keeps other imports', () => {
  const { lines } = display('package a\n\nimport (\n\t"fmt"\n\n\t"x.com/m/viz"\n)\n\nfunc F() {\n\tdefer viz.Call("F")()\n\tfmt.Println()\n}\n')
  assert.deepEqual(lines, ['package a', '', 'import (', '\t"fmt"', ')', '', 'func F() {', '\tfmt.Println()', '}'])
})

test('reads the package comment', () => {
  assert.equal(packageDoc('// Package stack is a pile.\npackage stack\n'), 'A pile.')
})

test('a step after a closed block belongs to the next line', () => {
  const { lines, map } = display('func F() int {\n\tif x {\n\t\treturn 1\n\t}\n\tviz.Step("next")\n\treturn 2\n}\n')
  assert.equal(lines[map[5] - 1], '\treturn 2')
})

test('a step at the end of a nested function stays inside it', () => {
  const { lines, map } = display('func F() {\n\tg = func() {\n\t\tif x {\n\t\t\ty()\n\t\t}\n\t\tviz.Step("end")\n\t}\n\tg()\n}\n')
  assert.equal(lines[map[6] - 1], '\t\t}')
})
