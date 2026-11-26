/** @jsxImportSource @solidjs/web */
// The way back up from far down a long page: Exercises, History, any list that runs on. It comes
// in once the page is SHOW_AT screens down and leaves under HIDE_AT (lib/scroll-top.ts); a tap
// sends it out at once rather than riding the glide up with you. App.solid.tsx leaves it out
// wherever the tab bar is gone (a workout, the Coach chat), and `off` covers the workout screen
// besides. While it shows, body.totop-on gives the page enough room at the bottom that the last
// row's buttons scroll clear of it (index.css).
import { createEffect, createSignal, Show } from 'solid-js'
import { HIDE_AT, SHOW_AT, scrollToTop } from '../lib/scroll-top.ts'
import Icon from './shell-icon.solid.tsx'

export default function ScrollTopButton(props: { off?: boolean; path?: string }) {
  const [on, setOn] = createSignal(false, { ownedWrite: true })
  // The bottom room (body.totop-on) stays until the page is back near the top: taking it away
  // the moment the button is tapped shortened the page under a glide that started at its very
  // end, and WebKit dropped the glide (beta 11-08).
  const [room, setRoom] = createSignal(false, { ownedWrite: true })
  // tapped: stays out until the page is back near the top, whatever the scroll on the way says
  let leaving = false
  createEffect(
    () => (props.off ? 'off' : 'on:' + (props.path ?? '')),
    (key) => {
      leaving = false
      if (key === 'off') {
        setOn(false)
        setRoom(false)
        return
      }
      const check = () => {
        // A sheet pins the body (Modals.solid.tsx): scrollY reads 0 then, not where the page is.
        if (document.body.style.position === 'fixed') return
        const y = window.scrollY,
          vh = window.innerHeight || 1
        if (y < vh * HIDE_AT) leaving = false
        setOn((was) => !leaving && (was ? y >= vh * HIDE_AT : y > vh * SHOW_AT))
        setRoom((was) => (was ? y >= vh * HIDE_AT : y > vh * SHOW_AT))
      }
      check()
      window.addEventListener('scroll', check, { passive: true })
      window.addEventListener('resize', check)
      return () => {
        window.removeEventListener('scroll', check)
        window.removeEventListener('resize', check)
      }
    },
  )
  createEffect(room, (r) => {
    document.body.classList.toggle('totop-on', r)
    return () => document.body.classList.remove('totop-on')
  })
  const go = () => {
    leaving = true
    setOn(false)
    scrollToTop()
  }
  return (
    <Show when={!props.off}>
      <button
        type="button"
        id="totop"
        class={on() ? 'on' : ''}
        onClick={go}
        aria-label="Back to top"
        aria-hidden={on() ? undefined : 'true'}
        tabindex={on() ? 0 : -1}
      >
        <Icon name="arrowUp" />
      </button>
    </Show>
  )
}
