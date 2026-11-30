import type { Result } from './runner'
import type { Checker } from './useChecker'

interface Says { files: number; passed: (cases: number) => string; slow: (name: string) => string }

/** How a check is going, its result, and the question before the download. */
export function CheckStatus({ checker, ...says }: { checker: Checker } & Says) {
  const { phase, done, result } = checker
  return (
    <>
      <div role="status">
        {phase === 'download' && <p className="note">{done ? `Downloading the Go compiler. ${Math.round(done * 100)}%` : 'Starting Go'}</p>}
        {phase === 'check' && <p className="note">Checking your code</p>}
        {result && <Verdict result={result} {...says} />}
      </div>
      {phase === 'download' && <progress value={done || undefined} max={1} aria-label="Download" />}
      {phase === 'ask' && (
        <>
          <p className="note">This downloads the Go compiler once, about 18 MB. Your code stays in this browser.</p>
          <div className="choices">
            <button autoFocus onClick={checker.agree}>Download and check</button>
            <button className="quiet" onClick={checker.decline}>Not now</button>
          </div>
        </>
      )}
    </>
  )
}

function Verdict({ result, files, passed, slow }: { result: Result } & Says) {
  if (result.kind === 'pass') return <p className="note">{passed(result.cases)}</p>
  if (result.kind === 'slow') return <p className="note">{slow(result.name)}</p>
  if (result.kind === 'late') return <p className="note">Right answer, but too slow on {result.name}. It took {result.took}, and the limit is {result.limit}.</p>
  if (result.kind === 'broken') return <p className="note">{result.text}</p>
  if (result.kind === 'compile') {
    return (
      <>
        <p className="note">It doesn’t compile yet.</p>
        <ul className="errors">
          {result.errors.slice(0, 5).map((e, i) => <li key={i}>{e.file && <b>{files > 1 ? `${e.file} line ${e.line}: ` : `Line ${e.line}: `}</b>}<code>{e.text}</code></li>)}
        </ul>
      </>
    )
  }
  return (
    <>
      <p className="note">{result.name}</p>
      {result.panic ? <p>It stopped: <code>{result.panic}</code></p> : <dl className="got"><div><dt>Got</dt><dd>{result.got}</dd></div><div><dt>Wanted</dt><dd>{result.want}</dd></div></dl>}
    </>
  )
}
