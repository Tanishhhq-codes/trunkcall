# trunkcall: place one call, we’ll make the rest

trunkcall is an AI that makes your phone calls for you. Say what you need in Hindi, Hinglish or English, approve the calls, and see what each place said, in their own words.

**Try it: https://trunkcall-ten.vercel.app** No sign-up.

## What it does
- **Shops:** "1TB SSD chahiye, ₹6,000 ke andar, Jaipur mein." It finds shops, asks each one, compares the answers and remembers them. "Call later" becomes a follow-up.
- **People:** "Call Mom and tell her I'll be late." Only contacts you added, only the words you approved.
- **Practice:** no phone needed. You answer as the shop or the person.

Searching, practising and comparing work from any country. Real calls ring Indian numbers only, and need the server owner's calling code.

## Rules it keeps
Checked in code. [docs/PROOFS.md](docs/PROOFS.md) gives the tests and says what is not proven.
- No call without your approval of that number and those words.
- The first sentence says it is an AI, and for whom.
- An answer is "confirmed" only if the other person's own words support it. Otherwise it is "Maybe" and is never recommended.
- Anyone who says not to call is never rung again.
- It never books, orders or pays.
- Calls only from 10 am to 7 pm India time, with a daily limit.

The best pick is `0.6 × cheapest/price + 0.25 × rating/5 + 0.15 × nearness`, from confirmed answers only.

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

| Command | What it checks |
|---|---|
| `npm test` | The rules. Free. |
| `npx tsx scripts/shots.ts` and `scripts/journeys.ts` | The app in a browser, with outside services faked. Free. |
| `npm run eval -- --set heldout` | Accuracy with the real AI. About ₹16. |
| `npm run latency` | Time per practice turn. About ₹14. |

To host it: `npx vercel deploy --prod`. Vercel runs several copies of the server, so add an Upstash Redis database for limits that hold across them, and do not turn on real calls there without it.

## Measured
@@MEASURED@@

## Not proven yet
- No shop has been called. Real calls have only gone to the developer's own phone.
- No personal call has been placed to a real phone.
- Once a call starts, what the agent says follows its instructions. Our code cannot stop it mid-sentence.
- Nothing syncs: your data stays in one browser.

## Roadmap
Not built yet.
- **Bookings,** only after you say yes to the exact time and price.
- **Open-ended conversations,** without a fixed list of questions.

Shop data © Google, or © OpenStreetMap contributors. Automated calls are regulated in India: check the current TRAI rules before calling at scale.
