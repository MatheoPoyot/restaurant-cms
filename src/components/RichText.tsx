import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { RichText as LexicalRichText } from '@payloadcms/richtext-lexical/react'

/** Renders Lexical JSON as React elements (no raw HTML injection). */
export function RichText({ data }: { data?: SerializedEditorState | null }) {
  if (!data) return null
  return <LexicalRichText data={data} className="prose prose-stone max-w-none prose-headings:font-heading" />
}
