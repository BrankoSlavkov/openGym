// What each stop of the app tour and its tutorials says (lib/tour.ts has the stops themselves).
// Moved unchanged from components/Tour.tsx (migration-plan.md, A6).

// What each stop says.
export const COPY: Record<string, () => [string, string]> = {
  today: () => [
    'Today at a glance',
    'Today’s session lives here. One tap and you’re lifting. On a rest day it says so, no guilt trip.',
  ],
  'go-plan': () => ['Off to Plan', 'Your routines live behind this tab. Tap Plan.'],
  'plan-mode': () => [
    'Week or rotation',
    'Train on fixed weekdays, or run your routines in a loop where the next one waits for you.',
  ],
  'plan-views': () => [
    'Your routines',
    'Schedule says when, Routines says what. Build your own or grab a starter plan.',
  ],
  'plan-body': () => ['Muscles at a glance', 'The little body shows what each day works, so leg day can’t hide.'],
  'plan-menu': () => [
    'Programmes and sharing',
    'Programmes, starter plans and sharing a plan with a friend live behind this button.',
  ],
  'go-library': () => ['The exercise library', 'Every exercise is one tap away. Tap Exercises.'],
  'lib-search': () => [
    'Find any exercise',
    'Search thousands of exercises in your language. Star your favourites and they float to the top.',
  ],
  'lib-filters': () => ['Filter it down', 'Narrow the list by body part, type or the equipment you have.'],
  start: () => [
    'The big Start button',
    'It starts today’s plan, or lets you pick something else. Tap it for a practice run.',
  ],
  set: () => [
    'A practice workout',
    'This one is pretend, nothing gets saved. Each row is a set: weight, then reps. Tap a number to change it.',
  ],
  tick: () => ['Tick it off', 'Done with a set? Tick it. Go on, try it.'],
  rest: () => ['Catch your breath', 'The rest timer starts by itself. Add time, or skip it if you feel heroic.'],
  swipe: () => ['Swipe a set', 'Swipe a set sideways to copy or remove it. Its number opens even more.'],
  more: () => ['The ⋯ menu', 'Workout settings, layouts, notes and extra exercises hide in here.'],
  finish: () => [
    'Finish line',
    'Finish saves the session and moves your weights along. This practice one just quietly disappears.',
  ],
  'go-stats': () => ['Your progress', 'Back home, practice over. Stats is where the gains pile up. Tap it.'],
  stats: () => ['Your numbers', 'Workouts, streaks and everything you’ve lifted. It fills up as you train.'],
  'stats-body': () => ['Body map', 'See which muscles got the work and which still need rest. Tap one for details.'],
  'stats-records': () => ['Records', 'Pick an exercise to see its best sets, estimated max and where it’s heading.'],
  'go-home': () => ['Settings are on Home', 'Head back to Home first. Tap it.'],
  'go-settings': () => ['The gear', 'Everything you can tweak hides behind this little gear. Tap it.'],
  look: () => ['Make it yours', 'Theme, accent colour and what Home shows.'],
  units: () => ['Units & language', 'Kilos or pounds, and the language you like best.'],
  data: () => ['Your data, your backups', 'Backups, imports and syncing with your own server.'],
  done: () => [
    'You’re set',
    'Want more? Each of these is a short guided run. You’ll find them again in Settings → About & updates.',
  ],

  'p-intro': () => [
    'Build your first plan',
    'This one is for real: we build a routine together and it lands in your plan when you tap Save. Bail before that and nothing stays behind.',
  ],
  'p-go': () => ['Off to Plan', 'Routines are made in Plan. Tap it.'],
  'p-views': () => ['Routines', 'New routines start on the Routines side. Tap Routines.'],
  'p-new': () => ['A new routine', 'Tap New routine. It stays a draft until you save it.'],
  'p-name': () => ['Name it', 'Push Day, Legs, Monday Misery. Tap the name and type your own.'],
  'p-add': () => ['Add exercises', 'Tap Add exercise to pick what goes in.'],
  'p-pick': () => [
    'Pick your exercises',
    'Tap one to set its sets, reps and weight, or + to take the usual. Close the list when you’re done.',
  ],
  'p-row': () => [
    'Fine-tune it',
    'Tap an exercise any time to change sets, reps or weight. The arrows reorder, the link makes a superset.',
  ],
  'p-save': () => [
    'Save your plan?',
    'This is your real plan now, if you want it. Save keeps it. Skip and it was never here.',
  ],
  'p-back': () => ['Saved!', 'Now give it a day. Tap back to Plan.'],
  'p-sched': () => ['When do you train it?', 'Tap Schedule to put it on a day.'],
  'p-day': () => ['Pick a day', 'Tap a weekday and choose your new routine. Two on one day works too.'],
  'p-loop': () => ['Add it to the loop', 'Tap Add and pick your new routine. The loop runs in that order.'],
  'p-done': () => ['That’s a plan', 'Home shows it on its day and Start opens it. Change it any time right here.'],

  'c-intro': () => [
    'Your own exercise',
    'Missing one? Make it. It works like any other: routines, workouts, records, the body map, backups and sync. Nothing is created until you tap Create.',
  ],
  'c-go': () => ['The exercise library', 'Custom exercises live with the rest. Tap Exercises.'],
  'c-new': () => ['Create your own exercise', 'It’s the first row of the list. Tap it.'],
  'c-name': () => ['Name it', 'Call it what you call it. Other names you add help the search find it.'],
  'c-bp': () => ['Body part', 'Pick one. Muscle groups are optional, but they feed the body map and muscle balance.'],
  'c-eq': () => ['Equipment', 'So the equipment filter and your gym profiles know about it.'],
  'c-media': () => [
    'A photo or video',
    'Optional: your own picture or clip of the setup. Handy for that one weird machine.',
  ],
  'c-save': () => ['Create it', 'Tap Create exercise when it looks right. Or Next to just look around.'],
  'c-unit': () => [
    'Its own page',
    'Weight unit, plates and stack live here. Edit or delete the exercise from here too.',
  ],
  'c-done': () => [
    'That’s the lot',
    'Search finds your exercises like any other, and they go into routines and workouts the same way.',
  ],

  'e-intro': () => [
    'Edit your data',
    'We swapped in a practice copy with a pretend workout and weigh-in. Poke at anything, nothing here sticks.',
  ],
  'e-go-home': () => ['Weigh-ins first', 'They’re on Home. Tap it.'],
  'e-weighins': () => ['Every weigh-in', 'Tap All weigh-ins.'],
  'e-weighin': () => [
    'Fix a weigh-in',
    'The bin deletes one, and Undo pops up right after. Wrong number? Log that day again and the new one wins.',
  ],
  'e-go-stats': () => ['Now your workouts', 'They live under Stats. Tap it.'],
  'e-history': () => ['History', 'Every workout you’ve logged. Tap the clock.'],
  'e-past': () => ['Forgot one?', 'Log a past workout with its own date and time. It counts like any other.'],
  'e-row': () => ['Open a workout', 'Here’s the pretend one. Tap it.'],
  'e-edit': () => ['Edit a workout', 'Reopens it: sets, weights, reps, exercises. Nothing changes until you tap Save.'],
  'e-note': () => ['Notes', 'Rewrite the session note whenever.'],
  'e-options': () => [
    'Workout options',
    'Wrong day or forgot to finish on time? Fix it in here. Sharing, export and Delete live here too.',
  ],
  'e-back': () => ['Back to Stats', 'Tap back.'],
  'e-measure': () => [
    'Measurements and photos',
    'Open a check-in to change or delete it. Progress photos work the same way.',
  ],
  'e-routines': () => ['Routines', 'Change them any time in Plan. Past workouts keep what you actually did.'],
  'e-cant': () => [
    'What you can’t edit',
    'An exercise’s history, records and progress are worked out from your workouts. Fix the workout and they follow.',
  ],
  'e-done': () => ['Practice copy gone', 'Your real data is exactly as you left it.'],

  'b-intro': () => [
    'Export & import',
    'Where your data goes in and out. We only point, nothing runs until you tap it yourself.',
  ],
  'b-up': () => ['Up one level', 'Tap back to Settings.'],
  'b-go-home': () => ['Settings are on Home', 'Head back to Home first. Tap it.'],
  'b-go-settings': () => ['The gear', 'Everything you can tweak hides behind this little gear. Tap it.'],
  'b-data': () => ['Data & backup', 'Tap it.'],
  'b-export': () => [
    'Back it all up',
    'One file with everything. Keep it somewhere safe, Import backup brings it back.',
  ],
  'b-csv': () => ['Spreadsheet', 'Your sets, weigh-ins and measurements as CSV, for any spreadsheet.'],
  'b-import': () => ['Restore a backup', 'Pick a backup file and it’s all back.'],
  'b-up2': () => ['One more', 'Syncing lives under your account. Tap back to Settings.'],
  'b-sync': () => [
    'Your own server',
    'Syncing your devices through your own RepLedger server lives under your account. No server? Everything still works on this device.',
  ],
  'b-done': () => ['That’s the lot', 'Your data, your call. Back it up now and then, future you will be grateful.'],
}

/** A stop's title and text; a stop with no copy shows its id. */
export const copyOf = (id: string): [string, string] => (COPY[id] || (() => [id, '']))()
