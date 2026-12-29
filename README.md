<img src="public/og.png" alt="trunkcall: Place one call. We'll make the rest." width="100%">

# trunkcall

**The AI that makes your phone calls for you.** Say what you need once and approve who gets called. trunkcall rings them, asks your questions in Hindi, Hinglish or English, and shows you what each person said, with their own words as proof.

**[Try it live](https://trunkcall-ten.vercel.app/#/try)** (no sign-up) · [The pitch](PITCH.md) · [What is proven](docs/PROOFS.md)

*Working prototype for the Sarvam Year-End Hackathon. Track: Stop Procrastinating.*

## The problem
Most small shops, mechanics and clinics in India don't put prices online. To compare, you ring them one by one, ask the same questions, and remember who said what. So people put it off, or take the first price.

## What trunkcall does
1. **You say it once.** "1TB SSD chahiye, ₹6,000 ke andar."
2. **It finds who to call,** with phone numbers, ratings and distance.
3. **You approve** the number and see the exact first sentence.
4. **It makes the call.** It says it is an AI, then asks. It is built for "saadhe paanch hazaar", a changed price, or a question back.
5. **You get a slip.** Clear answers are stamped PAKKA, vague ones MAYBE. Only shops with every answer confirmed can be the best pick.

It calls people too: "Call Mom and tell her I'll be late."

![A result: the best pick is ₹5,500. A cheaper ₹5,200 shop is not picked because it did not confirm availability and warranty.](docs/result.png)
*Sample data. The ₹5,200 shop is cheaper, but it never confirmed stock or warranty, so trunkcall does not recommend it.*

## Try it in two minutes
Open **[Try it](https://trunkcall-ten.vercel.app/#/try)** and choose:

| Choice | What happens |
|---|---|
| **Practise a call** (start here) | You play the shopkeeper in the browser. No phone rings. Works from any country, in 12 languages. |
| **Call my phone** | Your own phone rings and you play the shopkeeper. |
| **Call a friend or family** | It passes on a short message, if they agree to hear it. |
| **Call a business** | It finds shops near you and rings the one you pick. |

Real calls ring Indian numbers only, from 10 am to 7 pm India time. The whole site shares **5 real calls a day** to control cost. To ring yourself or someone you know, you first prove your own number with a [free Telegram code](#why-telegram).

![The Try it page, with a phone offering four choices](docs/try-it.png)

## Why it is different
- **It shows its proof.** The language model can suggest an answer, but code checks that the quote was really said and supports the value. No matching quote, no answer.
- **It prefers doubt to a wrong answer.** In our test of 106 replies 79 could have led to a wrong confirmation, and none did.
- **You stay in control.** The server refuses to dial without your approval of that number and those words. trunkcall has no way to book, order or pay.
- **It is honest on the phone.** The first sentence says it is an AI and who it is calling for. Anyone who asks not to be called is never rung again.

## Built on Sarvam
Six Sarvam products, each with one job:

| Product | Job in trunkcall |
|---|---|
| **Voice Agents** | Places the real calls and holds the conversation |
| **Saaras v4** | Turns speech into text, including mixed Hindi and English |
| **Sarvam 105B** | Plans the questions and reads each reply |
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

## Why Telegram
trunkcall lets a visitor ring another person without signing up. Without a check, anyone could type someone else's number as their own and use the AI to prank or bother people. So before it rings **your own phone** or **a friend or family member**, you prove your number is yours through our bot, [@Trunkcallbot](https://t.me/Trunkcallbot).

**How it works**
1. You approve the call on the site and enter your number.
2. The site opens the bot. You tap **Share my number**.
3. The bot replies with a 6 digit code, which works once and lasts 10 minutes.
4. You type the code on the site, and the call is placed. While the page stays open, you need no second code that day.

**Why Telegram and not a text message**
- **It is free.** Text message codes cost money each time. A free prototype open to everyone would pay for every attempt, including abuse.
- **The number is hard to fake.** Telegram marks a shared contact with the account it belongs to. The bot accepts only your own contact, so forwarding a friend's contact card does not work.
- **No sign-up on trunkcall.** You use the Telegram account you already have.

**What protects it**
- The site believes a message only if it carries a secret that Telegram sends with it.
- Five wrong tries cancel a code, and a number can get five codes a day.
- A proven number can place five calls a day, even from different devices.
- The server keeps only a scrambled form of your number, for up to two days. Telegram keeps its own records.

**What it does not do:** it does not place calls, carry the conversation or read your other chats. Sarvam does the calling. Practice calls and calls to shops do not need Telegram. The limit is that you need a Telegram account on an Indian number. The code also supports text messages through Twilio, for anyone who prefers to pay for them.

The code is in [server/telegram.ts](server/telegram.ts), with tests in [tests/open.test.ts](tests/open.test.ts).

## Use it from Claude or Codex
trunkcall is also an MCP server, so an AI app can call a business, a friend or your own phone for you. Anyone can connect it at https://trunkcall-ten.vercel.app/#/mcp by proving their own number, and nothing rings until you say yes to the number and the words. [How it works](docs/MCP.md).

## Who it is for, and the business
- **Now, people:** anyone comparing prices, stock or timings across local shops.
- **Next, small businesses** that ring several suppliers every day for rates and stock. They have the same problem, more often.

| | |
|---|---|
| **What we sell** | Time saved, and answers you can check |
| **How we would charge** | A small fee per request for people, a monthly plan for businesses |
| **Cost today** | About ₹9 for a two-minute call, with GST |

The prices we would charge are not set, and we have no paying customers yet.

## Measured, not promised
106 written Hindi, Hinglish and English replies, run on 27 Dec 2026:

| | Result | 95% interval |
|---|---|---|
| Replies read fully right | **72 of 106 (67.9%)** | 58.5% to 76.0% |
| Wrongly confirmed | **0 of 79** | up to about 3.8% |

- Most misses were a correct answer shown as MAYBE.
- We did not tune on these replies, but we did not write them blind either. They are typed text, so speech recognition errors are not included.
- The nine extra practice languages passed 27 of 27 simple spoken round trips, in a computer voice. Native speakers have not checked them.
- 584 automated tests pass. They include visiting every state of a small model of the call flow: 201,698 states with two calls at once.

## Not proven yet
- We have not tested a call with a real shop. The real calls we know of were a few short ones to personal phones.
- Sarvam's agent does the talking. It follows our instructions, but our code cannot stop it mid-sentence.
- The time it takes to reply on a real phone call has not been measured.
- Automated calls are regulated in India. TRAI's rules must be checked before calling at scale.

## What comes next
1. Calls to shops that agree to be tested.
2. Bookings, only after you say yes to the exact time and price.
3. Accounts, so your requests are not kept in one browser.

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

React and Vite in front, Express behind, hosted on Vercel with Upstash Redis for shared limits.

| Where | What |
|---|---|
| `shared/` | The rules: call flow, checking answers, ranking, money |
| `server/` | Sarvam, shop search, approvals, limits and calling |
| `src/` | The website |
| `tests/` | Run with `npm test`. Free, and no phone rings |
| [.env.example](.env.example) | Every setting, explained |
| [AGENT_PROMPT.md](AGENT_PROMPT.md) | Setting up real calls and voices |
| [docs/MCP.md](docs/MCP.md) | Using trunkcall from Claude, Codex and other AI apps |
| [docs/PROOFS.md](docs/PROOFS.md) | Each safety rule, its test, and what is not proven |

<details>
<summary>More checks, public calling and hosting</summary>

| Command | What it checks |
|---|---|
| `npx tsx scripts/shots.ts` and `scripts/journeys.ts` | The app in a browser, with outside services faked. Free. |
| `npm run eval -- --set heldout` | Accuracy with the real AI. About ₹16. |
| `npx tsx scripts/tongues.ts` | The nine extra languages, spoken and heard. A few rupees. |
| `npm run latency` | Time per practice turn. About ₹14. |

**Public calling** is off by default. It needs the Voice Agents settings and Upstash Redis, then `PUBLIC_CALLS=open`. Calling people, or a visitor's own phone, also needs the second agent and a Telegram bot (`npm run telegram -- https://your-site`) or Twilio Verify. Each visitor gets five calls a day and each number can be rung five times a day, within `CALLS_PER_DAY`.

**Hosting:** `npx vercel deploy --prod`. Vercel runs several copies of the server, so do not turn on real calls there without Upstash Redis.

**Ranking:** `0.6 × cheapest/price + 0.25 × rating/5 + 0.15 × nearness`, with ratings adjusted for the number of reviews.

</details>

Shop data © Google, or © OpenStreetMap contributors.
