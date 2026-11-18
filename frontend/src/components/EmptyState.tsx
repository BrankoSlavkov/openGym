import * as stylex from '@stylexjs/stylex'
import { styles } from './EmptyState.styles.ts'
import type { ReactNode } from 'react'
import Icon from './Icon.tsx'

// An empty list's place (redesign 1.4.5, P9): the sentence and the first action together, centred
// where the list will appear, in a quiet frame the size of a first row or two. Before, the history's
// "Log a past workout" sat above its empty message and the message floated in a screen of black.
// `children` are the actions (Buttons); the first one is the way in.
interface EmptyStateProps {
  icon?: string
  title?: ReactNode
  text?: ReactNode
  children?: ReactNode
  inSection?: boolean
  className?: string
  tour?: string
}

export default function EmptyState({
  icon,
  title,
  text,
  children,
  inSection = false,
  className = '',
  tour,
}: EmptyStateProps) {
  return (
    <div
      className={'empty-state ' + stylex.props(styles.card, inSection && styles.inSection).className + ' ' + className}
      data-tour={tour}
    >
      {icon && (
        <div {...stylex.props(styles.icon)}>
          <Icon name={icon} />
        </div>
      )}
      {title && <div {...stylex.props(styles.title)}>{title}</div>}
      {text && <div {...stylex.props(styles.text)}>{text}</div>}
      {children && <div className={'empty-acts ' + stylex.props(styles.actions).className}>{children}</div>}
    </div>
  )
}
