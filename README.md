<img src="docs/home.jpg" alt="The trunkcall home page: a large marigold on dark blue, and the words Place one call. We'll make the rest." width="100%">

# trunkcall

**The AI that makes your phone calls for you.** Say what you need once and approve who gets called. trunkcall rings them, asks your questions in Hindi, Hinglish or English, and shows you what they said, in their own words.

**[Try it live](https://trunkcall-ten.vercel.app/#/try)** · [Use it from Claude, Codex or Cursor](#use-it-from-your-ai-app) · [The pitch](PITCH.md) · [What is proven](docs/PROOFS.md)

*A working prototype for the Sarvam Year-End Hackathon. Track: Stop Procrastinating.*

## The problem
Most small shops, mechanics and clinics in India don't put prices online. To compare, you ring them one by one, ask the same questions, and remember who said what. So people put it off, or take the first price.

## How it works
1. **You say it once.** "1TB SSD chahiye, ₹6,000 ke andar."
2. **It finds who to call,** with phone numbers and ratings.
3. **You approve** the number and the exact first sentence. Nothing rings before that.
4. **It makes the call.** It says it is an AI and who it is calling for, then asks.
5. **You get a slip.** Clear answers are stamped PAKKA, vague ones MAYBE. Only a shop with every answer confirmed can be the best pick.

It passes on messages to people too: "Call Mom and ask what's for dinner."

![A result. The best pick is ₹5,500. A shop that said ₹5,200 is not picked, because it did not confirm availability and warranty.](docs/result.jpg)
*Sample data. The ₹5,200 shop is cheaper but never confirmed stock or warranty, so it is not recommended.*

## Try it
![The Try it page. In the chat on the phone, someone asks which of three bike shops is best, and it answers from the ratings and distance.](docs/try-it.jpg)
*Sample shops and a sample reply.*

| On the [Try it](https://trunkcall-ten.vercel.app/#/try) page | What happens |
|---|---|
| **Practise a call** (start here) | You play the shopkeeper in the browser. No phone rings. Works from any country. |
| **Call my phone** | Your own phone rings and you play the shopkeeper. |
| **Call a friend or family** | It passes on a short message, if they agree to hear it. |
| **Call a business** | It finds shops near you and rings the one you pick. |

You can hear six voices and choose the one practice calls use. There is no account to make. Real calls ring Indian numbers only, from 10 am to 11 pm India time. Before your first one you prove your own number with a [free Telegram code](docs/TELEGRAM.md). Each person gets up to five calls a day.

## Use it from your AI app
![The MCP page: Give your AI a phone. Pick Claude Code, Codex, Cursor or any other app. Claude Code is picked, with one command to copy.](docs/mcp.jpg)

trunkcall is also a public MCP server, with five tools: `find_businesses`, `call_business`, `call_person`, `call_me` and `get_call`. Your AI prepares the call, and you approve the number and the words.

```
https://trunkcall-ten.vercel.app/mcp
```

In Claude Code, one command adds the server and a small elephant that sleeps above your prompt and wakes up during a call:

```
claude plugin install trunkcall-elephant --marketplace Tanishhhq-codes/trunkcall
```

Steps for each app are on the [MCP page](https://trunkcall-ten.vercel.app/#/mcp). Details are in [docs/MCP.md](docs/MCP.md).

## What makes it trustworthy
- **It shows its proof.** The language model can suggest an answer, but code checks that the quote was really said and supports the value. No matching quote, no answer.
- **It prefers doubt to a wrong answer.** A range, a guess or "I'll confirm tomorrow" becomes MAYBE.
- **You stay in control.** The server refuses to dial without a saved approval of that number and those words. There is no code that books, orders or pays.
- **It is honest on the phone.** The first sentence says it is an AI. Someone who asks not to be called is blocked.
- **It is hard to misuse.** Callers prove their number, visitors' messages are screened for abuse, and one number can be rung five times a day at most.

## Built on Sarvam
| Product | Job in trunkcall |
|---|---|
| **Voice Agents** | Places the real calls and holds the conversation |
| **Saaras v4** | Turns speech into text, including mixed Hindi and English |
| **Sarvam 105B** | Plans the questions, reads each reply and answers in the chat |
| **Prism** | Second opinion: did they firmly mean it? Also screens visitors' calls for abuse |
| **Mayura** | Carries practice calls into nine more languages and back |
| **Bulbul v4** | The voice in practice and sample calls, six to choose from |

```mermaid
flowchart LR
  A["You say what you need"] --> B["Saaras v4 + 105B<br/>plan the questions"]
  B --> C["Google Places<br/>finds who to call"]
  C --> D{"You approve?"}
  D -- no --> X["Nothing rings"]
  D -- yes --> E["Voice Agents<br/>makes the call"]
  E --> F["105B suggests<br/>answer + quote"]
  F --> G["Code checks the quote<br/>Prism scores how firm"]
  G --> H["PAKKA or MAYBE"]
```

The site is React and Vite with an Express server, hosted on Vercel, with Upstash Redis for approvals and limits. Up to four calls run at once, which is Sarvam's limit on our plan. On the site, anyone else waits for a free line.

## Where it stands
**Measured**

| | Result | 95% interval |
|---|---|---|
| Replies read fully right | **72 of 106 (67.9%)** | 58.5% to 76.0% |
| Wrongly confirmed | **0 of 79** | up to about 3.8% |

This was one run on 27 Dec 2026, on written Hindi, Hinglish and English replies. We did not tune on them, but we did not write them blind either, and typed text leaves out speech recognition errors. Most misses were correct answers shown as MAYBE.

625 automated tests pass. They include visiting every state of a small model of the call flow: 201,698 states with two calls at once.

**Real calls so far.** Short ones to personal phones, and informal calls to local businesses that were not told beforehand. Some of those businesses did not understand the call, some were confused and some got angry. One personal call was placed from Claude Code through the MCP server on 29 Dec 2026. She answered the question, and it came back in her own words.

**Known problems**
- Calls to real shops do not work reliably yet. We have not measured how often they give a usable answer.
- On that call she spoke before the message was finished, and the agent ended the call without saying the rest. The report now says which part was left out, and the agent now has instructions to say the unheard part before it ends. That worked in typed tests. It has not been tried on a real call yet.
- Sarvam's agent does the talking. It follows our instructions, but our code cannot stop it mid-sentence.
- The queue for a free line is tested with stand-ins, not with four real calls.
- Native speakers have not checked the nine extra practice languages.
- Automated calls are regulated in India. TRAI's rules must be checked before calling at scale.

**Cost.** About ₹8 to ₹9 for a two-minute call, worked out from Sarvam's published rates.

**Next:** calls with shops that agree to be tested, then bookings, only after you say yes to the exact time and price.

## Run it yourself
Needs Node 22.12 or newer and a Sarvam API key.

```
git clone https://github.com/Tanishhhq-codes/trunkcall.git
cd trunkcall
npm install
npm run setup    # creates .env and lists what is missing
npm run check    # tests your keys, under ₹1, no phone call
npm run build
npm start        # http://localhost:8790
```

Practice calls work with only the Sarvam key. Real calls need the setup in [AGENT_PROMPT.md](AGENT_PROMPT.md).

| Where | What |
|---|---|
| `shared/` | The rules: call flow, checking answers, ranking, money |
| `server/` | Sarvam, shop search, approvals, limits, calling and the MCP server |
| `src/` | The website |
| `plugin/` | The Claude Code plugin with the elephant |
| `tests/` | Run with `npm test`. Free, and no phone rings |
| [.env.example](.env.example) | Every setting, explained |
| [docs/PROOFS.md](docs/PROOFS.md) | Each safety rule, its test, and what is not proven |

<details>
<summary>More checks, public calling and hosting</summary>

| Command | What it checks |
|---|---|
| `npx tsx scripts/shots.ts` and `scripts/journeys.ts` | The app in a browser, with outside services faked. Free. |
| `npm run eval -- --set heldout` | Accuracy with the real AI. About ₹16. |
| `npx tsx scripts/tongues.ts` | The nine extra languages, spoken and heard. A few rupees. |
| `npm run latency` | Time per practice turn. About ₹14. |

**Public calling** is off by default. It needs the Voice Agents settings and Upstash Redis, then `PUBLIC_CALLS=open`, and a Telegram bot (`npm run telegram -- https://your-site`) or Twilio Verify to check callers. Calling people also needs the second agent. `CALLS_PER_DAY` limits the whole site (on Vercel, set `LIMITS=on` to always apply it), and `CALL_LINES` how many calls run at once.

**Hosting:** `npx vercel deploy --prod`. Vercel runs several copies of the server, so do not turn on real calls there without Upstash Redis.

**Ranking:** `0.6 × cheapest/price + 0.25 × rating/5 + 0.15 × nearness`, with ratings adjusted for the number of reviews.

</details>

## License
Copyright © 2026 Tanishiq Jaiswal. All rights reserved. The code is public so it can be read and judged. The Claude Code plugin may be installed and used under [its own license](plugin/LICENSE).

Shop data © Google, or © OpenStreetMap contributors.
