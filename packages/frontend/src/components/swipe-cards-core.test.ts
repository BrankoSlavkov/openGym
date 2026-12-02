// When a card swipe locks and when letting go turns the card, for both SwipeCards.
import { describe, expect, it } from 'vite-plus/test'
import { cardAxis, cardCommits } from './swipe-cards-core.ts'

describe('cardAxis', () => {
  it('waits for 8 px, gives anything as vertical as it is sideways to the scroll', () => {
    expect(cardAxis(7, 0)).toBeNull()
    expect(cardAxis(8, 0)).toBe('x')
    expect(cardAxis(9, 9)).toBe('y')
    expect(cardAxis(2, 10)).toBe('y')
  })
  it('locks a clearly sideways move at once and a leaning diagonal by 24 px', () => {
    expect(cardAxis(12, 10)).toBe('x')
    expect(cardAxis(-12, 10)).toBe('x')
    expect(cardAxis(11, 10)).toBeNull()
    expect(cardAxis(24, 23)).toBe('x')
  })
})

describe('cardCommits', () => {
  it('turns past 70 px, or on a flick past 30 px the way the card moved', () => {
    expect(cardCommits(-70, 0)).toBe(true)
    expect(cardCommits(-69, 0)).toBe(false)
    expect(cardCommits(-30, 0, -0.4)).toBe(true)
    expect(cardCommits(-29, 0, -2)).toBe(false)
    expect(cardCommits(-40, 0, 0.5)).toBe(false) // flicked back the other way
    expect(cardCommits(80, 90)).toBe(false) // ended up more vertical than sideways
  })
})
