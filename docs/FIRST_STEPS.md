# First steps for new contributors

You do not need to know programming. You need a GitHub account and the [game](https://sakrand.learnandroid.dev) in your browser.

**You cannot break the game.** Everything you send is a proposal. Checks run by themselves, and the owner looks at it before players see it.

## Four words

| Word | Meaning |
|---|---|
| Issue | A task or a report |
| Branch | Your own copy, in which you change things |
| Pull request | "Please take over my change" |
| Milestone | A group of tasks with one goal |

## Way 1: Report (no files, 5 minutes)

1. Play the game.
2. Open [Issues, New issue](https://github.com/SaadAhmed1122/sakrandgame/issues/new/choose) and choose a form.
3. Fill it in, add a picture, press **Create**.

## Way 2: Correct a text (in the browser, 15 minutes)

1. Open the file, for example [the Sindhi story](https://github.com/SaadAhmed1122/sakrandgame/blob/main/scripts/voice/story.sd.txt).
2. Press the pencil at the top right. If GitHub offers to make a copy ("fork"), accept.
3. Correct the text. **Keep the number of lines the same:** every line belongs to one moment in the game. In `ui_strings.json` change only the text on the right, and leave words in curly brackets like `{n}` as they are.
4. Press **Commit changes**, choose **Create a new branch**, then **Propose changes** and **Create pull request**.

A changed story line also needs a new recording. We make that afterwards; just write that you changed it.

## Way 3: Change the game with an AI assistant

Install [Node.js](https://nodejs.org), [Git](https://git-scm.com) and [Claude Code](https://code.claude.com/docs) (it needs a paid account). Then once, in a terminal:

```bash
git clone --depth 1 https://github.com/SaadAhmed1122/sakrandgame.git
cd sakrandgame
npm install
bash scripts/setup_ai.sh
```

For each task:

1. `npm run dev` and open the printed address: this is your own copy of the game.
2. In a second terminal: `claude`. Say, for example: *"Work on issue 12 in a new branch. Explain in simple words what you do."*
3. **Look at the result in your game.** Does it look right? Is something else broken?
4. Say: *"Run the checks and open a pull request."*

Ask it to explain whatever you do not understand. You are responsible for what you send.

## What happens next

1. After some minutes your pull request shows green ticks or a red cross. A red cross is normal: open it, copy the message into Claude or ask in a comment.
2. Somebody looks at it and writes to you.
3. It is accepted, and some minutes later it is in the live game for everyone.

## Please never send

Passwords or keys, phone numbers, private names or faces, anything from another game, or pictures, music and voices without a licence that allows sharing.

Next: [all rules](../CONTRIBUTING.md), [how to add missions, shops and vehicles](EXTENDING.md).
