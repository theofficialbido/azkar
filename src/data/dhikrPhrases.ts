// Short adhkar used for the random daytime reminders. `sound` is the base filename of a
// file listed under the expo-notifications plugin's "sounds" in app.json (assets/sounds/).

export interface DhikrPhrase {
  id: string;
  arabic: string;
  transliteration: string;
  meaning: string;
  sound: string;
  /** Android channel; a channel's sound is fixed once created, so each phrase gets its own. */
  channelId: string;
}

const phrase = (id: string, arabic: string, transliteration: string, meaning: string): DhikrPhrase => ({
  id,
  arabic,
  transliteration,
  meaning,
  sound: `${id}.wav`,
  channelId: `dhikr-${id}`,
});

export const dhikrPhrases: DhikrPhrase[] = [
  phrase('subhanallah', 'سُبْحَانَ اللهِ', 'SubhanAllah', 'Glory be to Allah'),
  phrase('alhamdulillah', 'الْحَمْدُ لِلَّهِ', 'Alhamdulillah', 'All praise is for Allah'),
  phrase('allahuakbar', 'اللهُ أَكْبَرُ', 'Allahu Akbar', 'Allah is the Greatest'),
  phrase('lailahaillallah', 'لَا إِلَٰهَ إِلَّا اللهُ', 'La ilaha illa Allah', 'There is no god but Allah'),
];
