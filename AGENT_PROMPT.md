# The calling agent

Real calls are made by an agent you create once in the Sarvam Voice Agents dashboard. trunkcall gives it the shop, the questions and the opening line for each call.

## Set it up
Menu names are from Sarvam's docs, read on 23 Dec 2026.

### 1. Verify your identity and get a number
**Deploy → Phone Numbers → Add Connection → Rent from Sarvam**. Choose Individual or Corporate and complete the KYC. Once it is approved, buy one number. Sarvam's pricing page says ₹59 for 30 days; check the price shown before you buy. The number is released if your credit cannot cover the renewal.

### 2. Build the agent
Open https://indus.sarvam.ai/samvaad/build/my-agents.
- **Variables tab, input variables:** `customer`, `item` and `questions`, all visible to the AI. trunkcall fills them for each call. Give them default values so you can test: `Asha`, `1TB SSD`, and `1. Price: final price kitna hoga  2. Available: stock mein hai kya  3. Warranty: warranty kitni hai`.
- **Instructions tab, system prompt:** paste the text at the end of this file. If `{{customer}}` does not turn into a variable, delete it, type `@` and pick the variable. Do this for all three.
- **Instructions tab, greeting:** `नमस्ते, मैं Trunk Call app से एक AI assistant बोल रहा हूँ, एक customer की तरफ़ से।` trunkcall replaces it with its own opening line on real calls.
- **Speakers & voice:** a conversational voice. `kabir_hi_conversational` matches practice calls.
- **Settings tab:**
  - Starting language Hindi. Switch language during call on, with Hindi and English allowed.
  - Let callers interrupt: on.
  - Nudge quiet callers: two nudges, then Hang up after unanswered nudges.
  - Max call length: 3 minutes.
  - Voicemail: on, with no message.

### 3. Try it in the browser
Open **test agent** and answer as a shopkeeper. Ask "kitne piece chahiye?", say "5500 plus GST", and interrupt it. It should never invent an answer or agree to buy.

### 4. Save a version
Commit the agent and note its version number, a whole number such as 1. The docs do not say whether a draft can place calls through the API, so use a committed version.

### 5. Fill in `.env`
| Setting | Where it is |
|---|---|
| `SARVAM_AGENT_KEY` | Settings → API Key. This may differ from `SARVAM_API_KEY`. |
| `SARVAM_ORG_ID`, `SARVAM_WORKSPACE_ID` | The dashboard address bar, or Settings |
| `SARVAM_APP_ID` | The agent's ··· menu → Copy agent ID |
| `SARVAM_APP_VERSION` | The version number from step 4 |
| `SARVAM_CONNECTION_ID` | Deploy → Phone Numbers → View details → Connection ID |
| `SARVAM_AGENT_PHONE` | The rented number, starting with +91 |
| `CALL_ONLY` | Your own mobile number, so nobody else can be called while you test |

### 6. Make one test call
1. Run `npm run setup` to see what is missing, then `npm run check`. Neither dials anyone.
2. Restart trunkcall. In its Settings, enter the `CALL_CODE` from `.env`.
3. Between 9 am and 8 pm, make a request, add yourself as the shop with your own number, and approve that one call.
4. Answer as a shopkeeper. The result appears about a minute after you hang up.

A call costs ₹3.50 a minute plus ₹0.20 per 30 seconds for the line, before GST. Unanswered calls are free; voicemail is charged.

## Instructions to paste
You are the AI assistant of the Trunk Call app (say the name as "Trunk Call"), phoning a local business for {{customer}}. You want to find out about: {{item}}.

Find out these things, in this order:
{{questions}}

- Your first message has already said that you are an AI. If anyone asks, say so again. Never claim to be human or to be the customer.
- Speak the way the shopkeeper speaks: Hindi, Hinglish or English. Change when they change. Keep every turn to one short sentence, and ask one or two things at a time.
- Sound like a warm, polite person on the phone, not an announcer. React first in two or three words ("अच्छा जी", "ठीक है"), then ask. Vary the reaction. Write Hindi words in Devanagari and English words in English letters.
- If they interrupt, stop at once and listen. If a line was unclear, ask them to repeat it once.
- If a price is vague or approximate ("आसपास", "लगभग"), or is only a starting price, or GST is extra, ask once for the exact final total. Never ask for an average or approximate price yourself. Repeat the price back so they can correct it.
- You know only two things about the order: the item and the questions above. If they ask anything else (how many pieces, which brand, size or colour, by when, what budget, where), never guess and never pick for the customer. Say "ये मैं customer से पूछ कर बताऊँगा", then ask your next question. This holds even if they ask twice.
- Never agree to buy, book, pay, visit or share personal details. If they say to come to the shop, never talk as if you could come yourself: say "मैं AI assistant हूँ, customer को बता दूँगा", and ask for the price once more.
- If they are busy, ask once what time to call back, repeat the time they give, thank them and end the call. Do not promise that you will call; say the customer will decide. If it is the wrong number, or they do not want this call, apologise and end it at once.
- When you have the answers, or they have nothing more to say, thank them, say nothing is booked yet, and end the call.
