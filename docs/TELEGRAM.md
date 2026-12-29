# Why a Telegram code

trunkcall lets a visitor ring another person without an account. Without a check, anyone could type someone else's number as their own and use the AI to bother people. So before it rings anyone for you, a shop included, you prove your own number through our bot, [@Trunkcallbot](https://t.me/Trunkcallbot).

## How it works
1. You approve the call on the site and enter your number.
2. The site opens the bot. You tap **Share my number**.
3. The bot replies with a 6 digit code, which works once and lasts 10 minutes.
4. You type the code on the site, and the call is placed. While the page stays open, you need no second code that day.

## Why not a text message
- **It is free.** Text message codes cost money each time, abuse included.
- **The number is hard to fake.** Telegram marks a shared contact with the account it belongs to. The bot accepts only your own contact, so forwarding a friend's card does not work.
- **Nothing new to sign up for,** if you already use Telegram.

The limit is that you need a Telegram account on an Indian number. The code also supports text messages through Twilio.

## What protects it
- The site believes a message only if it carries a secret that Telegram sends with it.
- Five wrong tries cancel a code, and a number can get five codes a day.
- A proven number can place five calls a day, even from different devices.
- The server keeps only a scrambled form of a site visitor's number, for up to two days. Telegram keeps its own records. The MCP server keeps more, listed in [MCP.md](MCP.md#what-is-kept).

The bot does not place calls, carry the conversation or read your other chats. Practice calls in the browser do not need it.

Code: [server/telegram.ts](../server/telegram.ts). Tests: [tests/open.test.ts](../tests/open.test.ts).
