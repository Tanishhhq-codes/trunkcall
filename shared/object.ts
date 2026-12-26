/**
 * Every way we know of saying "do not call me", in English, Hinglish and Hindi. One match and the number is never rung again.
 * It leans towards yes: one call too few harms nobody. It reads text already put through norm(), with a space at each end.
 */
const W = '[\\p{L}\\p{M}\\p{N}]'
const RING = '(?:call|calls|phone|fon|foan|kol|ring|contact)', KAR = '(?:kar|kij|kiy|laga|kr|kara)' + W + '*'
const phon = '(?:कॉल|काल|फ\u093c?ोन|रिंग|कांटेक्ट)', kar = '(?:कर|कीज|किय|लगा)' + W + '*'
const NUM = '(?:number|numbers|nambar|no|naam)', num = '(?:नंबर|नम्बर|नाम)'
const some = (n: number) => `(?:${W}+ ){0,${n}}`

const WAYS = [
  // English
  `(?:do ?n t|do not|never|please no|quit|stop)(?: (?:ever|please|you|even|dare|keep|to|again))* (?:call|phon|ring|contact|dial|disturb|bother|harass|pester|spam)(?:e|s|ing|ting)?`,
  `no more (?:of (?:these|this|your) )?(?:call|phone|contact)s?`,
  `(?:do ?n t|do not|never|not) (?:want|like|need|take|accept|entertain|appreciate) (?:to (?:be|get|receive) |any |more |these |this |your |such |you to |being |getting |automated |robot )*(?:call|phone|contact)(?:s|ed|ing)?`,
  `(?:remove|delete|erase|strike|scratch) (?:my|our|this|the) ${some(1)}${NUM}`, `(?:remove|take|get) (?:me|us|my number|our number|this number|the number) (?:off|from|out)`,
  `(?:lose|forget|block|blocking|blocked) (?:my|our|this|your|the) ${some(1)}number`, `leave (?:me|us) alone`, `(?:not|never) interested`, `(?:report|reporting|sue) (?:you|this|your)`, `complain(?:t|ts|ing)?(?: about| to| against)?`, `police`,
  // Hinglish
  `${RING} ${some(1)}(?:mat|na|naa) ${KAR}`, `(?:mat|na) ${RING} ${KAR}`, `${RING} ${some(1)}(?:nahi|nahin|nhi) (?:kar(?:na|o|e|en|ein|iye|iyega|ni)|kijiye|kijiyega|lagana|chahiye|chaiye|chahie|chahte)`,
  `${RING} (?:kar(?:na|ne|wana|vana)|laga(?:na|ne)) (?:${W}+ )?(?:band|bandh|mat|chhod\\p{L}*|chod\\p{L}*)(?: ${KAR})?`, `${RING} (?:kar|laga)(?:ne|na) (?:ki|ka|ke) (?:koi )?(?:zarurat|zaroorat|zarurat|jarurat|jaroorat|need|matlab) (?:nahi|nahin|nhi)`,
  `ba+r ba+r ${some(2)}${RING}`, `${NUM} ${some(3)}(?:hata|delete|remove|nikal|nikaal|mita|kaat|block)\\p{L}*`,
  `(?:pareshan|paresan|pareshaan|tang|disturb|dimag kharab|dimaag kharab|irritate) (?:mat|na) (?:kar|kij|kiy)\\p{L}*`, `(?:pareshan|pareshaan|tang) kar(?:na band| rahe| rakha)`, `peecha chh?od\\p{L}*`,
  `phone rakh|rakho phone|time (?:waste|kharab|barbad)|nahi batana|kuch nahi bata(?:na|unga|ungi)?|bakwa+s|faltu|pagal`,
  // Hindi
  `${phon} ${some(1)}(?:मत|न|ना) ${kar}`, `(?:मत|न) ${phon}`, `${phon} ${some(1)}(?:नहीं|नही) (?:कर(?:ना|ो|ें|िए|िएगा|नी)|कीजिए|कीजिएगा|लगाना|चाहिए)`,
  `${phon} (?:करना|करवाना|लगाना|करने) (?:${W}+ )?(?:बंद|बन्द|मत|छोड${W}*)`, `${phon} (?:करने|लगाने) की (?:कोई )?ज\u093c?रूरत (?:नहीं|नही)`,
  `बार बार ${some(2)}${phon}`, `${num} ${some(3)}(?:हटा|डिलीट|डिलिट|निकाल|मिटा|काट|ब्लॉक|रिमूव)${W}*`,
  `(?:परेशान|तंग|डिस्टर्ब) (?:मत|न|ना) (?:कर|कीज|किय)${W}*`, `(?:परेशान|तंग) कर(?:ना बंद| रहे| रखा)`, `पीछा छोड${W}*`, `(?:पुलिस|शिकायत|कंप्लेंट)`, `फ\u093c?ोन रख`, `नहीं बताना|बकवास|फ\u093c?ालतू|टाइम (?:वेस्ट|खराब)`,
]
export const OBJECTS = new RegExp(` (?:${WAYS.join('|')})(?= )`, 'u')
