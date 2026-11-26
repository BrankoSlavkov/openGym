/** @jsxImportSource @solidjs/web */
import { For, Show } from 'solid-js'
import { nav } from '../lib/nav.ts'
import { filterIsEmpty, FOLDERS_MAX, NOTE_KINDS, NOTE_KIND_ICON, NOTE_KIND_LABEL } from '../lib/journal.ts'
import Icon from '../components/Icon.solid.tsx'
import { SearchField } from '../components/ui.solid.ts'
import { createJournal } from './journal/create-journal.solid.ts'
import JournalFeed from './journal/JournalFeed.solid.tsx'

// One feed of everything you wrote down, newest first, with standing notes, routine tips and gym
// pins after the dated notes. A folder saves a filter across kinds, exercises, dates and words.
export default function Journal() {
  const journal = createJournal()
  return (
    <div class="narrow journal">
      <div class="hdr">
        <button class="iconbtn" data-back="/stats" onClick={() => nav('/stats')} aria-label="Stats">
          <Icon name="chevronLeft" />
        </button>
        <div style={{ flex: 1, 'margin-inline-start': '12px' }}>
          <h1>Journal</h1>
          <div class="sub">
            {journal.all().length === 1 ? `${journal.all().length} note` : `${journal.all().length} notes`}
          </div>
        </div>
      </div>

      <SearchField
        value={journal.filter().q || ''}
        placeholder="Search your notes"
        aria-label="Search your notes"
        onInput={(e) => journal.setFilter({ ...journal.filter(), q: e.currentTarget.value })}
        onClear={() => journal.setFilter({ ...journal.filter(), q: '' })}
      />

      <Show when={journal.folders().length > 0 || journal.unsaved()}>
        <div class="chips jn-folders" role="toolbar" aria-label="Folders">
          <button
            type="button"
            class={'chip nocap ichip' + (!journal.folder() && filterIsEmpty(journal.filter()) ? ' on' : '')}
            onClick={journal.allNotes}
          >
            <Icon name="note" />
            All notes
          </button>
          <For each={journal.folders()} keyed={(f) => f.id}>
            {(fo) => (
              <button
                type="button"
                class={'chip nocap ichip' + (journal.folder()?.id === fo().id ? ' on' : '')}
                aria-pressed={journal.folder()?.id === fo().id ? 'true' : 'false'}
                onClick={() => journal.openFolder(fo())}
              >
                <Icon name="folder" />
                {fo().name}
                <Show when={journal.folder()?.id === fo().id}>
                  <Icon name="chevronDown" />
                </Show>
              </button>
            )}
          </For>
          <Show when={journal.unsaved() && journal.folders().length < FOLDERS_MAX}>
            <button type="button" class="chip nocap ichip jn-save" onClick={journal.saveFolder}>
              <Icon name="plus" />
              Save as folder
            </button>
          </Show>
        </div>
      </Show>

      <div class="chips jn-filters" role="toolbar" aria-label="Filter">
        <button
          type="button"
          class={'chip nocap ichip' + (journal.filter().exId ? ' on' : '')}
          onClick={journal.pickExercise}
          disabled={!journal.exList().length}
        >
          <Icon name="dumbbell" />
          {journal.filter().exId ? journal.exerciseName(journal.filter().exId!) : 'Any exercise'}
          <Icon name="chevronDown" />
        </button>
        <button
          type="button"
          class={'chip nocap ichip' + (journal.filter().from || journal.filter().to ? ' on' : '')}
          onClick={journal.pickDates}
        >
          <Icon name="calendar" />
          {journal.dateChip()}
          <Icon name="chevronDown" />
        </button>
        <button
          type="button"
          class={'chip nocap ichip' + (journal.filter().media ? ' on' : '')}
          aria-pressed={journal.filter().media ? 'true' : 'false'}
          onClick={() => journal.setFilter({ ...journal.filter(), media: !journal.filter().media })}
        >
          <Icon name="image" />
          With photos
        </button>
      </div>
      <div class="chips jn-kinds" role="group" aria-label="Kind">
        <For each={NOTE_KINDS.filter((k) => journal.counts()[k] || journal.kinds().has(k))}>
          {(k) => (
            <button
              type="button"
              aria-pressed={journal.kinds().has(k) ? 'true' : 'false'}
              class={'chip nocap ichip' + (journal.kinds().has(k) ? ' on' : '')}
              onClick={() => journal.toggleKind(k)}
            >
              <Icon name={NOTE_KIND_ICON[k]} />
              {NOTE_KIND_LABEL[k]}
              <span class="dim">{journal.counts()[k] || 0}</span>
            </button>
          )}
        </For>
      </div>

      <JournalFeed journal={journal} />
    </div>
  )
}
