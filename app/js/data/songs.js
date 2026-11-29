// Songs that need no licence: traditional songs and works published before 1900, all in the
// public domain. The chord arrangements are our own, kept to the nine chords the microphone
// chord check was built on (C G D A E Am Em Dm F), so every song can be played along and scored.
//
// Text format: "# Section" starts a section; in a lyric line, [G] is a chord for one bar,
// [G*2] for two bars and [F:2] for two beats, placed before the syllable where it starts.
// level: 1 easy (two or three chords), 2 more changes, 3 faster changes.

export const SONGS = [
  {
    id: 'amazing-grace', title: 'Amazing Grace', credit: 'Words John Newton, 1779; tune "New Britain", 1829', level: 1, meter: 3, bpm: 84,
    text: `# Verse 1
A[G]mazing [G]grace, how [C]sweet the [G]sound
That [G]saved a [G]wretch like [D*2]me!
I [G]once was [G]lost, but [C]now am [G]found,
Was [G]blind, but [D]now I [G*2]see.
# Verse 2
'Twas [G]grace that [G]taught my [C]heart to [G]fear,
And [G]grace my [G]fears re[D*2]lieved;
How [G]precious [G]did that [C]grace ap[G]pear
The [G]hour I [D]first be[G*2]lieved.`,
  },
  {
    id: 'saints', title: 'When the Saints Go Marching In', credit: 'Traditional', level: 1, meter: 4, bpm: 100,
    text: `# Verse 1
Oh, when the [G*3]saints go marching [G]in,
Oh, when the [G*2]saints go marching [D*2]in,
Lord, how I [G*2]want to be in that [C*2]number,
When the [G]saints go [D]marching [G*2]in.
# Verse 2
Oh, when the [G*3]sun refuse to [G]shine,
Oh, when the [G*2]sun refuse to [D*2]shine,
Lord, how I [G*2]want to be in that [C*2]number,
When the [G]sun re[D]fuse to [G*2]shine.`,
  },
  {
    id: 'drunken-sailor', title: 'What Shall We Do with the Drunken Sailor?', credit: 'Traditional sea shanty', level: 1, meter: 4, bpm: 120,
    text: `# Verse
[Am*2]What shall we do with the drunken sailor?
[G*2]What shall we do with the drunken sailor?
[Am*2]What shall we do with the drunken sailor,
[Am:2]Early [G:2]in the [Am]morning?
# Chorus
[Am*2]Way hay, and up she rises,
[G*2]Way hay, and up she rises,
[Am*2]Way hay, and up she rises,
[Am:2]Early [G:2]in the [Am]morning!`,
  },
  {
    id: 'down-in-the-valley', title: 'Down in the Valley', credit: 'Traditional', level: 1, meter: 3, bpm: 100,
    text: `# Verse
[G*3]Down in the valley, the [D]valley so low,
[D*3]Hang your head over, hear the [G]wind blow.
[G*3]Hear the wind blow, dear, hear the [D]wind blow;
[D*3]Hang your head over, hear the [G]wind blow.`,
  },
  {
    id: 'red-river-valley', title: 'Red River Valley', credit: 'Traditional', level: 1, meter: 4, bpm: 96,
    text: `# Verse
From this [G*3]valley they say you are [D]going,
We will [D*2]miss your bright eyes and sweet [G*2]smile,
For they [G*2]say you are taking the [C*2]sunshine
That has [G*2]brightened our [D]pathway a [G]while.
# Chorus
Come and [G*3]sit by my side if you [D]love me,
Do not [D*2]hasten to bid me a[G*2]dieu,
But re[G*2]member the Red River [C*2]Valley,
And the [G*2]one that has [D]loved you so [G]true.`,
  },
  {
    id: 'twinkle', title: 'Twinkle, Twinkle, Little Star', credit: 'Words Jane Taylor, 1806', level: 1, meter: 4, bpm: 90,
    text: `# Verse
[C]Twinkle, twinkle, [F:2]little [C:2]star,
[F:2]How I [C:2]wonder [G:2]what you [C:2]are!
[C:2]Up a[F:2]bove the [C:2]world so [G:2]high,
[C:2]Like a [F:2]diamond [C:2]in the [G:2]sky.
[C]Twinkle, twinkle, [F:2]little [C:2]star,
[F:2]How I [C:2]wonder [G:2]what you [C:2]are!`,
  },
  {
    id: 'oh-susanna', title: 'Oh! Susanna', credit: 'Stephen Foster, 1848', level: 2, meter: 4, bpm: 110,
    text: `# Verse
I [A*2]come from Alabama with a [A]banjo on my [E]knee,
I'm [A*2]going to Louisiana, my [A]true love [E:2]for to [A:2]see.
# Chorus
Oh! [D*2]Susanna, oh [A*2]don't you cry for me,
For I [A*2]come from Alabama with a [A]banjo [E:2]on my [A:2]knee.`,
  },
  {
    id: 'home-on-the-range', title: 'Home on the Range', credit: 'Words Brewster M. Higley, 1872', level: 2, meter: 3, bpm: 100,
    text: `# Verse
Oh, give me a [G*2]home where the [C*2]buffalo roam,
Where the [G*2]deer and the antelope [D*2]play,
Where [G*2]seldom is heard a dis[C*2]couraging word,
And the [G]skies are not [D]cloudy all [G*2]day.
# Chorus
[G*2]Home, home on the [D*2]range,
Where the [G*2]deer and the antelope [D*2]play,
Where [G*2]seldom is heard a dis[C*2]couraging word,
And the [G]skies are not [D]cloudy all [G*2]day.`,
  },
  {
    id: 'auld-lang-syne', title: 'Auld Lang Syne', credit: 'Robert Burns, 1788', level: 2, meter: 4, bpm: 84,
    text: `# Verse
Should [G*2]auld acquaintance be for[D*2]got,
And [G*2]never brought to [C*2]mind?
Should [G*2]auld acquaintance be for[D*2]got,
And [C]auld [D]lang [G*2]syne!
# Chorus
For [G*2]auld lang syne, my [D*2]jo,
For [G*2]auld lang [C*2]syne,
We'll [G*2]tak a cup o' kindness [D*2]yet,
For [C]auld [D]lang [G*2]syne.`,
  },
  {
    id: 'silent-night', title: 'Silent Night', credit: 'Joseph Mohr, 1818; English words John Freeman Young, 1859', level: 2, meter: 3, bpm: 72,
    text: `# Verse
[G*2]Silent night, [G*2]holy night,
[D*2]All is calm, [G*2]all is bright
[C*2]Round yon Virgin [G*2]Mother and Child.
[C*2]Holy Infant so [G*2]tender and mild,
[D*2]Sleep in heavenly [G*2]peace,
[G]Sleep in [D]heavenly [G*2]peace.`,
  },
  {
    id: 'scarborough-fair', title: 'Scarborough Fair', credit: 'Traditional English ballad', level: 2, meter: 3, bpm: 96,
    text: `# Verse 1
[Am*2]Are you going to [G]Scarborough [Am*2]Fair?
[C]Parsley, [Am]sage, rose[D]mary and [Am*2]thyme;
[Am]Remember [C*2]me to one who lives [G]there,
For [Am]she once [G]was a true love of [Am*2]mine.
# Verse 2
[Am*2]Tell her to make me a [G]cambric [Am*2]shirt,
[C]Parsley, [Am]sage, rose[D]mary and [Am*2]thyme;
[Am]Without any [C*2]seam or needle[G]work,
Then [Am]she'll be [G]a true love of [Am*2]mine.`,
  },
  {
    id: 'greensleeves', title: 'Greensleeves', credit: 'Traditional English, 16th century', level: 3, meter: 3, bpm: 96,
    text: `# Verse
A[Am]las, my [G]love, you [Am]do me [E]wrong,
To [Am]cast me [G]off dis[Am]courteous[E]ly.
For [Am]I have [G]loved you [Am]well and [E]long,
De[Am]lighting [E]in your [Am*2]company.
# Chorus
[C*2]Greensleeves was [G*2]all my joy,
[Am*2]Greensleeves was my [E*2]delight,
[C*2]Greensleeves was my [G*2]heart of gold,
And [Am]who but my [E]lady [Am*2]Greensleeves.`,
  },
];

export const songById = (id) => SONGS.find((s) => s.id === id) || null;
