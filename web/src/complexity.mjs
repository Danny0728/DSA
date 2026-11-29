// Says what the letters in a Big O mean. A topic.json can replace any of these under "letters".
const COMMON = {
  n: 'number of items',
  V: 'vertices (points)',
  E: 'edges (connections)',
  height: 'levels in the tree',
  'log n': 'times you can halve n',
  amortised: 'averaged over many calls',
}

/** The words a topic's complexity uses, in the order they appear. */
function words(complexity) {
  const found = new Set()
  for (const [, cost] of complexity) {
    for (const [, inside] of cost.matchAll(/O(([^)]*))/g)) {
      for (const w of inside.replaceAll('ⁿ', 'n').match(/[A-Za-z]+/g) ?? []) if (w !== 'log') found.add(w)
      if (/log n/.test(inside)) found.add('log n')
    }
    if (/amortised/.test(cost)) found.add('amortised')
  }
  return [...found]
}

/** Pairs of word and meaning. A meaning is undefined when nobody explained the word. */
export function explain(complexity, letters = {}) {
  return words(complexity).map((w) => [w, letters[w] ?? (Object.hasOwn(COMMON, w) ? COMMON[w] : undefined)])
}
