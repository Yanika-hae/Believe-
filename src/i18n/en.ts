import type { Messages } from './fr'

export const en: Messages = {
  lang: { label: 'Language', fr: 'Français', en: 'English', system: 'Device language', saved: 'Language saved.' },
  nav: {
    main: 'Main navigation', home: 'Home', academy: 'Academy', lifestyle: 'Lifestyle', community: 'Community',
    companion: 'Believe Companion', companionOpen: 'Open the Believe Companion', settings: 'Settings', profile: 'My profile', all: 'All sections',
  },
  hubs: {
    academy: {
      title: 'Academy', lead: 'Learn something every day, with elegance.',
      library: { t: 'Library', d: 'Book notes, key points and debate topics' },
      eloquence: { t: 'Eloquence & quizzes', d: 'Daily exercises, quizzes and improvisation' },
      media: { t: 'Momentum, Worship & Podcasts', d: 'Worship, dance, podcasts, careers, debates and news' },
      elegance: { t: 'Elegance & Care', d: 'Today’s lesson: etiquette, table manners, style' },
      languages: { t: 'Languages & Vocabulary', d: 'From A1 to C2, at your own pace' },
    },
    lifestyle: {
      title: 'Lifestyle', lead: 'Everyday life, cared for in every detail.',
      recipes: { t: 'Recipes & Groceries', d: 'Meal ideas and shopping list' },
      shopping: { t: 'Elegance Shopping', d: 'Seasonal outfits, by price range' },
      scanner: { t: 'Scanner', d: 'Analyse a meal, an outfit or a barcode' },
      health: { t: 'Health', d: 'Weight, hydration, sleep, tracking' },
      sport: { t: 'Sport & Pedometer', d: 'Workouts, programmes and today’s steps' },
      work: { t: 'Work & Calendar', d: 'Priorities, schedule and focus' },
      notes: { t: 'Notes & Recorder', d: 'Notebook, recordings and teleprompter' },
    },
    community: {
      title: 'Community', lead: 'Moving forward together, with kindness.',
      evolution: { t: 'My progress & Invites', d: 'Your progress card to share, and 14 free Pro days for you and a friend' },
      share: { t: 'Share your progress', d: 'Your summary and badges, to share if you wish' },
      friends: { t: 'Friends & Stories', d: 'Coming soon: your loved ones and their daily stories' },
      messages: { t: 'Messages', d: 'Coming soon: private conversations and groups' },
      challenges: { t: 'Games & Challenges', d: 'Coming soon: 7-day challenges and two-player quizzes' },
      soon: 'Coming soon',
    },
  },
  states: {
    loading: 'Loading', offline: 'Offline: you are seeing the data saved on this device.',
    error: 'This content could not be loaded. Check your connection and try again.', retry: 'Try again',
    empty: 'Nothing here yet.',
  },
  info: { open: 'Learn more: {{topic}}', close: 'Close' },
  lion: {
    label: '{{name}}',
    idle_welcome: '{{name}} greets you.', success_habit: '{{name}} celebrates your success.',
    soft_encouragement: '{{name}} gently encourages you.', focus_academy: '{{name}} is focused with you.',
    rest_evening: '{{name}} is resting: have a lovely evening.',
    dance: '{{name}} is dancing for joy.', love: '{{name}} is sending you love.', surprised: '{{name}} is surprised.', proud: '{{name}} is proud of you.', wink: '{{name}} winks at you.',
    greet: { morning: 'Good morning', afternoon: 'Good afternoon', evening: 'Good evening' },
    line: {
      idle_welcome: 'One more day to move forward, step by step.',
      success_habit: 'Well done, your consistency is paying off.',
      soft_encouragement: 'Yesterday is gone: today is enough. One habit, and you have already won.',
      focus_academy: 'A moment of study, and the mind grows.',
      rest_evening: 'Take time to breathe. Tomorrow, we carry on together.',
    },
  },
}
