# What is proven, and what is not

Each rule below has a claim, what it assumes, why it holds, the test that checks it, and what is **not** proven. Run them all with `npm test`.

Three different kinds of evidence are used, and they are not equal:

- **An argument by hand**, for the ranking.
- **An exhaustive check of a small model**, for the call flow. Every state the model can reach is visited. It says nothing about states outside the model.
- **Random testing**, for evidence and for the ranking code. It can find a mistake. It cannot show that none is left.

One limit applies to every real call: Sarvam's hosted agent does the talking. Our server decides whether a phone rings, which number, what the first sentence is, and what is believed afterwards. Between the first sentence and the hang-up, the agent follows a prompt. **What it says mid-call is instructed, not enforced.**

| Rule | Enforced in code before the call | Checked in code after the call | Left to the agent's prompt |
|---|---|---|---|
| I1 Approved calls only | Yes | | |
| I2 Confirmed needs their own words | | Yes | |
| I3 No booking, order or payment | No such action exists | | Not agreeing out loud |
| I4 Says it is an AI, and for whom | The opening is ours | | |
| I5 An objection is final | Blocked numbers are refused | The number is blocked | Hanging up at once |
| I6 Keys stay on the server | Yes | | |
| I7 Saved contacts, approved words | Yes | Whether the exact words were said is reported | Saying them exactly |

## How the call-flow rules are checked
`shared/flow.ts` is a pure state machine. The `tests/flow*.test.ts` files visit every state it can reach in two small worlds, trying every event of that world in every state: one call slot (22,392 states, 895,680 transitions) and two call slots at once (201,698 states, 11,900,182 transitions). Both searches end because nothing is left to visit. A separate onlooker that sees only events and effects checks every transition. 25 deliberately broken machines are each caught by the rule they break.

The two call slots are treated as interchangeable. That is tested in a smaller world: swapping the slots swaps the result, and a search that keeps them apart finds the same states.

This is an exhaustive check of a small model, not a proof for every number, text or length of script. The model and the server share `mayDial()`, `askOf()` and `script()`. The server does not run `step()`. Practice calls to people do run `step()`, so there the tested machine is the one you talk to.

### I1. No call without a yes to that exact number and text
**Claim.** Every dial follows an unused yes, at most an hour old, to the same number, kind, contact and script.
**Assumptions.** Numbers are in +91 form, and the approval store works.
**Argument.** Dialling happens only when `mayDial()` returns null. Any edit removes the yes. A dial uses it up, so a retry needs a new one. The server dials from the saved approval, so a later request cannot change the words.
**Test.** Rule I1 in the flow tests, where six broken machines are caught. `tests/calls.test.ts` checks the server itself: made-up, used, stale and altered approvals are refused, and two taps make one call.
**Not proven.** That the hosted agent asks only the approved questions. That the person tapping approve is the account owner: whoever holds the calling code can approve, and so can any visitor while public calling is open.

### I2. "Confirmed" needs their own words
**Claim.** An answer is marked confirmed (`by: 'shop'`) only if its quote is, word for word, in a line the other person spoke, and those words support that value. Whatever the model returns, the rules in `verify()` do not confirm a reply if it is negated, taken back or about the past; a guess, a range or conditional; a question, or a request to call later; an order to the system; in another currency, or for another size.
**Assumptions.** The transcript has the right words and the right speaker. The wording is Hindi, Hinglish or English that the word lists cover. The job's currency is set correctly.
**Argument.** `verify()` is the only place where the model's output or a plain yes or no becomes an answer from the shop. The shortcut in `shared/talk.ts` goes through it too. The quote is looked up only in the other person's lines; if it is not there, the answer is dropped. The value is then read again from their words by code (numbers, times, currency, cents, size); a mismatch gives "Maybe". The clause around the quote, the rest of the line and later lines are checked for the cases above; any hit gives "Maybe". 

After the rules, Sarvam Prism scores how firmly the answer was meant (`weigh()` in `server/read.ts`). Below 0.3 a confirmed answer becomes "Maybe". At 0.97 or more a "Maybe" becomes confirmed, so in that one case a model, not code, gives the stamp. It cannot add an answer or change a value or quote. If Prism fails, the rules stand alone.

On real calls `onlyHeardBack` also needs each price or time with a number to be said back and agreed to.
**Test.** `tests/evidence.prop.test.ts` has 19 properties, 1,000 random cases each by default; all passed at 20,000 each. They include checks that clear answers stay confirmed. `tests/evidence-replay.test.ts` replays 94 real model outputs with no false confirmation. Breaking the rules on purpose made these tests fail. These tests cover `verify()`. `tests/weigh.test.ts` checks the limits on Prism's part, not its judgement.
**Not proven.** This is testing over generated wording, not a proof over all language. A hedge, idiom or sarcasm outside the word lists can pass: the 26 Dec run on unseen replies found one, "डिलीवरी का पक्का नहीं कह सकता, गाड़ी वाले से पूछना पड़ेगा", confirmed as No. A misheard word is caught only by saying it back. The rules lean towards "Maybe", so some clear answers are not confirmed.

### I3. No booking, order or payment without your explicit yes
**Claim.** The machine never books, orders or pays. A request becomes a note for you, and a recorded yes comes only from you.
**Assumptions.** Effects are the machine's only way to act.
**Argument.** No such effect exists. Every line the machine can say is either approved by you or on a fixed list that agrees to nothing.
**Test.** Rule I3. Three broken machines are caught.
**Not proven.** That the hosted agent never agrees to something out loud. Its prompt forbids it, but our server cannot stop it mid-call. Booking is on the roadmap, not in the product.

### I4. The first words say it is an AI, and for whom
**Claim.** On every connected call the first thing said is the approved opening, which names the AI and the user.
**Assumptions.** The user gave a name. Sarvam plays `initial_bot_message` first.
**Argument.** Picking up and saying the opening are one step. The server builds the opening from fixed templates. For Hinglish it sends a fixed Devanagari version or the original words, never an AI rewrite.
**Test.** Rule I4, plus exact-text tests of the shop and personal openings in English and Hinglish. Four broken machines are caught.
**Not proven.** What Sarvam actually plays, and how clearly it is heard. The flow tests check the Latin-letter openings, not the Devanagari ones.

### I5. An objection ends the call, and that number is never dialled again
**Claim.** The call ends in the same step as the objection, and no later path dials that number.
**Assumptions.** The objection is recognised, and the block list is kept.
**Argument.** One step hangs up and blocks. Nothing removes a block, and `mayDial()` refuses blocked numbers. After any connected call the number stays busy until that call has been checked.
**Test.** Rule I5, across retries, new days and a second call slot. Four broken machines are caught. `tests/calls.test.ts` checks that a number stays blocked however it is written, and for personal and shop calls alike.
**Not proven.** That the hosted agent hangs up at once. That every objection is recognised in a transcript; the server blocks only after reading it. If a dial request gets no clear answer, the number is held for a day and then released, and that call is never checked for an objection. A call that was answered but has no transcript is held for 30 days. Blocks are stored for ten years.
**Note.** "No" to "Can I give you a message?" ends the call but does not block the number. Only an objection does.

### I6. API keys never reach the browser, the logs or git
**Claim.** Keys are read only by files in `server/` and sent only to the service they belong to.
**Argument.** The browser talks only to our own `/api`. `.env` is ignored by git, and the scripts that check it print names, never values.
**Test.** Before each release the built files and every tracked file are searched for the real values in `.env`. This is a release check run by hand, not part of `npm test`.
**Not proven.** That a service we call never repeats a key in an error message. We log at most 300 characters of such errors.

### I7. A personal call goes only to a saved contact, with the approved message
**Claim.** The contact is saved, with that number, when the call is dialled. The message given is the approved one, and only after they say yes.
**Assumptions.** The contact list is the user's own.
**Exception.** While public calling is open, a visitor may ring a person who is not a saved contact. Instead, the visitor must prove their own number with a code, the message is screened for abuse, and each number can be rung five times a day (`tests/open.test.ts`). The screening is a model's judgement and can be wrong.
**Argument.** `mayDial()` checks the contact at dial time, so removing a contact stops the call. The message comes from the approved script. "No" ends the call.
**Test.** Rule I7. Four broken machines are caught. `tests/calls.test.ts` checks the request sent to Sarvam word for word.
**Not proven.** That the hosted agent reads the message word for word or waits for the yes; it receives the message when the call starts. If the exact words are missing from the transcript, the report says so. That the person who answers is the contact.

### Hours, daily limit and one call at a time
**Claim.** No call starts outside 10 am to 7 pm India time, past the daily limit, or to a number already on a call.
**Exception.** The owner can set another stop with `CALL_UNTIL`, for every day or for one named day. The public site stops at 11 pm. The site admin (`ADMIN_NUMBERS`), once their number is proven, has no hours or daily counts. A number that asked not to be called is still never rung.
**Assumptions.** The server's clock is right. When several copies of the server run, they share one database.
**Argument.** `mayDial()` checks all three. The limit is counted before dialling and the number is claimed in one indivisible step, so two requests at once cannot both pass.
**Test.** One broken machine each for hours, limit and one call per number, plus `tests/calls.test.ts`.
**Not proven.** Limits across copies without a shared database: on such a host each copy counts for itself, so real calling should stay off there.

## Ranking
`score = 0.6 × cheapest/price + 0.25 × B/5 + 0.15 × 1/(1 + km)`, where `B = (v×R + 20×C)/(v + 20)`. R is the shop's rating, v its number of reviews and C the plain average rating of the shops that have reviews. An unknown distance adds 0. The score is rounded to 6 decimals. Equal scores go to the lower price, then higher B, then the nearer shop, then a fixed id.

**Claim.** If shop X is cheaper than shop Y, no worse in B and no farther, X never ranks below Y.

**Assumptions.** Both shops are in the same list, so `cheapest` and C are the same for both. Only fully confirmed shops are in it, each with a finite price above 0 and its own id. "No farther" means X's distance is known and at most Y's, or Y's is unknown.

**Proof.** Let p, B and d be price, B and distance.
1. Price: pₓ < pᵧ and cheapest > 0, so cheapest/pₓ > cheapest/pᵧ.
2. Rating: Bₓ ≥ Bᵧ, so Bₓ/5 ≥ Bᵧ/5.
3. Distance: if both are known, dₓ ≤ dᵧ gives 1/(1+dₓ) ≥ 1/(1+dᵧ). If Y's is unknown its part is 0, and X's is at least 0.
4. The weights 0.6, 0.25 and 0.15 are positive, so in exact arithmetic score(X) > score(Y).
5. A computer rounds each step. Rounding to the nearest number never reverses an order: if a ≥ b then round(a) ≥ round(b). Both shops go through the same steps in the same order, and each step (dividing a fixed number by a larger one, multiplying by a positive weight, adding, rounding to 6 decimals) keeps "at least" as "at least". So the computed score(X) ≥ score(Y).
6. If the computed scores are equal, the lower price comes first, and that is X. ∎

**Test.** `tests/rank.test.ts` checks this, the independence from input order, the total order and the plain formula on 3,000 random lists each, including near-ties and damaged data. Nine wrong versions of the formula are caught.

**Not proven.** That the weights are the right ones for you. That the best pick is the cheapest: a slightly dearer shop that is nearer and better rated can win, and the site then names the cheapest too. That map ratings and distances are true. That adding a third shop leaves the order of two others alone; it can change `cheapest` and C. Speed and warranty are not in the score.
