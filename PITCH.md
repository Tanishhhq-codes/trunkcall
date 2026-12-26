# ROVA: the pitch

**ROVA doesn't just answer questions. It calls the real world for you, in your language, and comes back with verified answers.**

Track: Stop Procrastinating ("an agent that gets everyday tasks done for you").

## The problem
Most neighbourhood shops, mechanics and clinics in India do not list prices online. The only way to compare is to phone them one by one, ask the same questions, and remember who said what. So people put it off, or take the first price.

## What ROVA does
1. You say one sentence: "1TB SSD chahiye, Meerut mein best price dhundho."
2. It finds real nearby shops with ratings, distance and numbers.
3. You approve who gets called and see the exact first line.
4. It asks each shop in Hindi, Hinglish or English, and says it is an AI.
5. You get one table and one recommendation, with the shop's own words beside every answer.
6. It remembers quotes and turns promises into reminders.

## Why it is different
- **Chatbots answer from the web. These prices are not on the web.** ROVA goes and asks.
- **It proves its answers.** The model reads the call, but code decides what counts. No matching quote, no confirmed answer.
- **It only works in India's real language.** Shopkeepers say "saadhe paanch hazaar", not "5,500". That is why it is built on Sarvam.

## Sarvam products
| Product | Job |
|---|---|
| Saaras v4 | Hears requests in mixed Hindi and English |
| Sarvam 105B | Plans the questions, reads each call, writes the next reply |
| Bulbul v4 | ROVA's voice |
| Voice Agents | Places the real calls |

## Measured, not claimed
- 20 of 21 test requests and shop replies read correctly on the first try with the live AI (`npm run eval`, 23 Dec 2026).
- 46 of 48 shops in four test searches came back with a phone number.
- 107 automated tests on the rules.

## 60-second demo video
| Time | Show | Say |
|---|---|---|
| 0-8 s | A phone, a list of shops | "Want the best price on an SSD in Meerut? Start calling." |
| 8-18 s | Speak the request into ROVA | "Or say it once." |
| 18-28 s | Real shops appear, approve card | "It finds real shops. Nothing dials until I approve." |
| 28-45 s | The call, audio on, captions filling in | Let the conversation play. |
| 45-55 s | The table and the yellow Best pick | "Every price has the shop's own words next to it." |
| 55-60 s | Footer wordmark | "Say it once. ROVA calls everyone." |

Use a real call to your own phone if Voice Agents is set up. If not, show a practice call and say that it is one.

## Questions judges may ask
- **Is it legal to auto-call shops?** It makes one honest, user-approved call per shop, in daytime, and says it is an AI. At scale it must follow TRAI's rules for automated calls.
- **What if the AI mishears?** The quote is shown next to the answer, unclear prices are marked Maybe, and you can correct them.
- **How would it make money?** A small fee per request, or a plan for small businesses that phone suppliers every day.
- **What is next?** Accounts that sync, and more languages.
