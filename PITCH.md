# trunkcall: the pitch

**Place one call. We'll make the rest.**

trunkcall is the AI that makes your phone calls for you. Built for how people actually talk on the phone, and every answer shows their own words.

Track: Stop Procrastinating ("an agent that gets everyday tasks done for you").

## The problem
Most neighbourhood shops, mechanics and clinics in India do not list prices online. The only way to compare is to phone them one by one, ask the same questions, and remember who said what. So people put it off, or take the first price.

## What trunkcall does
1. You say one sentence: "1TB SSD chahiye, best price dhundho."
2. It finds who to call, with ratings, distance and numbers.
3. You approve who gets called and see the exact first line.
4. It asks each shop in Hindi, Hinglish or English, and says it is an AI.
5. You get a call slip for each shop and one recommendation, with the shop's own words behind every answer.
6. It remembers quotes and turns promises into reminders.

It also passes on short messages: "Call Mom and tell her I'll be late." You prove your own number first, you approve the words, and a no ends the call.

Anyone can try it without signing up, from any country: https://trunkcall-ten.vercel.app

## What matters about it
- **It handles the way shops talk.** Shopkeepers say "saadhe paanch hazaar", not "5,500", and ask "kitne piece?" halfway through.
- **It shows its proof.** The model reads the call, code checks the quote was really said, and Prism judges how firm it was. No matching quote, no answer.
- **It never buys or pays,** and it calls only after you approve. The server refuses to dial without a saved approval.
- **Its rules are tested, not promised.** A test visits every state of the call flow (201,698 of them with two calls at once). [docs/PROOFS.md](docs/PROOFS.md) also says what is not proven.

## Sarvam products
| Product | Job |
|---|---|
| Saaras v4 | Hears requests in mixed Hindi and English, and nine more languages on practice calls |
| Prism | Second opinion on whether an answer was firm or vague |
| Mayura | Carries practice calls into nine more languages and back |
| Sarvam 105B | Plans the questions, reads each call, writes the next reply |
| Bulbul v4 | The voice on practice and sample calls |
| Voice Agents | Places the real calls (tested on personal phones and informally on local businesses, some of which were confused or got angry) |

## Measured
- Reading 106 Hindi, Hinglish and English replies not used for tuning (27 Dec 2026, typed text): 72 fully correct, 67.9% (95% interval 58.5% to 76.0%). It was 63 the day before.
- False confirmations: 0 of 79, so probably under about 3.8%. It was 1 the day before. Most misses were correct answers left as "Maybe".
- 46 of 48 shops in four test searches came back with a phone number (23 Dec 2026).
- Automated tests on the rules: `npm test`.

## Roadmap
Not built yet, and not shown as working anywhere.
- **Bookings,** only after an explicit yes to the exact time and price.
- **Open-ended calls to other people,** without a fixed list of questions. Practice calls to your own phone from an AI app are open-ended already.

## 60-second demo video
| Time | Show | Say |
|---|---|---|
| 0-8 s | A phone, a list of shops | "Want the best price on an SSD? Start calling." |
| 8-18 s | Speak the request into trunkcall | "Or place one call." |
| 18-28 s | Shops appear, approval card | "It finds the shops. Nothing dials until I approve." |
| 28-45 s | The switchboard, audio on, captions filling in | Let the conversation play. |
| 45-55 s | The call slips; tap a price | "Every price has the shop's own words behind it." |
| 55-60 s | Footer wordmark | "Place one call. We'll make the rest." |

Use a real call to your own phone if Voice Agents is set up. If not, show a practice call and say that it is one.

## Questions judges may ask
- **Doesn't Google already do this?** Google has a similar feature in the US. trunkcall is built for how Indian shops actually talk, and every answer shows the shopkeeper's own words.
- **Is it legal to auto-call shops?** It makes one honest, user-approved call per shop, in daytime, and says it is an AI. At scale it must follow TRAI's rules for automated calls.
- **What if the AI mishears?** The quote is shown next to the answer, unclear prices are marked Maybe, and you can correct them.
- **How would it make money?** A small fee per request, or a plan for small businesses that phone suppliers every day.
- **What is next?** Calls to shops that agreed to be tested, then bookings with an explicit yes, then accounts that sync.
