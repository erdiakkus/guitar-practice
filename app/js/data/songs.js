// Songs that need no licence: traditional songs and works published before 1900, with tunes of
// the same age. Chord arrangements are our own, in open chords; the melody is written out so the
// app can play a backing band (guitar part, bass and melody) to play along with.
//
// Text format: "# Section" starts a section. A lyric line marks chords before the syllable where
// they start: [G] lasts one bar, [G*2] two bars, [F:2] two beats. The line after it, starting with
// "~", is that line's melody: notes like G4 (one beat), B4:.5 or D5:2, rests r:1, bars split by |.
// "~ @3" repeats the melody of lyric line 3 (counting from 0). pickup: notes before the first bar.
// A test checks every melody line fills exactly its chords' beats.
// level: 1 easy, 2 more changes, 3 faster or more chords.

export const SONGS = [
  {
    id: 'are-you-sleeping', title: 'Are You Sleeping (Brother John)', credit: 'Traditional round', level: 1, meter: 4, bpm: 96,
    text: `# Verse
[Em]Are you sleeping, [Em]are you sleeping,
~ E4 F#4 G4 E4 | E4 F#4 G4 E4
[Em]Brother John, [Em]Brother John?
~ G4 A4 B4:2 | G4 A4 B4:2
[Em]Morning bells are ringing, [Em]morning bells are ringing,
~ B4:.5 C5:.5 B4:.5 A4:.5 G4 E4 | B4:.5 C5:.5 B4:.5 A4:.5 G4 E4
[Em]Ding, dang, dong. [Em]Ding, dang, dong.
~ E4 B3 E4:2 | E4 B3 E4:2`,
  },
  {
    id: 'drunken-sailor', title: 'What Shall We Do with the Drunken Sailor?', credit: 'Traditional sea shanty', level: 1, meter: 4, bpm: 112,
    text: `# Verse
[Am*2]What shall we do with the drunken sailor?
~ E4 E4:.5 E4:.5 E4 E4:.5 E4:.5 | E4 A3 C4 E4
[G*2]What shall we do with the drunken sailor?
~ D4 D4:.5 D4:.5 D4 D4:.5 D4:.5 | D4 G3 B3 D4
[Am*2]What shall we do with the drunken sailor,
~ E4 E4:.5 E4:.5 E4 E4:.5 E4:.5 | E4 F#4 G4 A4
[G]Early in the [Am]morning?
~ G4 E4 D4 B3 | A3:2 A3:2
# Chorus
[Am*2]Way hay, and up she rises,
~ @0
[G*2]Way hay, and up she rises,
~ @1
[Am*2]Way hay, and up she rises,
~ @2
[G]Early in the [Am]morning!
~ @3`,
  },
  {
    id: 'skip-to-my-lou', title: 'Skip to My Lou', credit: 'Traditional', level: 1, meter: 4, bpm: 120,
    text: `# Chorus
[G*2]Lou, Lou, skip to my Lou,
~ B4:2 G4:2 | B4 B4:.5 B4:.5 D5:2
[D*2]Lou, Lou, skip to my Lou,
~ A4:2 F#4:2 | A4 A4:.5 A4:.5 C5:2
[G*2]Lou, Lou, skip to my Lou,
~ @0
[D]Skip to my Lou, my [G]darling.
~ A4 A4:.5 B4:.5 C5 A4 | B4:2 G4:2
# Verse
[G*2]Fly's in the buttermilk, shoo, fly, shoo,
~ @0
[D*2]Fly's in the buttermilk, shoo, fly, shoo,
~ @1
[G*2]Fly's in the buttermilk, shoo, fly, shoo,
~ @0
[D]Skip to my Lou, my [G]darling.
~ @3`,
  },
  {
    id: 'clementine', title: 'Oh My Darling, Clementine', credit: 'Traditional, published 1884', level: 1, meter: 3, bpm: 104, pickup: 'G4:.5 G4:.5',
    text: `# Verse
In a [G*3]cavern, in a canyon, excavating for a [D]mine,
~ G4:1.5 D4:.5 B4:.5 B4:.5 | B4:1.5 G4:.5 G4:.5 B4:.5 | D5:1.5 D5:.5 C5:.5 B4:.5 | A4:2 A4:.5 B4:.5
Dwelt a [D]miner, forty-[G]niner, and his [D]daughter Clemen[G]tine.
~ C5:1.5 C5:.5 B4:.5 A4:.5 | B4:1.5 G4:.5 G4:.5 B4:.5 | A4:1.5 D4:.5 F#4:.5 A4:.5 | G4:2 G4:.5 G4:.5
# Chorus
Oh my [G*3]darling, oh my darling, oh my darling Clemen[D]tine,
~ @0
You are [D]lost and gone for[G]ever, dreadful [D]sorry, Clemen[G]tine.
~ @1`,
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', credit: 'Traditional', level: 1, meter: 4, bpm: 100, pickup: 'G4 B4 C5',
    text: `# Verse 1
Oh, when the [G*4]saints go marching in,
~ D5:4 | r G4 B4 C5 | D5:4 | r G4 B4 C5
Oh, when the [G*2]saints go marching [D*2]in,
~ D5:2 B4:2 | G4:2 B4:2 | A4:4 | r B4 B4 A4
Lord, how I [G*2]want to be in that [C]number,
~ G4:3 G4 | B4:2 D5 D5 | C5:3 B4:.5 C5:.5
When the [G]saints go [D]marching [G]in.
~ D5:2 B4:2 | G4:2 A4:2 | G4 G4 B4 C5
# Verse 2
Oh, when the [G*4]sun refuse to shine,
~ @0
Oh, when the [G*2]sun refuse to [D*2]shine,
~ @1
Lord, how I [G*2]want to be in that [C]number,
~ @2
When the [G]sun re[D]fuse to [G]shine.
~ D5:2 B4:2 | G4:2 A4:2 | G4:4`,
  },
  {
    id: 'oh-susanna', title: 'Oh! Susanna', credit: 'Stephen Foster, 1848', level: 2, meter: 4, bpm: 110, pickup: 'A3:.5 B3:.5',
    text: `# Verse
I come from [A*3]Alabama with my banjo on my [E]knee,
~ C#4 E4 E4 F#4 | E4 C#4 A3 B3 | C#4 C#4 B3 A3 | B3:3 A3:.5 B3:.5
I'm going to [A*2]Louisiana, my [A:2]true love [E:2]for to [A]see.
~ C#4 E4 E4 F#4 | E4 C#4 A3 B3 | C#4 C#4 B3 B3 | A3:3 A3:.5 B3:.5
# Chorus
Oh! [D*2]Susanna, oh [A]don't you cry for [E]me,
~ D4:2 D4:2 | F#4:2 F#4:2 | E4 E4 C#4 A3 | B3:3 A3:.5 B3:.5
For I [A*2]come from Alabama with my [A:2]banjo [E:2]on my [A]knee.
~ C#4 E4 E4 F#4 | E4 C#4 A3 B3 | C#4 C#4 B3 B3 | A3:4`,
  },
  {
    id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', credit: 'Words Jane Taylor, 1806; traditional tune', level: 1, meter: 4, bpm: 90,
    text: `# Verse
[C]Twinkle, twinkle, [F:2]little [C:2]star,
~ C4 C4 G4 G4 | A4 A4 G4:2
[F:2]How I [C:2]wonder [G:2]what you [C:2]are!
~ F4 F4 E4 E4 | D4 D4 C4:2
[C:2]Up a[F:2]bove the [C:2]world so [G:2]high,
~ G4 G4 F4 F4 | E4 E4 D4:2
[C:2]Like a [F:2]diamond [C:2]in the [G:2]sky.
~ @2
[C]Twinkle, twinkle, [F:2]little [C:2]star,
~ @0
[F:2]How I [C:2]wonder [G:2]what you [C:2]are!
~ @1`,
  },
  {
    id: 'amazing-grace', title: 'Amazing Grace', credit: 'Words John Newton, 1779; tune "New Britain", 1829', level: 1, meter: 3, bpm: 84, pickup: 'D4',
    text: `# Verse 1
A[G]mazing [G]grace, how [C]sweet the [G]sound
~ G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:2 E4 | D4:2 D4
That [G]saved a [G]wretch like [D*2]me!
~ G4:2 B4:.5 G4:.5 | B4:2 A4 | D5:3 | D5:2 B4
I [G]once was [G]lost, but [C]now am [G]found,
~ D5:2 B4:.5 G4:.5 | B4:2 A4 | G4:2 E4 | D4:2 D4
Was [G]blind, but [D]now I [G*2]see.
~ G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:3 | G4:2 D4
# Verse 2
'Twas [G]grace that [G]taught my [C]heart to [G]fear,
~ @0
And [G]grace my [G]fears re[D*2]lieved;
~ @1
How [G]precious [G]did that [C]grace ap[G]pear
~ @2
The [G]hour I [D]first be[G*2]lieved.
~ G4:2 B4:.5 G4:.5 | B4:2 A4 | G4:3 | G4:3`,
  },
  {
    id: 'silent-night', title: 'Silent Night', credit: 'Joseph Mohr and Franz Gruber, 1818; English words John Freeman Young, 1859', level: 2, meter: 3, bpm: 72,
    text: `# Verse
[G*2]Silent night, [G*2]holy night,
~ D4:1.5 E4:.5 D4 | B3:3 | D4:1.5 E4:.5 D4 | B3:3
[D*2]All is calm, [G*2]all is bright
~ A4:2 A4 | F#4:3 | G4:2 G4 | D4:3
[C*2]Round yon Virgin [G*2]Mother and Child.
~ E4:2 E4 | G4:1.5 F#4:.5 E4 | D4:1.5 E4:.5 D4 | B3:3
[C*2]Holy Infant so [G*2]tender and mild,
~ @2
[D*2]Sleep in heavenly [G*2]peace,
~ A4:2 A4 | C5:1.5 A4:.5 F#4 | G4:3 | B4:3
[G]Sleep in [D]heavenly [G*2]peace.
~ G4:1.5 D4:.5 B3 | D4:1.5 C4:.5 A3 | G3:3 | G3:3`,
  },
  {
    id: 'auld-lang-syne', title: 'Auld Lang Syne', credit: 'Robert Burns, 1788; traditional tune', level: 2, meter: 4, bpm: 84, pickup: 'D4',
    text: `# Verse
Should [G]auld acquaintance [D]be forgot, and [G]never brought to [C]mind?
~ G4:1.5 G4:.5 G4 B4 | A4:1.5 G4:.5 A4 B4 | G4:1.5 G4:.5 B4 D5 | E5:3 E5
Should [G]auld acquaintance [D]be forgot, and [Em]auld lang [G]syne!
~ D5:1.5 B4:.5 B4 G4 | A4:1.5 G4:.5 A4 B4 | G4:1.5 E4:.5 E4 D4 | G4:3 E5
# Chorus
For [G]auld lang syne, my [D]jo, for [G]auld lang [C]syne,
~ D5:1.5 B4:.5 B4 G4 | A4:1.5 G4:.5 A4 E5 | D5:1.5 B4:.5 B4 D5 | E5:3 G5
We'll [G]tak a cup o' [D]kindness yet, for [Em]auld lang [G]syne.
~ D5:1.5 B4:.5 B4 G4 | A4:1.5 G4:.5 A4 B4 | G4:1.5 E4:.5 E4 D4 | G4:4`,
  },
  {
    id: 'greensleeves', title: 'Greensleeves', credit: 'Traditional English, 16th century', level: 3, meter: 3, bpm: 96, pickup: 'A4',
    text: `# Verse
A[Am]las, my [C]love, you [G]do me [Em]wrong,
~ C5:2 D5 | E5:1.5 F5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4
To [Am]cast me [Am]off dis[E]courteous[Am]ly.
~ C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:2 A4
For [Am]I have [C]loved you [G]well and [Em]long,
~ @0
De[Am]lighting [E]in your [Am*2]company.
~ C5:1.5 B4:.5 A4 | G#4:1.5 F#4:.5 G#4 | A4:3 | A4:3
# Chorus
[G*3]Greensleeves was all my [Em]joy,
~ G5:3 | G5:1.5 F#5:.5 E5 | D5:2 B4 | G4:1.5 A4:.5 B4
[Am*2]Greensleeves was my de[E*2]light,
~ C5:2 A4 | A4:1.5 G#4:.5 A4 | B4:2 G#4 | E4:3
[G*3]Greensleeves was my heart of [Em]gold,
~ @4
And [Am]who but my [E]lady [Am*2]Greensleeves.
~ @3`,
  },
];

export const songById = (id) => SONGS.find((s) => s.id === id) || null;
