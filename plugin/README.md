# trunkcall for Claude Code

Lets Claude ring shops and people in India for you, with a small elephant above your prompt that sleeps until it is on the phone.

## Install
```
claude plugin install trunkcall-elephant --marketplace Tanishhhq-codes/trunkcall
```
Then type `/mcp` in Claude Code, choose trunkcall and sign in. You prove your Indian mobile number once with our Telegram bot, about once a month.

## Try it
- "Use trunkcall to call my phone."
- "Find a cycle shop near Andheri and ask what a full service costs."
- "Call Rahul and tell him I'll be ten minutes late." Give it his number, and check that he is fine with an AI calling.
- "How did the call go?"

## What it adds
- **The trunkcall MCP server**, at `https://trunkcall-ten.vercel.app/mcp`, with five tools: `find_businesses`, `call_business`, `call_person`, `call_me` and `get_call`.
- **The elephant.** It looks at the results of trunkcall's own tools to know when a call is on, and wakes up. It sends nothing anywhere.

## Good to know
- Calls are real. trunkcall asks for your yes, with the number and the words, before each one. If you set your app to approve by itself, that yes is no longer yours.
- It rings Indian numbers only, during calling hours in India, up to five calls a day for each person. Everyone shares one daily limit.
- Every call says that an AI is calling. It asks questions and passes on messages. It never books, orders or pays.
- trunkcall keeps your name and number for up to 30 days after you last use it. [Privacy](https://trunkcall-ten.vercel.app/#/privacy)
- This is a prototype, and may change or stop.

## Remove it
```
claude plugin uninstall trunkcall-elephant
```

## License
You may install and use this plugin. All other rights are reserved: see [LICENSE](LICENSE).
