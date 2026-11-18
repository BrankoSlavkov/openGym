// The words of Settings → Modules (lib/modules.ts). modules.ts keeps the same words, which the
// settings search matches on; modules-copy.test.ts holds the two together.

export const moduleCopy = () => ({
  effort: ['Effort', 'Rate each set in RIR or RPE, and see in Stats how hard you really push.'],
  plates: ['Plates and warm-ups', 'The plates to load under every set, and warm-ups that build themselves.'],
  strength: ['Strength levels', 'Beginner to Elite for your main lifts, measured against your body weight.'],
  videos: ['Form videos', 'Film a set and watch it back right under the row.'],
  body: ['Body', 'Weigh-ins, measurements, progress photos and your weight goal.'],
  health: ['Health', 'Daily check-ins, heart rate and recovery tips.'],
  motivation: ['Motivation', 'Streaks, challenges, badges, recaps and your year in openGym.'],
  coach: ['AI Coach', 'Reviews your training and suggests changes. You still say yes or no.'],
  integrations: ['Integrations', 'Webhooks for Home Assistant and friends, and the MCP server.'],
  community: ['Community', 'Exercises, plans and sounds people on your server shared, and a way to share yours.'],
})

export const groupCopy = () => ({
  training: 'Training',
  body: 'Body and health',
  extras: 'Extras',
})

export const presetCopy = () => ({
  training: ['Just training', 'Log, plan, progress. Nothing else on the screen.'],
  body: ['Training and body', 'Plus weigh-ins, measurements, photos and your health apps.'],
  all: ['Everything', 'Streaks, the Coach, and more.'],
})
