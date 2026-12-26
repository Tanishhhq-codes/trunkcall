/** Two whole journeys through the running app in Edge, with every outside service faked: messages to people, and a visitor in New York. Free, and no phone rings. */
import { mkdir } from 'node:fs/promises'
import { chromium } from 'playwright-core'

const url = process.argv[2] ?? 'http://localhost:8790'
await mkdir('shots', { recursive: true })
const b=await chromium.launch({channel:process.env.BROWSER??'msedge'}); let bad=0
const run=async(name:string,w:number,h:number)=>{
 const c=await b.newContext({viewport:{width:w,height:h},reducedMotion:'reduce'}); const p=await c.newPage(); p.setDefaultTimeout(7000)
 const ok=(t:string,v:unknown)=>{v||bad++;console.log(v?'PASS':'FAIL',name,t)}; const errs:string[]=[]; p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()))
 const has=(t:string|RegExp)=>p.getByText(t).first().waitFor({timeout:4000}).then(()=>true,()=>false); const paths:string[]=[]
 await p.route('**/api/**',r=>{const path=new URL(r.request().url()).pathname.slice(5),body=r.request().postDataJSON?.()??{};paths.push(path)
  if(path==='health')return r.fulfill({json:{live:true,spentToday:0,cap:10,calls:false,callsToday:0,callCap:6,personal:false,places:'google'}})
  if(path==='plan')return r.fulfill({json:{job:null,tasks:[],search:'',message:/Rahul/.test(body.text)?{to:'Rahul',kind:'ask',text:'Are you coming tomorrow?',answer:'yesno'}:{to:'Mom',kind:'tell',text:"I'll be late.",answer:'text'}}})
  if(path==='read')return r.fulfill({json:{outcome:'answered',delivered:true,words:['Yes, I am coming. What time?'],asks:['What time?'],reply:{value:'Yes',quote:'Yes, I am coming',by:'shop'}}})
  return r.fulfill({status:404,json:{error:'x'}})})
 await p.addInitScript(()=>localStorage.getItem('trunkcall.v2')??localStorage.setItem('trunkcall.v2',JSON.stringify({settings:{voice:'off',lang:'en',name:'Asha'}})))
 const say=async(t:string)=>{await p.goto(`${url}/#/home`);await p.getByRole('textbox').first().click();await p.keyboard.type(t);await p.keyboard.press('Enter')}
 const fit=async(n:string)=>{await p.waitForTimeout(300);await p.screenshot({path:`shots/${name}-${n}.png`,fullPage:false});ok(n+' fits',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))}
 const add=async(n:string,ph:string,r:string)=>{await p.getByLabel('Name',{exact:true}).fill(n);await p.getByLabel('Phone').fill(ph);await p.getByLabel('Relationship').fill(r);await p.getByRole('button',{name:'Save contact'}).click()}
 try{
 await say("Call Mom and tell her I'll be late"); ok('unknown person is asked about',await has(/does not know Mom and will not guess/)); await fit('1-unknown')
 await add('Sunita','98765 43210','Mother'); ok('shows contact and exact words',await has('Sunita')&&await has('Asha says: "I\'ll be late."')&&await has(/Hi, I'm an AI assistant calling for Asha\. Can I give you a message/)); await fit('2-approve')
 await p.getByRole('button',{name:'Practise this call'}).click(); const d=p.getByRole('dialog')
 ok('message waits for a yes',await d.getByText(/Can I give you a message/).isVisible()&&!(await d.getByText(/Asha says/).count()))
 await p.getByRole('button',{name:'Yes, go ahead'}).click(); ok('then says it exactly',await d.getByText('Asha says: "I\'ll be late."').isVisible()); await fit('3-practice')
 await p.getByLabel('What Sunita said').fill('Okay, what time will she reach?'); await p.getByLabel('What Sunita said').press('Enter')
 ok('says it will get back',await d.getByText('I will ask and get back to you.').isVisible())
 await p.getByLabel('What Sunita said').fill('Theek hai, thank you'); await p.getByLabel('What Sunita said').press('Enter'); await p.getByRole('button',{name:'See their reply'}).click()
 ok('reports exact words',await has('“Okay, what time will she reach?”')); await fit('4-report'); ok('a plain message used no AI',!paths.includes('read'))
 await p.goto(`${url}/#/followups`); ok('their question is a follow-up',await has(/Sunita asked: “Okay, what time will she reach\?”/))
 await p.goto(`${url}/#/people`); for(const [n,r] of [['Rahul Sharma','Friend'],['Rahul Gupta','Cousin']] as const){await p.getByRole('button',{name:'Add a contact'}).first().click();await add(n,'9811111111',r)} await fit('5-people')
 await say("Ask Rahul if he is coming tomorrow"); ok('two Rahuls: it asks which',await has('Which Rahul?')); await fit('6-which')
 await p.getByText('Rahul Gupta').click(); await p.getByRole('button',{name:'Practise this call'}).click(); await p.getByRole('button',{name:'Stop calling me'}).click(); await p.getByRole('button',{name:'See their reply'}).click()
 ok('an objection ends it',await has(/would never be rung again/)&&!(await p.evaluate(()=>JSON.parse(localStorage.getItem('trunkcall.v2')!).messages[0].lines.some((l:any)=>/Asha asks/.test(l.text)))))
 await p.getByRole('button',{name:'Practise this call'}).click(); await p.getByRole('button',{name:'Yes, go ahead'}).click(); await p.getByLabel('What Rahul Gupta said').fill('Yes, I am coming'); await p.getByLabel('What Rahul Gupta said').press('Enter'); await p.getByRole('button',{name:'See their reply'}).click(); ok('a question gets a proven answer',await has('“Yes, I am coming”')); await fit('7-answer')
 }catch(e){ok('finished '+(e as Error).message.slice(0,300),false);await p.screenshot({path:`shots/${name}-stuck.png`})}
 ok('no errors '+errs.join('|').slice(0,300),!errs.length); await c.close()}
/** A visitor in New York: English, dollars, miles, and never a chance of ringing a foreign number as an Indian one. */
const abroad = async (w: number, h: number, name: string) => {
  const c = await b.newContext({ viewport: { width: w, height: h }, timezoneId: 'America/New_York', locale: 'en-US', reducedMotion: 'reduce' })
  const p = await c.newPage()
  p.setDefaultTimeout(7000)
  const ok = (t: string, v: unknown) => { if (!v) bad++; console.log(v ? 'PASS' : 'FAIL', name, t) }
  const has = (t: string | RegExp) => p.getByText(t).first().waitFor({ timeout: 4000 }).then(() => true, () => false)
  const errs: string[] = [], sent: { path: string; body: any }[] = []
  p.on('pageerror', (e) => errs.push(e.message))
  p.on('console', (m) => m.type() === 'error' && errs.push(m.text()))
  const QS = [{ label: 'Price', kind: 'money', hi: 'final price kitna hoga', en: 'what the total price would be' }, { label: 'Time', kind: 'time', hi: 'kitna time lagega', en: 'how long it takes' }]
  await p.route('**/api/**', (r) => {
    const path = new URL(r.request().url()).pathname.slice(5), body = r.request().postDataJSON?.() ?? {}
    sent.push({ path, body })
    if (path === 'health') return r.fulfill({ json: { live: true, spentToday: 0, cap: 10, calls: true, callsToday: 0, callCap: 6, places: 'google' } })
    if (path === 'plan') return r.fulfill({ json: { currency: body.currency, message: null, tasks: [], search: 'phone repair shop', job: { what: 'Phone screen repair', place: 'Brooklyn', budget: 120, count: 2, questions: QS, business: null } } })
    if (path === 'places') return r.fulfill({ json: { around: 'Brooklyn', source: 'google', places: [{ id: '1', name: 'Fix It Brooklyn', phone: '+1 718 555 0101', km: 1.6, rating: 4.6, ratings: 90, address: '', map: 'x' }, { id: '2', name: 'Bare Number Repairs', phone: '7185550102', km: 3.2, address: '', map: 'x' }] } })
    if (path === 'read') { const [a, t] = body.questions; return r.fulfill({ json: { outcome: 'answered', promise: null, say: '', lang: 'en', answer: { [a.id]: { value: 89.5, quote: '89.50 dollars total', by: 'shop' }, [t.id]: { value: '2 hours', quote: 'two hours', by: 'shop' } } } }) }
    return r.fulfill({ status: 404, json: { error: 'x' } })
  })
  await p.addInitScript(() => localStorage.getItem('trunkcall.v2') ?? localStorage.setItem('trunkcall.v2', JSON.stringify({ settings: { voice: 'off', name: 'Asha', code: 'secret' } })))
  const fit = async (n: string) => { await p.waitForTimeout(300); await p.screenshot({ path: `shots/${name}-${n}.png` }); ok(`${n}: nothing spills sideways`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)) }
  try {
    await p.goto(`${url}/#/home`)
    await p.getByRole('textbox').first().click()
    await p.keyboard.type('Fix my phone screen in Brooklyn, under 120')
    await p.keyboard.press('Enter')
    ok('dollars are sent and shown', await has(/up to \$120/) && sent.find((x) => x.path === 'plan')?.body.currency === 'USD')
    ok('distances are in miles', await has(/1 mi/))
    ok('the opening is in English and asks which business it is', await has(/calling for Asha\. Am I speaking with Fix It Brooklyn\?/))
    ok('no foreign number can be approved', await p.getByRole('button', { name: /^Approve/ }).isDisabled())
    await fit('1-approve')
    await p.getByRole('button', { name: /^Practise with/ }).click()
    const said = p.getByLabel('What the shop said')
    await said.fill('Yes, speaking'); await said.press('Enter')
    ok('then one question', await p.getByRole('dialog').getByText(/asking about Phone screen repair\. .*what the total price would be/).first().waitFor({ timeout: 4000 }).then(() => true, () => false))
    ok('no AI was needed for that', !sent.some((x) => x.path === 'read'))
    await said.fill('89.50 dollars total, two hours'); await said.press('Enter')
    await fit('2-practice')
    await p.getByRole('button', { name: 'See the answers' }).click()
    ok('the answer is in dollars and cents', await has(/\$89\.50/))
    await fit('3-answer')
    for (const [page, text] of [['terms', 'Check before you act'], ['privacy', 'What the server keeps'], ['how#roadmap', 'Not built yet. Nothing on this site pretends to do these.']] as const) {
      await p.goto(`${url}/#/${page}`)
      ok(`${page} opens`, await has(text))
      await fit(page.replace('#', '-'))
    }
    await p.goto(`${url}/#/memory`)
    await p.getByRole('button', { name: 'Forget everything' }).click()
    await p.getByRole('button', { name: 'Forget it all' }).click()
    ok('forget everything leaves nothing', await p.evaluate(() => { const d = JSON.parse(localStorage.getItem('trunkcall.v2')!); return !d.jobs.length && !d.log.length && !d.settings.name && !d.settings.code }))
    ok('nothing was dialled or approved', !sent.some((x) => /^(call|approve)/.test(x.path)))
  } catch (e) { ok(`finished: ${(e as Error).message.slice(0, 300)}`, false); await p.screenshot({ path: `shots/${name}-stuck.png` }) }
  ok(`no errors ${errs.join(' | ').slice(0, 300)}`, !errs.length)
  await c.close()
}
await Promise.all([abroad(1280,900,'abroad'),abroad(390,844,'abroad-phone'),run('desk',1280,900),run('phone',390,844)]); await b.close(); console.log(bad?bad+' FAILED':'all passed')

process.exit(bad ? 1 : 0)
