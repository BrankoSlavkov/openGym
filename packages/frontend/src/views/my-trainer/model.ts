import { type CodePreview } from '../../components/trainer-types.ts'
import { summarize } from '../../lib/sharing-core.ts'

export type ScopeMap = Record<string, string>

// The consent screen: who, which gym, who is responsible, what each side may, and the text.
export interface CodeSheetProps {
  code: string
  preview: CodePreview
  lang: string
  close: () => void
  done: () => void
}

// "Sees: …" and "May suggest: …" under a name, so the page answers the question without a tap.
export function shareLine(scopes: ScopeMap) {
  const parts: string[] = []
  const sees = summarize(scopes, 'view', true)
  if (sees) parts.push(`Sees: ${sees}`)
  const sug = summarize(scopes, 'suggest'),
    app = summarize(scopes, 'apply')
  if (sug) parts.push(`May suggest: ${sug}`)
  if (app) parts.push(`May change: ${app}`)
  return parts.length ? parts.join('. ') : 'Sees nothing right now'
}
