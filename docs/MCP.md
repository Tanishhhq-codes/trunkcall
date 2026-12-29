# trunkcall for AI apps (MCP)

Claude, Codex or another MCP app does the thinking. Sarvam does the talking. Calls are real, ring Indian numbers only, and are paid for by whoever runs the server.

## What it can do
| Tool | What it does |
|---|---|
| `find_businesses` | Finds shops with phone numbers. Rings nobody. |
| `call_business` | Rings one of those shops and asks your questions |
| `call_person` | Passes a message to a friend or family member, or asks them one question |
| `call_me` | Rings your own proven number: a practice call, or a message to yourself |
| `get_call` | How the call went, with answers marked PAKKA or MAYBE |

## What a tester does
Add the address `https://your-site/mcp`:
- **Claude:** Settings → Connectors → add a custom connector.
- **Claude Code:** `claude mcp add --transport http trunkcall https://your-site/mcp`, then `/mcp` to sign in.
- **Codex:** `codex mcp add trunkcall --url https://your-site/mcp`, then `codex mcp login trunkcall`.

A page asks for the invite code, a name and an Indian mobile number, then checks the number with the Telegram bot. This is needed once for each app, about once a month. Then try: "Use trunkcall to call my phone."

## Practice calls
Asked to call your own phone, the app first asks which scene and which voice you want. The scenes are a shop, a friend, a job interview, an unhappy customer, a landlord and an English partner, and you can name a topic of your own. The call opens by saying that it is practice. In every scene but the shop there is no list of questions: the AI answers what you say. Simran speaks unless you pick another voice, and only voices listed in `SARVAM_VOICES` are offered. The scenes are in `shared/practice.ts`.

"Don't call me again", said in a practice call, does not block the number: it is your own, and it may be part of the scene.

## The elephant in Claude Code
An MCP server cannot draw in Claude Code, so the elephant above the prompt is a plugin, in [plugin/](../plugin). It sleeps until trunkcall is on the phone. In a terminal session:

`/plugin install trunkcall-elephant --marketplace Tanishhhq-codes/trunkcall`

## How a call is approved
The tool prepares the call and saves the number and exact words. Then:
- An app that supports forms (MCP 2026-07-28) shows the number, the opening and the questions, and the person picks **Call now**.
- Any other app gets a link to an approval page. It works only in a browser signed in as the same tester.

The server dials from what was saved, so the AI cannot change a call after the yes. An app can be set to answer forms by itself. The daily limits still hold then, but the yes is no longer a person's.

## Switch it on
1. Everything real calls need in [AGENT_PROMPT.md](../AGENT_PROMPT.md), both agents, Upstash Redis and the Telegram bot.
2. `MCP_INVITE`: a long code to give to testers. `MCP_TESTERS`: how many numbers may join, 10 if left out.
3. Public calling must be open. **The same switch in Settings closes the site and the MCP server at once.**
4. On a Vercel preview, tick **Preview** for the settings above and turn off Deployment Protection for that deployment. Otherwise Vercel's own login page answers the AI app.

For a first test set `CALL_ONLY` to your own number, plus friends who have agreed, separated by commas. Nothing else can ring then.

## Limits
Five calls a day for each tester and to each number, shared with the site. Each tester gets 30 business searches a day. `CALLS_PER_DAY` covers everything together, and calls stop at `CALL_UNTIL`. Messages go through the same abuse check as the site's.

## What is kept
A tester's name and number, for up to 30 days after they last used it, so that trunkcall can ring them. Results and transcripts for a day. This differs from the public site, which does not keep a visitor's number.

## Not proven yet
- The tests use a real MCP client, sign-in and HTTP, with Sarvam and Telegram replaced by stand-ins. No call has been placed through the MCP server yet, and it has not been tried in the Claude or Codex apps.
- Whether a chat app checks back by itself when a call ends. If it does not, ask it "how did the call go?"
- Permission from Sarvam for other people to call through one account, and who declares AI calls to the telecom operator under TRAI's rules. Ask before inviting more than a few testers.
