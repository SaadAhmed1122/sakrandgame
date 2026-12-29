# Record real voices for the game

The people in the story speak with computer voices. Any of them can be replaced by a real person, one by one. Everything else keeps working while you record.

## What you need

- A phone with its normal voice recorder app, and a quiet room with curtains, a carpet or a bed in it. No fan, no AC, no traffic.
- The lines to read. Open one of these files in a browser, or print it: [Urdu](recording/ur.html), [Sindhi](recording/sd.html), [English](recording/en.html).
- The person's permission, see below.

The street chats that people already spoke in Sindhi and Urdu (Mozilla Common Voice) are not in the lists. They are real voices already.

## Choose the people

- One person for each character. The same person can play several if the voices sound different.
- Record the main character first ("you", 43 lines), then Amma, Bilawal, Ustad Rafiq and Rashida. That covers a third of the story.
- Match the age: Amma, Haji Keerio, Chacha Ghulam, Chacha Akbar and Chacha Ramzan are old.

## Record

1. Hold the phone a hand and a half from the mouth, a little to the side. Do not move it.
2. Read a line silently, then say it to a person in the room as if you meant it. Do not read it out like the news.
3. Wait **two seconds** after every line without a sound.
4. A mistake? Wait two seconds, then make a new file for that line only (see "File names").
5. Listen to the first three lines with headphones before you go on. If you hear a hum or an echo, change the room.

## File names

Use the short name that stands under each character in the lists.

| You recorded | Name of the file |
|---|---|
| All lines of one character in one go, in the order of the list | `bilawal.m4a` |
| Only one line, here line 3 | `bilawal_03.m4a` |

Any sound format works. Put the files of **one language** in one folder, outside the project.

## Put them into the game

This needs Python 3 and ffmpeg on the computer.

```bash
python3 scripts/voice/studio.py import <folder> ur --try    # only checks the files; use sd or en for the other languages
python3 scripts/voice/studio.py import <folder> ur          # cuts, cleans, evens out the loudness and replaces the voices
npx vitest run && npm run build
```

If a file does not fit the list, the tool says which one and why, and changes nothing. Real recordings are listed in `src/data/voice_real.json`. The scripts that make computer voices leave those alone.

After changing a line of the story, run `python3 scripts/voice/studio.py script` to update the lists. A new line needs a new recording.

## Permission

Everybody who records must agree in writing. Keep the paper or message yourself. **Never put it, or a person's name without their wish, into the project**: the project is public.

> I recorded my voice for the free game Sakrand City. The recordings may be used, changed and shared as part of the game and of its public source code, for ever and without payment. I am at least 18 years old.
>
> In the credits I want to appear as: ______________________ (or: not at all)
>
> Name, date, signature

Then add a line to `CREDITS.md`: the name they chose, the characters and the language.
