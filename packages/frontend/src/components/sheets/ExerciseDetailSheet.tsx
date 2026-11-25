import * as stylex from '@stylexjs/stylex'
import { styles } from '../../sheets.styles.ts'
import { useState } from 'react'
import { useStore } from '../../store/useStore.ts'
import { exView, profileUnit } from '../../lib/ex-unit.ts'
import { isCardio, isAssisted, isCustomEx } from '../../lib/exercises.ts'
import { fmtDate, fmtWeight } from '../../lib/format.ts'
import { lastEntryFor, bestWeightFor, setLabel, modeOf } from '../../lib/history.ts'
import { instrFor, descFor, useExerciseDetails } from '../../lib/exercise-details.ts'
import { exerciseNameFor, exerciseNameClass } from '../../lib/exercise-name.ts'
import OwnExerciseMedia from '../OwnExerciseMedia.tsx'
import Media from '../Media.tsx'
import { FormVideosSection } from '../SetVideo.tsx'
import ExerciseAliasesEditor from '../ExerciseAliases.tsx'
import Icon from '../Icon.tsx'
import CommunityBits from '../CommunityBits.tsx'
import { Button } from '../ui.tsx'
import { mergePreview } from '../../lib/exercise-merge.ts'
import { StrengthLevelBlock } from '../StrengthLevel.tsx'
import { isBellEx, dbLoadFor, withDbLoad, currentDbLoad, canHaveStack } from '../../lib/dumbbells.ts'
import { speedUnitOf } from '../../lib/speed.ts'
import { youtubeSearchUrl } from '../../lib/youtube.ts'
import { openExternal } from '../CustomMedia.tsx'
import { addToRoutineSheet } from './AddToRoutineSheet.tsx'
import { BarWeightEditor } from './config/BarWeightEditor.tsx'
import { DbLoadPicker } from './config/DbLoadPicker.tsx'
import { ExUnitRow } from './config/ExUnitRow.tsx'
import { GymSplitRow } from './config/GymSplitRow.tsx'
import { StackEditor } from './config/StackEditor.tsx'
import { deleteCustomEx, mergeExerciseFlow } from './CustomExActions.tsx'
import { customExSheet } from './CustomExSheet.tsx'
import { detailTags } from './detail/detail-tags.ts'
import { FavButton } from './detail/FavButton.tsx'
import { OneRM } from './detail/OneRM.tsx'
import { exerciseHistorySheet } from './ExerciseHistorySheet.tsx'
import { type Ex, isMissing, ownEx, ui, update } from './shared/store.ts'

function ExerciseDetail({ ex, close }: { ex: Ex; close: () => void }) {
  useExerciseDetails() // the description and steps arrive in their own chunk the first time a sheet asks
  // The best and last time in the exercise's own weight unit (#657).
  const st = exView(
    useStore((s) => s.S),
    ex.id,
  )
  const last = lastEntryFor(st, ex.id)
  const best = bestWeightFor(st, ex.id, currentDbLoad(st, ex.id))

  // Merge into… is offered for your own exercise, or a catalogue one with something logged or
  // planned to move.
  const canMerge =
    !isMissing(ex) &&
    (isCustomEx(ex) ||
      (() => {
        const p = mergePreview(st, ex.id, null)
        return p.workouts + p.routines > 0
      })())
  const [showOther, setShowOther] = useState(false)
  return (
    <>
      <div className="row between" style={{ gap: 8, alignItems: 'flex-start' }}>
        <h3 className={'exdetail-name ' + exerciseNameClass(ex)}>{exerciseNameFor(ex)}</h3>
        <FavButton id={ex.id} />
      </div>
      <Media ex={ex} />
      <div className="row" style={{ gap: 6, flexWrap: 'wrap', margin: '10px 0' }}>
        {detailTags(ex).map((tg) => {
          if (tg.other) {
            if (!showOther) {
              return (
                <button key={tg.key} type="button" className="tag" onClick={() => setShowOther(true)}>
                  {tg.label}
                </button>
              )
            }
            return [
              ...tg.other.map((m, i) => (
                <span key={tg.key + '-o-' + i} className="tag dim">
                  {m.label} {m.pct}
                </span>
              )),
              <button
                key={tg.key + '-close'}
                type="button"
                className="tag"
                onClick={() => setShowOther(false)}
                aria-label="Close"
              >
                ×
              </button>,
            ]
          }
          return (
            <span key={tg.key} className={'tag' + (tg.acc ? ' acc' : '')}>
              {tg.icon && <Icon name={tg.icon} />}
              {tg.label}
            </span>
          )
        })}
      </div>
      <ExerciseAliasesEditor key={ex.id} ex={ex} />
      {/* Your own photo or video on a built-in exercise (#259, #534): shown instead of the animation
        or beside it, private to your account (components/OwnExerciseMedia.tsx). */}
      <OwnExerciseMedia ex={ex} />
      {descFor(ex) && <div className="exnote">{descFor(ex)}</div>}
      {/* One line of text that wraps as a sentence: as a flex row, the last session became a
        separate column beside "Best: 105 kg" once it wrapped (design review 1.4.5). */}
      {best > 0 && (
        <div className="small ex-best">
          <Icon name="trophy" style={{ fontSize: 14, color: 'var(--gold-ink)' }} />
          Best:{' '}
          <b className="accent" style={{ whiteSpace: 'nowrap' }}>
            {fmtWeight(best, profileUnit(st))}
          </b>
          {last ? (
            <span className="muted">{` · ${'last'} ${fmtDate(last.d)}: ${last.sets.map((s) => setLabel(ex.id, s, last.target, speedUnitOf(st))).join(', ')}`}</span>
          ) : (
            ''
          )}
        </div>
      )}
      <Button variant="primary" icon="plus" style={{ margin: '10px 0 4px' }} onClick={() => addToRoutineSheet(ex)}>
        Add to my plan
      </Button>
      {last && (
        <Button icon="history" style={{ marginTop: 4 }} onClick={() => exerciseHistorySheet(ex.id)}>
          History
        </Button>
      )}
      <FormVideosSection exId={ex.id} />
      {/* Edit is an ordinary button with the others; Delete waits at the very end, apart (P6). */}
      {ownEx(ex) && (
        <Button
          icon="pencil"
          style={{ marginTop: 8 }}
          onClick={() => {
            close()
            customExSheet(ex)
          }}
        >
          Edit
        </Button>
      )}
      {modeOf({ id: ex.id }) === 'reps' && (
        <>
          <div data-tour="ex-unit">
            <h4 className="sec">Weight unit</h4>
            <ExUnitRow ex={ex} />
          </div>
          <GymSplitRow ex={ex} />
          <h4 className="sec">Plate loading</h4>
          <BarWeightEditor
            ex={ex}
            extra="You still log the total weight. This only feeds the plate line under each set."
          />
          {canHaveStack(ex) && (
            <>
              <h4 className="sec">Weight stack</h4>
              <StackEditor ex={ex} />
            </>
          )}
        </>
      )}
      {/* The exercise's own default meaning of its weight (S.dbLoad), stamped like the loading
        above. A routine can still pick its own on the exercise's settings. */}
      {isBellEx(ex) && (
        <>
          <h4 className="sec">Weight means</h4>
          <DbLoadPicker
            ex={ex}
            value={dbLoadFor(st, ex.id)}
            onChange={(v) =>
              update((s) => {
                s.dbLoad = withDbLoad(s.dbLoad, ex.id, v)
              })
            }
          />
        </>
      )}
      {/* Beginner to Elite for the main lifts, from the best estimated 1RM against body weight
        (lib/strength-level.ts). Hidden without a weigh-in. */}
      <StrengthLevelBlock exId={ex.id} />
      {/* No one-rep max on an assistance machine: the load is the help you were given, so the
        calculator would answer "your 1RM is 23 kg" about a number that gets smaller as you get
        stronger (issue #232). Cardio has none for the same kind of reason. */}
      {!isCardio(ex) && !isAssisted(ex) && <OneRM ex={ex} />}
      {instrFor(ex).length > 0 && (
        <>
          <h4 className="sec">How to</h4>
          <ol className={'steps-list ' + stylex.props(styles.stepsList).className}>
            {instrFor(ex).map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
        </>
      )}
      {/* A YouTube search for the exercise, opened after the tap and only then (lib/youtube.ts). A
        video link of the exercise's own stays first, in the media above. */}
      {youtubeSearchUrl(ex) && (
        <Button variant="ghost" icon="play" style={{ marginTop: 6 }} onClick={() => openExternal(youtubeSearchUrl(ex))}>
          Watch on YouTube
        </Button>
      )}
      {/* The community library: where a copy came from, and tips from people on this server. */}
      <CommunityBits ex={ex} />
      {/* The catalogue is community-edited (catalogue/README.md): a wrong muscle or a clumsy step
        is one tap from an issue that already names the exercise. */}
      {!isCustomEx(ex) && !isMissing(ex) && (
        <a
          className="small dim exfix-link"
          target="_blank"
          rel="noopener"
          href={
            'https://github.com/DuarteSantos8/openGym/issues/new?template=exercise.yml&exercise=' +
            encodeURIComponent(ex.id + ', ' + ex.n)
          }
        >
          <Icon name="pencil" /> Suggest a fix for this exercise
        </a>
      )}
      {/* The end of the sheet: what makes this exercise go away. Merge into… (#656,
        lib/exercise-merge.ts) moves its history and plans onto another and then deletes or hides
        it, so it sits here with Delete, above it, rather than between History and the settings
        (1.4.5 features pass). Delete stays the last row, red and on its own (P6). Both ask. */}
      {canMerge && (
        <div className="sect-b ex-del">
          <button type="button" className="lrow tap" onClick={() => mergeExerciseFlow(ex, close)}>
            <Icon name="merge" className="ex-del-i ex-merge-i" />
            <span className="lrow-m">
              <span className="lrow-t">Merge into…</span>
            </span>
          </button>
        </div>
      )}
      {ownEx(ex) && (
        <div className="sect-b ex-del">
          <button type="button" className="lrow tap danger" onClick={() => deleteCustomEx(ex, close)}>
            <Icon name="trash" className="ex-del-i" />
            <span className="lrow-m">
              <span className="lrow-t">Delete exercise</span>
            </span>
          </button>
        </div>
      )}
    </>
  )
}
export const exerciseDetailSheet = (ex: Ex) => ui().openSheet((close) => <ExerciseDetail ex={ex} close={close} />)
