type HealthFlags = { readBody?: boolean; body?: Record<string, { t: number; v: number }[]> }
// Body composition as the phone's health hub has it (lib/health-read.js bodyCompSummary): the
// latest body fat, lean mass, bone mass and BMR a scale saved there, with the change over about a
// month. Read-only and only on this phone; the switch is in Settings → Health.
import { componentStyles } from './HealthBodyCard.styles.ts'
import * as stylex from '@stylexjs/stylex'
import { styles } from './HealthBodyCard.styles.ts'
import { useEffect, useState } from 'react'
import { loadHealth, onHealthChange } from '../lib/health-sync.ts'
import { bodyCompSummary, LB_PER_KG } from '../lib/health-read.ts'
import { MOBILE, nativePlatform } from '../lib/mobile.ts'
import { fmtDate, fmtNum, isoOf } from '../lib/format.ts'
import { t } from '../lib/i18n.ts'

const LABEL: Record<string, string> = {
  fat: 'Body fat',
  lean: 'Lean mass',
  bone: 'Bone mass',
  water: 'Body water',
  bmr: 'Basal metabolic rate',
}

/** One row's number and unit in the profile's weight unit: { v, unit }. */
export function bodyCompValue(kind: string, v: number, unit: string) {
  if (kind === 'fat') return { v: Math.round(v * 10) / 10, unit: '%' }
  if (kind === 'bmr') return { v: Math.round(v), unit: 'kcal' }
  const lb = unit === 'lb'
  return { v: Math.round((lb ? v * LB_PER_KG : v) * 10) / 10, unit: lb ? 'lb' : 'kg' }
}

export default function HealthBodyCard({ unit }: { unit: string }) {
  const [h, setH] = useState<HealthFlags | null>(null)
  const [platform, setPlatform] = useState<string | null>(null)
  useEffect(() => {
    if (!MOBILE) return
    let gone = false
    loadHealth()
      .then((f) => {
        if (!gone) setH(f)
      })
      .catch(() => {})
    nativePlatform()
      .then((p) => {
        if (!gone) setPlatform(p)
      })
      .catch(() => {})
    const off = onHealthChange((f: HealthFlags) => {
      if (!gone) setH(f)
    })
    return () => {
      gone = true
      off()
    }
  }, [])
  if (!h?.readBody) return null
  const rows: { kind: string; t: number; v: number; change: number | null }[] = bodyCompSummary(h.body)
  if (!rows.length) return null
  return (
    <div className="card hc-body">
      <div className="muted small">{platform === 'ios' ? t('From Apple Health') : t('From Health Connect')}</div>
      <div className={'hc-body-grid ' + stylex.props(styles.hcBodyGrid).className}>
        {rows.map((r) => {
          const now = bodyCompValue(r.kind, r.v, unit)
          const ch = r.change == null || r.change === 0 ? null : bodyCompValue(r.kind, Math.abs(r.change), unit)
          return (
            <div className={'hc-body-cell ' + stylex.props(componentStyles.hcBodyCell).className} key={r.kind}>
              <span className={'hc-body-k ' + stylex.props(styles.hcBodyK).className}>{t(LABEL[r.kind])}</span>
              <b>
                {fmtNum(now.v)} <i>{now.unit}</i>
              </b>
              <span className={'hc-body-s ' + stylex.props(styles.hcBodyS).className}>
                {ch
                  ? t('{0} in a month', ((r.change ?? 0) > 0 ? '+' : '−') + fmtNum(ch.v) + ' ' + ch.unit)
                  : fmtDate(isoOf(new Date(r.t)), true)}
              </span>
            </div>
          )
        })}
      </div>
      <div className="small dim" style={{ marginTop: 10 }}>
        {t('Straight from your scale, read-only. Change it where it was measured.')}
      </div>
    </div>
  )
}
