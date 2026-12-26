# trunkcall: place one call, we’ll make the rest

Say what you need. trunkcall ("Trunk Call" when spoken) is the AI that makes your phone calls for you, anywhere in India, and brings back what each place said.

Built for how people in India actually talk on the phone, and every answer shows their own words.

In India, prices, repairs and appointments are often a phone call away and nowhere online. trunkcall makes those calls, compares what each place said and remembers it. Today it asks: prices, times, stock, appointments. It does not answer your phone, book or pay.

## How a request works
1. **Understand.** "1TB SSD chahiye, ₹6,000 ke andar" becomes an item, a budget and the questions to ask.
2. **Find.** Who to call: clinics, garages, shops, tuitions and more, with the ones you already know first.
3. **Approve.** You see who will be called, what will be asked and the opening line. Nothing dials before you agree.
4. **Call.** One shop at a time. trunkcall says it is an AI and whom it is calling for.
5. **Compare.** The best confirmed offer, who is faster or better rated, and the shop's own words under every answer.
6. **Remember.** Prices, promises and follow-ups. "Kal bhej dunga" becomes a reminder. "Ek ghante baad call karo" is saved with its time, and a **Call again** button appears when it is due. It opens the approval card; nothing dials until you approve.

The elephant is the operator: its ear is a telephone dial and its trunk is the cord. At the top of the home page, dial an SSD, a bike service or a dentist and press **Hear the call**, or drag the trunk's plug into the socket. It is a recording with made-up shops, printed on a paper tape as it is said. Each answer is stamped on a paper slip as the shop says it, with the exact words below, and tapping an answer replays that moment. **Now you be the shopkeeper** lets you take the shop's side by voice or typing.

The switchboard further down plays a second sample call with made-up shops, with sound and captions. Drag the cord to any shop to hear that call, and tap a price below it to hear the line that proves it. On a finished request, **Share this slip** turns the answers into a picture for WhatsApp, without phone numbers or your name. It uses the app's own sample data and ranking, and cannot place a call.

## What keeps it honest
- An answer counts only if the shop's own words contain it. A price the words do not prove is shown as "Maybe" and is never recommended. Prices in words count too, such as "saadhe paanch hazaar".
- If a shop asks something you never said ("kitne piece?"), trunkcall says it will check with you. In practice calls fixed code writes that reply, not the AI. The same goes for small talk ("robot ho kya?", "ek minute", "order kar doon?"), which is instant and uses no AI credit. In real calls the Sarvam agent is instructed to do the same.
- A phone line can turn "paanch sau" into 1300, and the transcript cannot show it. So on real calls the agent says every price and time back ("paanch sau rupaye, sahi hai?"), and code marks it Maybe unless the other person agreed.
- trunkcall never buys, books or pays.
- Real calls need the owner's code, stay between 9 am and 8 pm, dial only full Indian numbers and stop at a daily limit. A call is never repeated on its own.

## Sarvam products used
- **Sarvam 105B** understands the request and reads each conversation.
- **Voice Agents** place the real calls.
- **Saaras v4** turns speech into text in the browser. **Bulbul v4** is trunkcall's voice in practice calls and in the recorded sample call. Lines are rewritten with Hindi in Devanagari before they are spoken, because Hindi in English letters sounds worse.

## Run
Needs Node 22.12 or newer.

    git clone https://github.com/Tanishhhq-codes/trunkcall.git
    cd trunkcall
    npm install
    npm run setup    # creates .env and lists what is missing. Add SARVAM_API_KEY.
    npm run check    # tests your keys against the real Sarvam services, under ₹1, no phone call
    npm run build && npm start    # http://localhost:8790

Without the calling settings, trunkcall offers practice calls, where you answer as the shop, or you can ring a shop yourself and tell trunkcall what it said. [AGENT_PROMPT.md](AGENT_PROMPT.md) explains how to turn on real calls.

`npm run check` is the first thing to run on a new machine: it tries each outside service once. `npm run eval` measures understanding with the real AI through the running app (20 of 21 on 26 Dec 2026). `npm test` checks the rules. `npx tsx scripts/shots.ts` drives the whole flow in Edge (`BROWSER=chrome` for Chrome) with every outside service faked, so it costs nothing. `npx tsx scripts/voices.ts` re-records the switchboard sample, and `npx tsx scripts/hear.ts` re-records the three calls at the top. Both use Sarvam credit. `npx tsx scripts/share.ts` redraws the site icon and share picture from the logo, free.

`render.yaml` hosts it on Render. Set `PUBLIC_URL` there once you know the address.

## What works and what doesn't yet
**Works**
- Turning a typed request in Hindi, Hinglish or English into a plan, and reading shop replies (tested with the live AI, see below).
- Practice calls, where you answer as the shop, and typing in what a shop told you.
- Comparing offers, the shop's own words under each answer, memory and follow-ups.
- The sample call on the home page. Its shops are made up.
- `npm test` and `npm run build`.

**Doesn't work yet, or isn't proven**
- **Real phone calls are not tested.** The code is written and has unit tests, but no call has been placed to a real phone. It needs the Voice Agents setup in [AGENT_PROMPT.md](AGENT_PROMPT.md).
- A shop that answers and asks something in one breath ("Stock mein hai bhai, lekin tum ho kaun?") is read unreliably: the "stock: yes" was recorded in 5 of 8 tries. When missed, it stays unfilled and can be asked again.
- Speech recognition has been checked with Bulbul's voice, not with recordings of real people or shops.
- Finding shops depends on the map source. Without a Google or TomTom key, many shops have no phone number.
- Nothing syncs: requests and answers stay in one browser.

## Tested against the real services
On 23 Dec 2026, with a live Sarvam key, through the app's own server:
- Requests in Hinglish, Hindi and English became the right item, place, budget and questions, including a named shop with its number and a reminder mixed into the same sentence.
- Shop replies were read correctly in Latin Hindi, Devanagari and English: prices in words ("saadhe paanch hazaar"), a self-correction ("gyarah sau, nahi nahi, barah sau"), stock running out, a wrong number, and "call me in an hour".
- A reply that tried to change trunkcall's instructions, a price range, and "I'll confirm tomorrow" never became confirmed answers. The last one became a follow-up.
- Bulbul's voice was transcribed back by Saaras word for word.

On 26 Dec 2026, after the rename: `npm run eval` read 20 of 21 correctly (the miss is the case above), and Saaras heard the name "trunk call" in the new recorded opening.

Real phone calls through Voice Agents still need the dashboard setup in AGENT_PROMPT.md.

## Limits
- Requests and answers are kept in one browser. They do not sync.
- OpenStreetMap lists few phone numbers in many Indian cities (in testing it found 1 computer shop in a whole city, with no number). A Google Places key fixes this; without one, "Find numbers on Google Maps" opens a search so you can copy numbers in. Google limits how long its shop details may be stored, so check its terms before a public launch.
- Automated calls to businesses are regulated in India. Check the current TRAI rules before calling at scale.

Shop data © OpenStreetMap contributors, or Google Maps when a Google key is set.
