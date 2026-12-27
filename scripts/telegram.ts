/** Points the Telegram bot at the live site. Run once after setting TELEGRAM_BOT_TOKEN: npm run telegram -- https://your-site */
import { existsSync } from 'node:fs'
import { botLink, hookSecret, telegram, telegramReady } from '../server/telegram.ts'

if (existsSync('.env')) process.loadEnvFile('.env')
const site = process.argv[2]?.replace(/\/+$/, '')
if (!telegramReady() || !site?.startsWith('https://')) {
  console.log('Set TELEGRAM_BOT_TOKEN in .env, then run: npm run telegram -- https://your-site')
  process.exit(1)
}
await telegram('setWebhook', { url: `${site}/api/public/telegram`, secret_token: hookSecret(), allowed_updates: ['message'] })
console.log(`Ready: ${await botLink()}`)
