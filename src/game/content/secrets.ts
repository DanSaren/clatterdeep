/** Things the mountain does not tell. The book shows a hint for each, and the truth once it is found. */
export type SecretId = 'torches' | 'crack' | 'runes' | 'whirligig' | 'lanternfly' | 'hidden' | 'hundred' | 'song' | 'court';

export interface Secret {
  readonly id: SecretId;
  readonly name: string;
  readonly hint: string;
  readonly truth: string;
}

export const SECRETS: readonly Secret[] = [
  {
    id: 'torches',
    name: 'All the Lights',
    hint: 'Fire likes company.',
    truth: 'With every torch burning at once, the floor gives up a coffer.',
  },
  { id: 'crack', name: 'Behind the Stone', hint: 'Not every wall means it.', truth: 'Cracked stones give way after four knocks.' },
  {
    id: 'runes',
    name: 'Left to Right',
    hint: 'Old words want to be read properly.',
    truth: 'Runes struck from left to right open a coffer.',
  },
  {
    id: 'whirligig',
    name: 'Whirligig',
    hint: 'Once is luck. Three times is a habit.',
    truth: 'The same spinner three times in six seconds rains gold.',
  },
  {
    id: 'lanternfly',
    name: 'The Lanternfly',
    hint: 'Something golden is in a hurry.',
    truth: 'A golden fly crosses some chambers. The ball can catch it.',
  },
  {
    id: 'hidden',
    name: 'The Third Door',
    hint: 'A shut door only wants to be knocked at, with both hands.',
    truth: 'Left, right, left, right on the bats while the ball falls towards the doors wakes one that was shut.',
  },
  {
    id: 'hundred',
    name: 'A Hundred Bells',
    hint: 'Keep it ringing.',
    truth: 'A hundred hits in a row, and the mountain pays its respects.',
  },
  {
    id: 'song',
    name: 'Word for Word',
    hint: 'Answer everything.',
    truth: 'A chant answered without a single miss breaks whoever sang it.',
  },
  {
    id: 'court',
    name: 'The Whole Court',
    hint: 'They all know each other.',
    truth: 'Three of the named felled in one climb leave a relic behind.',
  },
];
