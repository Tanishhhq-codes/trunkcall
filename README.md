# trunkcall: place one call, we’ll make the rest

**An AI that makes your phone calls for you.** Say what you need once. Approve who gets called. It asks, listens, and brings back what each person said, in their own words.

**Try it: https://trunkcall-ten.vercel.app** No sign-up. Open **Try it**, pick up the phone on the page, and play the shop.

*A prototype, built for the Sarvam Year-End Hackathon, track Stop Procrastinating. See [what is not proven yet](#not-proven-yet).*

## Why
Most small shops, mechanics and clinics in India don't put prices online. You have to ring them one by one, ask the same things, and remember who said what. So people put it off, or take the first price.

## One call, start to finish
1. **You say it once.** "1TB SSD chahiye, ₹6,000 ke andar, Jaipur mein."
2. **It finds who to call,** with numbers, ratings and distance.
3. **You approve** each number and see the exact first sentence.
4. **It asks,** and says it is an AI. A shopkeeper can say "saadhe paanch hazaar", change the price, or ask a question back.
5. **You get a slip.** Every answer has their own words behind it. Clear answers are stamped PAKKA, vague ones MAYBE, and only PAKKA prices are compared.

It also rings people: "Call Mom and tell her I'll be late." Only the words you approved, and a no ends the call.

## Built with Sarvam
| Product | Job |
|---|---|
| Saaras v4 | Hears you and the other side |
| Sarvam 105B | Works out what to ask and reads each reply |
| Prism | Gives a second opinion: did they firmly mean it? |
| Mayura | Carries practice calls into nine more languages and back |
| Bulbul v4 | The voice in practice and sample calls, six to choose from |
| Voice Agents | Places the real calls |

**How an answer gets its stamp.** 105B proposes an answer and a quote. Code checks that the quote was really said and supports the value. Prism then scores how firmly they meant it: a low score takes the stamp away, a very high one can give it. Neither can add an answer.

## Languages
- **Practice calls:** Hindi, Hinglish, English, Tamil, Bengali, Marathi, Telugu, Gujarati, Kannada, Malayalam, Punjabi and Odia.
- **Real calls:** Hindi, Hinglish and English.

The nine newer languages passed a spoken round trip on 27 Dec 2026: 27 of 27 simple replies were translated, spoken, heard and read correctly. That is three replies each, in a computer voice. Native speakers have not checked them yet.

Finding shops, practising and comparing work from any country. Real calls ring Indian numbers only, and need the server owner's calling code.

## Rules it keeps
Checked in code. [docs/PROOFS.md](docs/PROOFS.md) gives the tests and says what is not proven.
- No call without your approval of that number and those words.
- The first sentence says it is an AI, and for whom.
- An answer is "confirmed" only if the other person's own words support it. Otherwise it is "Maybe" and is never recommended.
- On a “Try it” line, a phone rings only after its owner enters a code texted to it, agrees, and taps the button. Two calls a day per number, four at once.
- Anyone who says not to call is never rung again.
- It never books, orders or pays.
- Calls only from 10 am to 7 pm India time, with a daily limit. “Try it” calls, which people place to their own phone, run until 10 pm.

The best pick is `0.6 × cheapest/price + 0.25 × rating/5 + 0.15 × nearness`, from confirmed answers only.

## The look
Everything is drawn in the browser, with no image files: the marigold field (`src/scenes/Field.tsx`), the dotted herd in the footer (`Herd.tsx`) and the ASCII elephant and voice ball (`Ascii.tsx`). They pause off screen and stay still for people who ask for less motion.

## Run it
Needs Node 22.12 or newer.

    git clone https://github.com/Tanishhhq-codes/trunkcall.git
    cd trunkcall
    npm install
    npm run setup    # creates .env and lists what is missing
    npm run check    # tests your keys, under ₹1, no phone call
    npm run build && npm start    # http://localhost:8790

For real phone calls, follow [AGENT_PROMPT.md](AGENT_PROMPT.md).

### Let visitors try it on their own phones
Off by default. Set `TRY_CALLS_PER_DAY`, then choose how numbers are checked:
- **On your own computer:** put your test numbers in `CALL_ONLY`. No codes are sent.
- **For the public:** add the three `TWILIO_` settings (Twilio Verify). On Vercel you also need Upstash Redis. Leave `CALL_ONLY` empty, or only those numbers can be rung.

These calls also count towards `CALLS_PER_DAY`, so raise that too. A two-minute call costs about ₹9 with GST. Sarvam's pay-as-you-go plan carries four calls at once.

| Command | What it checks |
|---|---|
| `npm test` | The rules. Free. |
| `npx tsx scripts/shots.ts` and `scripts/journeys.ts` | The app in a browser, with outside services faked. Free. |
| `npm run eval -- --set heldout` | Accuracy with the real AI. About ₹16. |
| `npx tsx scripts/tongues.ts` | The nine newer languages, spoken and heard. A few rupees. |
| `npm run latency` | Time per practice turn. About ₹14. |

To host it: `npx vercel deploy --prod`. Vercel runs several copies of the server, so add an Upstash Redis database for limits that hold across them, and do not turn on real calls there without it.

## Measured
106 written Hindi, Hinglish and English replies, run on 27 Dec 2026. They were not used to tune anything, but they were not written blind either. This is typed text, so speech recognition is not included. The 26 Dec column is the same test before Prism and other changes.

| | 26 Dec | 27 Dec | 95% interval |
|---|---|---|---|
| All replies read fully right | 63 of 106 (59.4%) | **72 of 106 (67.9%)** | 58.5% to 76.0% |
| Shop replies | 50 of 78 | 54 of 78 (69.2%) | 58.3% to 78.4% |
| Personal message replies | 13 of 28 | 18 of 28 (64.3%) | 45.8% to 79.3% |
| Hinglish | 24 of 40 | 26 of 40 (65.0%) | 49.5% to 77.9% |
| Hindi | 21 of 33 | 26 of 33 (78.8%) | 62.2% to 89.3% |
| English | 18 of 33 | 20 of 33 (60.6%) | 43.7% to 75.3% |
| **Wrongly confirmed** | 1 of 79 | **0 of 79** | up to about 3.8% |

- The intervals overlap, so the gain could partly be chance.
- Most misses are a correct value shown as "Maybe": it prefers doubt to a wrong confirmation.
- Time per phone turn is not measured yet.

## Not proven yet
- “Try it” lines are tested with the phone and text services faked. No real call has been placed through one yet.
- No shop has been called. The only real calls so far went to the developer's own phone and to one friend who agreed.
- Once a call starts, what the agent says follows its instructions. Our code cannot stop it mid-sentence.
- Nothing syncs: your data stays in one browser.

## Roadmap
Not built yet.
- **Bookings,** only after you say yes to the exact time and price.
- **Open-ended conversations,** without a fixed list of questions.

Shop data © Google, or © OpenStreetMap contributors. Automated calls are regulated in India: check the current TRAI rules before calling at scale.
