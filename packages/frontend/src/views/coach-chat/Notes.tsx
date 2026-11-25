import Icon from '../../components/Icon.tsx'
import { sx } from '../../lib/sx.ts'
import { pcard } from '../../coach.styles.ts'

const Notes = ({ notes }: { notes: string[] | null | undefined }) =>
  !!notes?.length && (
    <div {...sx(null, pcard.notes)}>
      {notes.map((n, i) => (
        <div key={i} {...sx(null, pcard.notesRow)}>
          <Icon name="lightbulb" {...sx(null, pcard.notesIcon)} />
          {n}
        </div>
      ))}
    </div>
  )

export default Notes
