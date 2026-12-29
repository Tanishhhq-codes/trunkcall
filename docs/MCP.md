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

## Connect an app
The page at `https://your-site/#/mcp` shows this for each app. The address is `https://your-site/mcp`:
- **Claude:** Customize → Connectors → Add → Add custom connector.
- **Claude Code:** `claude plugin install trunkcall-elephant --marketplace Tanishhhq-codes/trunkcall`, then `/mcp` to sign in. This adds the elephant too, and always connects to trunkcall-ten.vercel.app. For your own site, or without the elephant: `claude mcp add --transport http trunkcall https://your-site/mcp`.
- **Codex:** `codex mcp add trunkcall --url https://your-site/mcp`. It opens the sign-in page. If not, run `codex mcp login trunkcall`.
- **Cursor:** in `~/.cursor/mcp.json`, add `"trunkcall": { "url": "https://your-site/mcp" }` under `mcpServers`.

A page asks for a name and an Indian mobile number (and the invite code, if you set one), then checks the number with the Telegram bot. This is needed once for each app, about once a month. Then try: "Use trunkcall to call my phone."

## Practice calls
Asked to call your own phone, the app first asks which scene and which voice you want. The scenes are a shop, a friend, a job interview, an unhappy customer, a landlord and an English partner, and you can name a topic of your own. The call opens by saying that it is practice. In every scene but the shop there is no list of questions: the AI answers what you say. Simran speaks unless you pick another voice, and only voices listed in `SARVAM_VOICES` are offered. The scenes are in `shared/practice.ts`.

"Don't call me again", said in a practice call, does not block the number: it is your own, and it may be part of the scene.

## The elephant in Claude Code
An MCP server cannot draw in Claude Code, so the elephant above the prompt is a plugin, in [plugin/](../plugin). It brings the MCP server with it, and sleeps until trunkcall is on the phone. In a Claude Code session:

`/plugin install trunkcall-elephant --marketplace Tanishhhq-codes/trunkcall`

## How a call is approved
The tool prepares the call and saves the number and exact words. Then:
- An app that supports forms (MCP 2026-07-28) shows the number, the opening and the questions, and the person picks **Call now**.
- Any other app gets a link to an approval page. So does one that turns the form down by itself without showing it, as older versions of Claude Code in VS Code do. It works only in a browser signed in as the same tester.

The server dials from what was saved, so the AI cannot change a call after the yes. An app can be set to answer forms by itself. The daily limits still hold then, but the yes is no longer a person's.

## Who can use it
Anyone who proves their own number, whenever real calls are set up and public calling is open.
1. Everything real calls need in [AGENT_PROMPT.md](../AGENT_PROMPT.md), both agents, Upstash Redis and the Telegram bot.
2. To limit it, set `MCP_INVITE` to a code of at least 8 characters, and give it to your testers. `MCP_TESTERS` is then how many numbers may join, 10 if left out. `MCP_INVITE=off` closes the MCP server and leaves the site as it is.
3. Public calling must be open. **The same switch in Settings closes the site and the MCP server at once.**
4. On a Vercel preview, tick **Preview** for the settings above and turn off Deployment Protection for that deployment. Otherwise Vercel's own login page answers the AI app.

For a first test set `CALL_ONLY` to your own number, plus friends who have agreed, separated by commas. Nothing else can ring then.

## Limits
Five calls a day for each person and to each number, shared with the site. Each person gets 30 business searches a day. `CALLS_PER_DAY` covers everything together, and calls stop at `CALL_UNTIL`. Messages go through the same abuse check as the site's.

## What is kept
A person's name and number, for up to 30 days after they last used it, so that trunkcall can ring them. Results and transcripts for a day. This differs from the public site, which does not keep a visitor's number.

## Not proven yet
- The tests use a real MCP client, sign-in and HTTP, with Sarvam and Telegram replaced by stand-ins. The Codex command line has signed in to it on one computer, with the same stand-ins. One real call to a personal phone has been placed through the MCP server, from Claude Code on 29 Dec 2026. It has not been tried in the Claude apps or Cursor.
- Whether a chat app checks back by itself when a call ends. If it does not, ask it "how did the call go?"
- Permission from Sarvam for other people to call through one account, and who declares AI calls to the telecom operator under TRAI's rules. Ask before many people use it.
