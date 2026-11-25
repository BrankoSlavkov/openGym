import * as stylex from '@stylexjs/stylex'
import { styles } from '../Workout.styles.ts'
import { setSpanAt } from '../../lib/history.ts'
import { withCardioBy } from '../../lib/distance.ts'
import Icon from '../../components/Icon.tsx'
import { Button } from '../../components/ui.tsx'
import SetItem from './SetItem.tsx'
import type { BlockCtx } from './block-ctx.ts'

// The sets of one exercise block (ExerciseBlock.tsx): the column heads, every set, and Add set.
export default function SetsCard({ ctx }: { ctx: BlockCtx }) {
  const {
    update,
    entry,
    byDist,
    col1,
    col2,
    col3,
    timed,
    perSide,
    wc,
    cardio,
    editing,
    optsId,
    several,
    inEx,
    onAddWarmup,
    onRemoveSet,
    onAddSet,
  } = ctx
  const switchCardioBy = () =>
    update((st) => {
      st.cardioBy = withCardioBy(st.cardioBy, entry.id, byDist ? 'speed' : 'distance')
    })
  return (
    <div className="card" style={{ marginTop: 12, marginBottom: 0 }}>
      {/* the header carries the same eff3/timed sizing as the rows, or the labels drift off their
          columns; over L/R rows it also has to skip the side badge that sits in front of the weight cell */}
      <div
        className={
          'sethead' +
          (col3 ? ' eff3' : '') +
          (timed ? ' timed' : '') +
          (perSide ? ' per-side' : '') +
          (wc.steppers ? '' : ' plain')
        }
      >
        <span className="n-sp" />
        <span className="w-sp">{col1.hd}</span>
        {col2 && (
          <span className={col2.dec ? 'r-sp dec' : 'r-sp'}>
            {cardio && !editing ? (
              <button
                type="button"
                className="hd-swap"
                onClick={switchCardioBy}
                aria-label={byDist ? 'Log speed instead' : 'Log distance instead'}
                title={byDist ? 'Log speed instead' : 'Log distance instead'}
              >
                {col2.hd}
                <Icon name="swap" />
              </button>
            ) : (
              col2.hd
            )}
          </span>
        )}
        {col3 && <span className={'eff' in col3 ? 'eff-sp' : 'r-sp inc-sp'}>{col3.hd}</span>}
        {timed && <span className="ck-sp" />}
        <span className="ck-sp" />
      </div>
      <span id={optsId} className="vh">
        Options: copy, remove
      </span>
      {entry.sets.map((s, i) => (
        <SetItem key={i} ctx={ctx} s={s} i={i} />
      ))}
      <div style={{ height: 8 }} />
      {wc.setShortcuts ? (
        <div className="row" style={{ flexWrap: 'wrap' }}>
          <Button
            className={'wk-add ' + stylex.props(styles.wkAdd).className}
            size="sm"
            icon="sunrise"
            aria-label={several ? inEx('Add warm-up set') : undefined}
            onClick={onAddWarmup}
          >
            Add warm-up set
          </Button>
          <Button
            className={'wk-add ' + stylex.props(styles.wkAdd).className}
            size="sm"
            icon="minus"
            aria-label={several ? inEx('Remove set') : undefined}
            disabled={entry.sets.length <= setSpanAt(entry.sets, entry.sets.length - 1)[1]}
            onClick={onRemoveSet}
          >
            Remove set
          </Button>
          <Button
            className={'wk-add ' + stylex.props(styles.wkAdd).className}
            size="sm"
            icon="plus"
            aria-label={several ? inEx('Add set') : undefined}
            onClick={onAddSet}
          >
            Add set
          </Button>
        </div>
      ) : (
        <Button
          className={'wk-add ' + stylex.props(styles.wkAdd).className}
          size="sm"
          icon="plus"
          aria-label={several ? inEx('Add set') : undefined}
          onClick={onAddSet}
        >
          Add set
        </Button>
      )}
    </div>
  )
}
