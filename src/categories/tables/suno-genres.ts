/**
 * Genre-Profile für die Musik-Kategorie: typisches Tempo, Instrumente, Gesang,
 * Stil-Merkmale, Stimmung und Produktion. Daraus entstehen die Genre-Vorlagen und
 * die Auswahllisten. Neues Genre ergänzen = einen Eintrag hinzufügen.
 */
export interface GenreProfile {
  genre: string
  group: string
  bpm: number
  instruments: readonly string[]
  vocals: string
  traits: readonly string[]
  emotions: readonly string[]
  production: string
}

const g = (
  group: string,
  genre: string,
  bpm: number,
  instruments: string,
  vocals: string,
  traits: string,
  emotions: string,
  production: string,
): GenreProfile => ({
  genre,
  group,
  bpm,
  instruments: instruments.split(', '),
  vocals,
  traits: traits.split(', '),
  emotions: emotions.split(', '),
  production,
})

const ROCK = 'Rock & Metal'
const POP = 'Pop & Indie'
const ELECTRO = 'Elektronisch'
const URBAN = 'Hip-Hop, R&B & Funk'
const CARIB = 'Reggae & Latin'
const WORLD = 'Welt & Balkan'
const ROOTS = 'Country, Blues & Jazz'
const SCORE = 'Film & Orchester'

// Bewusst eine Zeile pro Genre: so bleibt die Tabelle vergleichbar.
// prettier-ignore
export const GENRE_PROFILES: readonly GenreProfile[] = [
  g(ROCK, 'Classic Rock', 110, 'electric guitar, bass, drums, Hammond organ', 'raspy male vocals', 'driving guitar riffs, big sing-along chorus, guitar solo', 'nostalgic, triumphant', 'warm analog production, wide stereo mix'),
  g(ROCK, 'Hard Rock', 130, 'distorted electric guitar, bass, drums', 'gritty rock vocals', 'heavy power chords, driving guitar riffs, guitar solo', 'defiant, rebellious', 'big arena sound with reverb'),
  g(ROCK, 'Blues Rock', 96, 'electric guitar, bass, drums, harmonica, Hammond organ', 'raspy male vocals', 'twelve-bar blues progression, bending guitar licks, shuffle groove', 'gritty, longing', 'raw live-in-the-room recording'),
  g(ROCK, 'Southern Rock', 104, 'electric guitar, slide guitar, bass, drums, piano', 'raspy male vocals', 'twin lead guitars, slide guitar licks, laid-back groove', 'nostalgic, defiant', '70s vintage tape sound'),
  g(ROCK, 'Progressive Rock', 100, 'electric guitar, bass, drums, synthesizer, Mellotron', 'powerful male tenor', 'odd time signatures, long instrumental passages, dynamic shifts', 'epic, mysterious', '70s vintage tape sound'),
  g(ROCK, 'Heavy Metal', 150, 'distorted electric guitar, bass, double bass drums', 'powerful male tenor', 'palm-muted riffs, galloping rhythm, shredding guitar solo', 'defiant, dark, triumphant', 'tight modern metal production'),
  g(ROCK, 'Punk Rock', 180, 'distorted electric guitar, bass, drums', 'shouted punk vocals', 'fast power chords, short song form, gang vocals in the chorus', 'rebellious, energetic', 'raw live-in-the-room recording'),
  g(ROCK, 'Alternative Rock', 120, 'electric guitar, bass, drums', 'gritty rock vocals', 'quiet verse and loud chorus, layered guitars, melodic hook', 'bittersweet, defiant', 'modern polished studio production'),
  g(ROCK, 'Grunge', 112, 'distorted electric guitar, bass, drums', 'gritty rock vocals', 'sludgy riffs, quiet verse and loud chorus, raw feedback', 'dark, melancholic', 'raw live-in-the-room recording'),
  g(ROCK, 'Indie Rock', 124, 'jangly electric guitar, bass, drums, synthesizer', 'laid-back indie vocals', 'jangly guitar lines, melodic bassline, melodic hook', 'bittersweet, hopeful', 'intimate lo-fi recording'),
  g(ROCK, 'Folk-Rock', 108, 'acoustic guitar, electric guitar, bass, drums, mandolin, harmonica', 'warm male vocals', 'strummed acoustic rhythm, vocal harmonies, storytelling lyrics', 'nostalgic, hopeful', 'warm analog production, wide stereo mix'),

  g(POP, 'Pop', 116, 'synthesizer, electric bass, drum machine, piano', 'bright female pop vocals', 'catchy topline, big sing-along chorus, layered backing vocals', 'uplifting, euphoric', 'modern polished studio production'),
  g(POP, 'Indie Pop', 112, 'jangly electric guitar, synthesizer, bass, drums', 'breathy female vocals', 'jangly guitar lines, melodic hook, handclaps', 'bittersweet, playful', 'intimate lo-fi recording'),
  g(POP, 'Indie Folk', 96, 'acoustic guitar, banjo, upright bass, piano, strings', 'soft intimate vocals', 'fingerpicked guitar, vocal harmonies, storytelling lyrics', 'tender, nostalgic', 'intimate lo-fi recording'),
  g(POP, 'Synth-Pop', 118, 'analog synthesizer, drum machine, synth bass', 'airy female vocals', 'arpeggiated synths, gated reverb snare, catchy topline', 'nostalgic, euphoric', '80s glossy production'),
  g(POP, 'Dream Pop', 92, 'shimmering electric guitar, synth pads, bass, drums', 'breathy female vocals', 'washed-out reverb, layered guitars, slow build', 'dreamy, melancholic', 'hazy reverb-drenched mix'),
  g(POP, 'K-Pop', 124, 'synthesizer, 808 bass, drum machine, electric guitar', 'bright group vocals with rap verse', 'catchy topline, beat switch, rap verse, layered backing vocals', 'energetic, playful', 'modern polished studio production'),
  g(POP, 'Singer-Songwriter', 92, 'acoustic guitar, piano, upright bass', 'soft intimate vocals', 'fingerpicked guitar, storytelling lyrics, sparse arrangement', 'tender, bittersweet', 'intimate lo-fi recording'),
  g(POP, 'Acoustic Ballad', 72, 'acoustic guitar, piano, strings', 'warm female alto', 'sparse arrangement, slow build, emotional key change', 'tender, longing', 'warm analog production, wide stereo mix'),

  g(ELECTRO, 'House', 124, 'drum machine, synth bass, piano, synth pads', 'soulful female vocals', 'four-on-the-floor kick, offbeat hi-hats, piano stabs, filter sweeps', 'euphoric, uplifting', 'punchy club mix with deep low end'),
  g(ELECTRO, 'Deep House', 120, 'drum machine, sub bass, electric piano, synth pads', 'soft intimate vocals', 'four-on-the-floor kick, warm chord stabs, rolling bassline', 'dreamy, sensual', 'punchy club mix with deep low end'),
  g(ELECTRO, 'Tech House', 126, 'drum machine, synth bass, percussion loops', 'chopped vocal samples', 'four-on-the-floor kick, rolling bassline, minimal percussion groove', 'hypnotic, energetic', 'punchy club mix with deep low end'),
  g(ELECTRO, 'Techno', 132, 'drum machine, analog synthesizer, sub bass', 'instrumental with sparse vocal samples', 'pounding four-on-the-floor kick, hypnotic synth loop, slow build', 'dark, hypnotic', 'dark warehouse sound'),
  g(ELECTRO, 'Trance', 138, 'supersaw synthesizer, drum machine, sub bass, synth pads', 'ethereal female vocals', 'arpeggiated synths, long breakdown and build-up, soaring lead melody', 'euphoric, uplifting', 'wide festival mix'),
  g(ELECTRO, 'Drum and Bass', 174, 'breakbeat drums, sub bass, synth pads', 'soulful female vocals', 'fast breakbeats, reese bassline, atmospheric pads', 'energetic, dark', 'punchy club mix with deep low end'),
  g(ELECTRO, 'Dubstep', 140, 'drum machine, wobble bass, synthesizer', 'chopped vocal samples', 'half-time drums, heavy bass drop, wobble bassline', 'dark, aggressive', 'heavy sub-bass mix'),
  g(ELECTRO, 'EDM / Big Room', 128, 'supersaw synthesizer, drum machine, sub bass', 'powerful female vocals', 'festival drop, long breakdown and build-up, sidechain compression', 'euphoric, triumphant', 'wide festival mix'),
  g(ELECTRO, 'Synthwave', 100, 'analog synthesizer, drum machine, synth bass, electric guitar', 'airy male vocals', 'arpeggiated synths, gated reverb snare, retro lead melody', 'nostalgic, dreamy', '80s glossy production'),
  g(ELECTRO, 'Ambient', 70, 'synth pads, piano, field recordings', 'instrumental with wordless vocal textures', 'slow evolving textures, no drums, long reverb tails', 'peaceful, mysterious', 'hazy reverb-drenched mix'),
  g(ELECTRO, 'Lo-Fi Hip-Hop', 80, 'electric piano, drum machine, upright bass, vinyl crackle', 'instrumental with sparse vocal samples', 'dusty boom-bap drums, jazzy chords, tape wobble', 'nostalgic, peaceful', 'intimate lo-fi recording'),
  g(ELECTRO, 'Downtempo / Chillout', 90, 'electric piano, synth pads, sub bass, drum machine', 'breathy female vocals', 'laid-back groove, warm chord stabs, atmospheric pads', 'dreamy, peaceful', 'warm analog production, wide stereo mix'),

  g(URBAN, 'Hip-Hop / Boom Bap', 90, 'drum machine, sampled piano, upright bass, turntable scratches', 'confident male rap', 'dusty boom-bap drums, chopped soul samples, rap verse', 'confident, gritty', 'punchy 90s hip-hop mix'),
  g(URBAN, 'Trap', 140, '808 bass, drum machine, synthesizer, bells', 'melodic auto-tuned rap', 'rolling hi-hats, booming 808s, half-time drums', 'dark, confident', 'heavy sub-bass mix'),
  g(URBAN, 'R&B', 84, 'electric piano, synth bass, drum machine, electric guitar', 'smooth R&B vocals with runs', 'laid-back groove, lush vocal harmonies, warm chord stabs', 'sensual, tender', 'modern polished studio production'),
  g(URBAN, 'Soul', 96, 'electric piano, bass, drums, horn section, strings', 'soulful female vocals', 'call and response, horn stabs, gospel-style backing vocals', 'longing, hopeful', '70s vintage tape sound'),
  g(URBAN, 'Funk', 108, 'slap bass, clean electric guitar, drums, horn section, clavinet', 'gritty soul vocals', 'syncopated groove, wah-wah guitar, horn stabs, slap bassline', 'playful, energetic', '70s vintage tape sound'),
  g(URBAN, 'Disco', 120, 'electric bass, clean electric guitar, drums, strings, horn section', 'soaring female vocals', 'four-on-the-floor kick, octave bassline, string runs, offbeat hi-hats', 'euphoric, playful', '70s vintage tape sound'),

  g(CARIB, 'Reggae', 76, 'electric bass, clean electric guitar, drums, Hammond organ, percussion', 'laid-back Jamaican-style vocals', 'offbeat guitar skank, one-drop drum beat, deep melodic bassline, organ bubble', 'peaceful, hopeful', 'warm analog production, wide stereo mix'),
  g(CARIB, 'Dub', 72, 'electric bass, drums, clean electric guitar, melodica', 'instrumental with sparse vocal samples', 'one-drop drum beat, deep melodic bassline, tape echo and spring reverb', 'hypnotic, mysterious', 'heavy sub-bass mix'),
  g(CARIB, 'Dancehall', 96, 'drum machine, synth bass, synthesizer', 'energetic toasting vocals', 'dembow rhythm, syncopated groove, call and response', 'energetic, playful', 'punchy club mix with deep low end'),
  g(CARIB, 'Ska', 150, 'clean electric guitar, bass, drums, horn section, Hammond organ', 'energetic male vocals', 'offbeat guitar skank, walking bassline, horn stabs', 'playful, energetic', 'raw live-in-the-room recording'),
  g(CARIB, 'Reggaeton', 94, 'drum machine, 808 bass, synthesizer, nylon-string guitar', 'melodic auto-tuned vocals', 'dembow rhythm, catchy topline, rap verse', 'sensual, energetic', 'punchy club mix with deep low end'),
  g(CARIB, 'Latin Pop', 104, 'nylon-string guitar, congas, electric bass, horn section, piano', 'passionate male vocals', 'syncopated groove, catchy topline, handclaps', 'passionate, uplifting', 'modern polished studio production'),
  g(CARIB, 'Salsa', 180, 'piano, congas, timbales, upright bass, horn section', 'passionate male vocals', 'clave rhythm, piano montuno, call and response, horn stabs', 'passionate, energetic', 'raw live-in-the-room recording'),
  g(CARIB, 'Bossa Nova', 120, 'nylon-string guitar, upright bass, brushed drums, piano, flute', 'soft intimate vocals', 'syncopated guitar comping, jazzy chords, gentle sway', 'tender, dreamy', 'intimate lo-fi recording'),

  g(WORLD, 'Afrobeats', 104, 'drum machine, percussion, synth bass, clean electric guitar, synthesizer', 'smooth melodic vocals', 'syncopated groove, log drum bass, call and response', 'uplifting, playful', 'modern polished studio production'),
  g(WORLD, 'Flamenco', 110, 'nylon-string guitar, cajón, handclaps', 'passionate male vocals', 'rapid guitar strumming, handclaps, Phrygian melodies', 'passionate, longing', 'raw live-in-the-room recording'),
  g(WORLD, 'Celtic Folk', 112, 'fiddle, tin whistle, acoustic guitar, bodhrán, accordion', 'warm female alto', 'lilting melody, drone accompaniment, storytelling lyrics', 'nostalgic, hopeful', 'raw live-in-the-room recording'),
  g(WORLD, 'Balkan Sevdah', 80, 'saz, accordion, violin, clarinet, acoustic guitar', 'melancholic sevdah vocals with ornamentation', 'ornamented vocal melismas, free-rhythm intro, minor-key melodies', 'longing, melancholic', 'warm analog production, wide stereo mix'),
  g(WORLD, 'Balkan Brass', 140, 'brass section, tuba, snare drum, clarinet, accordion', 'energetic male vocals', 'fast brass runs, odd time signatures, oom-pah bassline', 'euphoric, playful', 'raw live-in-the-room recording'),
  g(WORLD, 'Balkan Pop-Folk', 118, 'accordion, synthesizer, electric bass, drum machine, clarinet, tamburica', 'powerful female vocals', 'ornamented vocal melismas, catchy topline, accordion runs', 'passionate, bittersweet', 'modern polished studio production'),

  g(ROOTS, 'Country', 104, 'acoustic guitar, pedal steel guitar, fiddle, bass, drums', 'warm male vocals', 'storytelling lyrics, pedal steel swells, train beat', 'nostalgic, hopeful', 'modern polished studio production'),
  g(ROOTS, 'Americana', 96, 'acoustic guitar, pedal steel guitar, upright bass, drums, harmonica', 'raspy male vocals', 'storytelling lyrics, strummed acoustic rhythm, vocal harmonies', 'nostalgic, bittersweet', 'warm analog production, wide stereo mix'),
  g(ROOTS, 'Bluegrass', 140, 'banjo, mandolin, fiddle, acoustic guitar, upright bass', 'high lonesome vocals', 'fast banjo rolls, vocal harmonies, instrumental breaks', 'energetic, nostalgic', 'raw live-in-the-room recording'),
  g(ROOTS, 'Blues', 76, 'electric guitar, harmonica, upright bass, drums, piano', 'deep baritone male vocals', 'twelve-bar blues progression, bending guitar licks, call and response', 'gritty, longing', 'raw live-in-the-room recording'),
  g(ROOTS, 'Jazz', 120, 'piano, upright bass, brushed drums, saxophone, trumpet', 'smoky female vocals', 'walking bassline, jazzy chords, improvised solos', 'tender, playful', 'intimate club recording'),
  g(ROOTS, 'Swing', 160, 'horn section, piano, upright bass, drums, clarinet', 'smooth crooner vocals', 'swing rhythm, walking bassline, horn stabs', 'playful, nostalgic', 'intimate club recording'),
  g(ROOTS, 'Gospel', 92, 'piano, Hammond organ, bass, drums, choir', 'powerful female vocals', 'call and response, gospel-style backing vocals, emotional key change', 'hopeful, triumphant', 'raw live-in-the-room recording'),

  g(SCORE, 'Cinematic', 90, 'strings, piano, French horns, taiko drums, choir', 'instrumental with wordless vocal textures', 'slow build, sweeping string melodies, dynamic shifts', 'epic, hopeful', 'epic cinematic mix'),
  g(SCORE, 'Orchestral', 96, 'strings, woodwinds, brass section, timpani, harp', 'instrumental', 'sweeping string melodies, dynamic shifts, thematic development', 'triumphant, tender', 'epic cinematic mix'),
  g(SCORE, 'Epic Trailer', 120, 'strings, brass section, taiko drums, choir, synthesizer', 'instrumental with wordless vocal textures', 'pounding percussion, long breakdown and build-up, staccato strings', 'epic, dark, triumphant', 'epic cinematic mix'),
]

/** Eindeutige Werte in der Reihenfolge des ersten Auftretens. */
function unique(values: readonly string[]): string[] {
  return [...new Set(values)]
}

export const GENRES = GENRE_PROFILES.map((p) => p.genre)
export const INSTRUMENTS = unique(GENRE_PROFILES.flatMap((p) => p.instruments))
export const VOCALS = unique(GENRE_PROFILES.map((p) => p.vocals))
export const TRAITS = unique(GENRE_PROFILES.flatMap((p) => p.traits))
export const EMOTIONS = unique(GENRE_PROFILES.flatMap((p) => p.emotions))
export const PRODUCTIONS = unique(GENRE_PROFILES.map((p) => p.production))
