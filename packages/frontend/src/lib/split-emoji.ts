// Splitting an emoji off the edge of a sentence, for Glyph (React and Solid alike).

// Emoji at the start or end of a sentence: "Your 2026 in openGym is ready 🎉" → text and 🎉.
const EDGE = /^([\p{Extended_Pictographic}\u{FE0F}\u{200D}]+)\s*|\s*([\p{Extended_Pictographic}\u{FE0F}\u{200D}]+)$/gu
export function splitEmoji(text: unknown) {
  let emoji = ''
  const rest = String((text ?? '') as string).replace(EDGE, (m, a, b) => {
    emoji += a || b || ''
    return ''
  })
  return { text: rest, emoji }
}
