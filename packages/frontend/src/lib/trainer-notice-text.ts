// The notices of lib/trainer-notices.ts as the app shows them; trainer-notices.test.ts keeps both
// lists the same words.

export function noticeText(kind?: string | null | undefined, names: readonly string[] = []) {
  const [a = '', b = ''] = names
  switch (kind) {
    case 'connected':
      return {
        title: `${a} is now your trainer`,
        body: 'They see what you shared, nothing more. Change it any time in Trainer & gym.',
      }
    case 'scopes':
      return {
        title: 'Your sharing changed',
        body: `What ${a} sees just changed. Not you? Check Trainer & gym.`,
      }
    case 'joined':
      return { title: `Welcome to ${a}`, body: 'Your gym lead sees only what you ticked.' }
    case 'change':
      return {
        title: `${a} updated your training`,
        body: 'Have a look. If it is not for you, undo is one tap in Trainer & gym.',
      }
    case 'suggest':
      return { title: `${a} has an idea for you`, body: 'Take it or leave it in Trainer & gym.' }
    case 'comment':
      return { title: `${a} left you a note`, body: '' }
    case 'offer':
      return {
        title: `${a} left ${b}`,
        body: 'Keep training together privately? You have 30 days to decide.',
      }
    default:
      return { title: kind || '', body: '' }
  }
}
