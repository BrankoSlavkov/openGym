// A React component for ReactIsland.solid.test.tsx (a React file, compiled by the React plugin).
import { useState } from 'react'

export function Counter(props: { label: string }) {
  const [n, setN] = useState(0)
  return (
    <button type="button" onClick={() => setN((x) => x + 1)}>
      {props.label} {n}
    </button>
  )
}
