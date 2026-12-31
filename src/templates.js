const every = { t: 'days', d: [0, 1, 2, 3, 4, 5, 6] };
export const TEMPLATES = [
  { name: 'Drink water', icon: 'drop', color: 'blue', goal: 8, unit: 'glasses', freq: every, part: 'any' },
  { name: 'Read', icon: 'book', color: 'red', freq: every, part: 'evening' },
  { name: 'Walk outside', icon: 'hill', color: 'green', freq: every, part: 'any' },
  { name: 'Morning sunlight', icon: 'sun', color: 'yellow', freq: every, part: 'morning' },
  { name: 'Sleep by 11', icon: 'moon', color: 'indigo', freq: every, part: 'evening' },
  { name: 'Stretch', icon: 'heart', color: 'orange', freq: every, part: 'morning' },
  { name: 'Strength training', icon: 'weights', color: 'red', freq: { t: 'week', n: 3 }, part: 'any' },
  { name: 'Draw something', icon: 'pencil', color: 'pink', freq: every, part: 'any' },
  { name: 'Practise a language', icon: 'chat', color: 'teal', freq: every, part: 'any' },
  { name: 'No phone in bed', icon: 'phone', color: 'indigo', freq: every, part: 'evening' },
  { name: 'Eat fruit', icon: 'leaf', color: 'green', goal: 2, unit: 'pieces', freq: every, part: 'any' },
  { name: 'Tidy for 10 minutes', icon: 'home', color: 'teal', freq: every, part: 'evening' },
  { name: 'Note my spending', icon: 'coin', color: 'yellow', freq: every, part: 'evening' },
  { name: 'Write code', icon: 'code', color: 'orange', freq: { t: 'days', d: [1, 2, 3, 4, 5] }, part: 'any' }
];
