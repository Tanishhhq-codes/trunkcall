# trunkcall: place one call, we’ll make the rest

trunkcall is an AI that makes your phone calls for you. Say what you need in Hindi, Hinglish or English, approve the calls, and see what each place said, in their own words.

**This is a prototype.** See [what is not proven yet](#not-proven-yet).

**Try it: https://trunkcall-ten.vercel.app** No sign-up.

## What it does
- **Shops:** "1TB SSD chahiye, ₹6,000 ke andar, Jaipur mein." It finds shops, asks each one, compares the answers and remembers them. "Call later" becomes a follow-up.
- **People:** "Call Mom and tell her I'll be late." Only contacts you added, only the words you approved.
- **Try it by voice:** `#/try` has a phone on the page. Say what to ask, pick up, and talk: it listens after each question and hears when you stop. The keyboard turns the same call into a chat.
- **Try it on your own phone:** where the owner has turned this on, open a line on the same page, prove your number, and trunkcall rings you as if you were the shop. Up to four people can join one line by link or QR code, and their answers are compared.

Searching, practising and comparing work from any country. Real calls ring Indian numbers only, and need the server owner's calling code.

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

## Built with Sarvam
| Product | Job |
|---|---|
| Sarvam 105B | Plans the questions and reads each conversation |
| Voice Agents | Places the real calls |
| Saaras v4 | Speech to text |
| Bulbul v4 | The voice in practice and sample calls |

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
| `npm run latency` | Time per practice turn. About ₹14. |

To host it: `npx vercel deploy --prod`. Vercel runs several copies of the server, so add an Upstash Redis database for limits that hold across them, and do not turn on real calls there without it.

## Measured
One run on 26 Dec 2026 on 106 written Hindi, Hinglish and English replies that were not used to tune the rules (they were written separately, not blind). These are typed text, so speech recognition is not included.

| | Read correctly | 95% interval |
|---|---|---|
| All replies | 63 of 106 (59.4%) | 49.9% to 68.3% |
| Shop replies | 50 of 78 (64.1%) | 53.0% to 73.9% |
| Personal message replies | 13 of 28 (46.4%) | 29.5% to 64.2% |
| Hinglish | 24 of 40 (60.0%) | 44.6% to 73.7% |
| Hindi | 21 of 33 (63.6%) | 46.6% to 77.8% |
| English | 18 of 33 (54.5%) | 38.0% to 70.2% |

- **False confirmations: 1 of 79 (1.3%, interval 0.2% to 6.8%).** A Hindi "I cannot promise delivery" was marked as a confirmed no.
- Most misses are a correct value shown as "Maybe": the rules prefer doubt to a wrong confirmation.
- Time per phone turn is not measured yet.

## Not proven yet
- “Try it” lines are tested with the phone and text services faked. No real call has been placed through one yet.
- No shop has been called. Real calls have only gone to the developer's own phone.
- No personal call has been placed to a real phone.
- Once a call starts, what the agent says follows its instructions. Our code cannot stop it mid-sentence.
- Nothing syncs: your data stays in one browser.

## Roadmap
Not built yet.
- **Bookings,** only after you say yes to the exact time and price.
- **Open-ended conversations,** without a fixed list of questions.

Shop data © Google, or © OpenStreetMap contributors. Automated calls are regulated in India: check the current TRAI rules before calling at scale.
