import * as stylex from '@stylexjs/stylex'

export const hero = stylex.create({
  // the Coach before setup: a pitch, not a form
  hero: { display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 4, padding: '6px 2px 2px' },
  heroAvatar: {
    width: 52,
    height: 52,
    borderRadius: 16,
    display: 'grid',
    placeItems: 'center',
    fontSize: '1.625rem',
    backgroundImage: stylex.firstThatWorks(
      'linear-gradient(135deg,var(--acc),color-mix(in srgb,var(--acc) 55%,var(--teal)))',
      'linear-gradient(135deg,var(--acc),var(--acc))',
    ),
    color: 'var(--on-acc)',
    marginBottom: 8,
    boxShadow: stylex.firstThatWorks(
      '0 8px 24px -8px color-mix(in srgb,var(--acc) 55%,transparent)',
      '0 8px 24px -8px var(--acc)',
    ),
  },
  heroTitle: { margin: '0 0 4px', fontSize: 'var(--fs-title2)', letterSpacing: '-.022em' },
  heroText: { margin: '0 0 14px', fontSize: '.875rem', lineHeight: 1.5, color: 'var(--label-2)' },
  heroFeats: { display: 'grid', gap: 10, marginBottom: 18 },
  heroFeat: { display: 'flex', gap: 11, alignItems: 'flex-start' },
  heroFeatIcon: { color: 'var(--acc-ink)', fontSize: '1.125rem', flex: 'none', marginTop: 2 },
  heroFeatText: { fontSize: '.8438rem', lineHeight: 1.45, color: 'var(--label-2)' },
  heroFeatTitle: { color: 'var(--label)', fontWeight: 600 },
  heroBtn: { width: '100%' },
})
