/** Languages beyond Hindi and English that a practice call can be held in. The rules read English, so each turn is translated on its way in and out, and the words really said are kept beside it. */
export interface Tongue { code: string; name: string; own: string; key: string }
export const TONGUES: Tongue[] = [
  { code: 'ta-IN', name: 'Tamil', own: 'தமிழ்', key: 'த' }, { code: 'bn-IN', name: 'Bengali', own: 'বাংলা', key: 'বা' }, { code: 'mr-IN', name: 'Marathi', own: 'मराठी', key: 'म' },
  { code: 'te-IN', name: 'Telugu', own: 'తెలుగు', key: 'తె' }, { code: 'gu-IN', name: 'Gujarati', own: 'ગુજરાતી', key: 'ગુ' }, { code: 'kn-IN', name: 'Kannada', own: 'ಕನ್ನಡ', key: 'ಕ' },
  { code: 'ml-IN', name: 'Malayalam', own: 'മലയാളം', key: 'മ' }, { code: 'pa-IN', name: 'Punjabi', own: 'ਪੰਜਾਬੀ', key: 'ਪੰ' }, { code: 'od-IN', name: 'Odia', own: 'ଓଡ଼ିଆ', key: 'ଓ' },
]
export const tongueOf = (code: unknown) => TONGUES.find((t) => t.code === code)
