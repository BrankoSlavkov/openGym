/** @jsxImportSource @solidjs/web */
import { createEffect, createMemo, For, Show, type Setter } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { MediaRef } from '../../lib/domain-types.ts'
import { fmtDate } from '../../lib/format.ts'
import { panBy } from '../../lib/photo-compare.ts'
import { sx } from '../../solid/sx.ts'
import { componentStyles, styles } from '../PhotoCompare.styles.ts'
import { createProgressMediaUrl } from '../progress-media-url.solid.ts'

export interface ComparePhoto {
  key: string
  d: string
  m: MediaRef
}

export type Pos = { x?: number; y?: number }
export type Size = { w: number; h: number }
export type Urls = Record<string, string | null>
export const GAP = 6

const posCss = (p: Pos | undefined) => `${((p?.x ?? 0.5) * 100).toFixed(1)}% ${((p?.y ?? 0.5) * 100).toFixed(1)}%`

function compareUrl(photo: () => ComparePhoto, urls: () => Urls) {
  const url = createProgressMediaUrl(() => photo().m)
  const request = createMemo(() => ({ key: photo().key, url: url() }))
  createEffect(request, ({ key, url }) => {
    const map = urls()
    map[key] = url
    return () => {
      delete map[key]
    }
  })
  return url
}

interface CellProps {
  p: ComparePhoto
  size: Size
  pos: Pos | undefined
  onPos: (pos: Pos) => void
  urls: Urls
}

function Cell(props: CellProps) {
  const url = compareUrl(
    () => props.p,
    () => props.urls,
  )
  let drag: { x: number; y: number; pos: Pos | undefined } | undefined
  const down: JSX.EventHandler<HTMLDivElement, PointerEvent> = (e) => {
    drag = { x: e.clientX, y: e.clientY, pos: props.pos }
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  const move: JSX.EventHandler<HTMLDivElement, PointerEvent> = (e) => {
    if (!drag) return
    const { width, height } = props.p.m
    const { w, h } = props.size
    props.onPos(panBy(drag.pos, e.clientX - drag.x, e.clientY - drag.y, width || 1, height || 1, w, h))
  }
  const up = () => {
    drag = undefined
  }
  return (
    <div
      {...sx('pcmp-cell', componentStyles.pcmpCell)}
      style={{ width: props.size.w + 'px', height: props.size.h + 'px' }}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <Show when={url()}>
        {(src) => <img src={src()} alt="" draggable={false} style={{ 'object-position': posCss(props.pos) }} />}
      </Show>
      <span class="pp-pill">{fmtDate(props.p.d, true)}</span>
    </div>
  )
}

interface SliderProps {
  a: ComparePhoto
  b: ComparePhoto
  size: Size
  pos: Record<string, Pos>
  pct: number
  setPct: Setter<number>
  urls: Urls
}

function Slider(props: SliderProps) {
  const before = compareUrl(
    () => props.a,
    () => props.urls,
  )
  const after = compareUrl(
    () => props.b,
    () => props.urls,
  )
  let el: HTMLDivElement | undefined
  let dragging = false
  const at = (x: number) => {
    const r = el?.getBoundingClientRect()
    if (r && r.width) props.setPct(Math.max(0, Math.min(100, ((x - r.left) / r.width) * 100)))
  }
  const down: JSX.EventHandler<HTMLDivElement, PointerEvent> = (e) => {
    dragging = true
    e.currentTarget.setPointerCapture?.(e.pointerId)
    at(e.clientX)
  }
  const move: JSX.EventHandler<HTMLDivElement, PointerEvent> = (e) => {
    if (dragging) at(e.clientX)
  }
  const up = () => {
    dragging = false
  }
  const onKey = (e: KeyboardEvent) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault()
      props.setPct((v) => Math.max(0, v - 5))
    }
    if (e.key === 'ArrowRight') {
      e.preventDefault()
      props.setPct((v) => Math.min(100, v + 5))
    }
  }
  return (
    <div
      class="pp-compare pcmp-slider"
      ref={(node) => (el = node)}
      style={{ width: props.size.w + 'px', height: props.size.h + 'px' }}
      role="slider"
      tabindex={0}
      aria-label="Before and after"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(props.pct)}
      onKeyDown={onKey}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
    >
      <Show when={after()}>
        {(src) => (
          <img
            class="pp-img"
            src={src()}
            alt=""
            draggable={false}
            style={{ 'object-position': posCss(props.pos[props.b.key]) }}
          />
        )}
      </Show>
      <Show when={before()}>
        {(src) => (
          <img
            class="pp-img"
            src={src()}
            alt=""
            draggable={false}
            style={{
              'object-position': posCss(props.pos[props.a.key]),
              'clip-path': `inset(0 ${100 - props.pct}% 0 0)`,
            }}
          />
        )}
      </Show>
      <div {...sx('pp-handle', styles.ppHandle)} style={{ left: props.pct + '%' }}>
        <div {...sx('pp-grip', styles.ppGrip)} />
      </div>
      <span class="pp-pill pp-label-before">{fmtDate(props.a.d, true)}</span>
      <span class="pp-pill pp-label-after">{fmtDate(props.b.d, true)}</span>
    </div>
  )
}

interface CompareStageProps {
  photos: ComparePhoto[]
  rows: number[]
  slider: boolean
  size: Size
  pos: Record<string, Pos>
  setPos: Setter<Record<string, Pos>>
  pct: number
  setPct: Setter<number>
  urls: Urls
}

export default function CompareStage(props: CompareStageProps) {
  const groups = createMemo(() => {
    let start = 0
    return props.rows.map((count) => props.photos.slice(start, (start += count)))
  })
  return (
    <Show
      when={props.slider && props.photos[0] && props.photos[1]}
      fallback={
        <div {...sx('pcmp-rows', styles.pcmpRows)}>
          <For each={groups()} keyed={false}>
            {(row) => (
              <div {...sx('pcmp-row', styles.pcmpRow)} style={{ gap: GAP + 'px' }}>
                <For each={row()} keyed={(p) => p.key}>
                  {(p) => (
                    <Cell
                      p={p()}
                      size={props.size}
                      pos={props.pos[p().key]}
                      urls={props.urls}
                      onPos={(v) => props.setPos((cur) => ({ ...cur, [p().key]: v }))}
                    />
                  )}
                </For>
              </div>
            )}
          </For>
        </div>
      }
    >
      {(last) => (
        <Slider
          a={props.photos[0]!}
          b={last()}
          size={props.size}
          pos={props.pos}
          pct={props.pct}
          setPct={props.setPct}
          urls={props.urls}
        />
      )}
    </Show>
  )
}
