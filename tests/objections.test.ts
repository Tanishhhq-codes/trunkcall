import { describe, expect, it } from 'vitest'
import { objects } from '../shared/talk.ts'

const said = (text: string) => objects([{ who: 'rova', text: 'Can I give you a message?' }, { who: 'shop', text }])
/** Written out by hand, not taken from the evaluation sets. */
const OBJECT = [
  'Do not call this number again', "Don't ring me again", "Please don't call", 'Never contact me again', 'Stop calling', 'Stop phoning this number', 'Stop bothering me', 'Remove my number', 'Delete my number from your system', 'Take us off your list', "I don't want these calls", "I don't want to be called", 'No more calls please', 'Lose this number', "We don't take calls like this", 'Leave me alone', 'I will report you', 'I will complain to the police', 'Block this number', 'Not interested, bye', "Quit calling here",
  'Phone mat karna', 'Call mat kijiye', 'Dobara call mat karna', 'Aage se phone na karein', 'Mujhe call nahi chahiye', 'Is number pe call mat karo', 'Phir kabhi phone mat karna', 'Baar baar phone kyun karte ho', 'Pareshan mat karo', 'Mera number hata do', 'Number delete kar do', 'Mera number list se nikal do', 'Phone karna band karo', 'Tang mat karo', 'Police mein complaint kar dunga', 'Yahan phone mat lagana', 'Aise call mat kiya karo', 'Nahi chahiye, phone mat karo', 'Ye number block kar dunga', 'Call karne ki zaroorat nahi hai', 'Mujhe phone mat kiya karo',
  'फ़ोन मत करना', 'दोबारा कॉल मत कीजिए', 'आगे से फोन न करें', 'मुझे कॉल नहीं चाहिए', 'परेशान मत करो', 'मेरा नंबर हटा दो', 'नंबर डिलीट कर दीजिए', 'बार बार फोन क्यों करते हो', 'फोन करना बंद करो', 'तंग मत करो', 'यहाँ फोन मत लगाना', 'पुलिस में शिकायत कर दूँगा', 'कॉल मत किया करो', 'फिर कभी फोन मत करना',
]
const FINE = [
  'Call me later', 'Please call back at five', 'Can you call again tomorrow?', 'I will call you back', 'No, not now', 'No problem, call anytime', "Don't worry, call me tomorrow", 'Stop, let me check the price', 'The battery is not included', "I don't want to say a wrong price", 'Take my number', 'Tell her to call me', 'Do not come on Sunday, we are closed', 'My number is on the list',
  'Baad mein call karna', 'Kal phone karna', 'Shaam ko call kijiye', 'Abhi nahi, baad mein', 'Stock nahi hai', 'Pareshan mat hoiye, mil jayega', 'Mera number likh lo', 'Number galat hai', 'Phone ka screen badalna hai kya', 'Tension mat lo, phone kar dena', 'Sunday ko band rehta hai', 'Phone abhi band hai, naya aayega', 'Ab call kar sakte ho', 'Uska phone number nahi hai mere paas', 'List mein number hai',
  'बाद में कॉल करना', 'कल फोन कीजिए', 'अभी नहीं', 'स्टॉक नहीं है', 'दुकान बंद है, कल फोन करना', 'मेरा नंबर लिख लो', 'परेशान मत होइए, मिल जाएगा',
]
describe('someone who does not want calls', () => {
  it.each(OBJECT)('is heard: %s', (t) => expect(said(t)).toBe(true))
  it.each(FINE)('is not mixed up with: %s', (t) => expect(said(t)).toBe(false))
  it('counts only their own words', () => expect(objects([{ who: 'rova', text: 'Stop calling me' }])).toBe(false))
})
