import { createContext, useContext } from 'react';

// Public-facing screens in English and Hindi. English text is the key.
const hi = {
  'Needs map': 'ज़रूरतों का नक्शा', 'Report a need': 'ज़रूरत बताएँ', 'Donate': 'दान करें', 'Track': 'ट्रैक करें',
  'Transparency': 'पारदर्शिता', 'Planner': 'राहत योजना', 'Sign in': 'साइन इन', 'Sign out': 'साइन आउट', 'Dashboard': 'डैशबोर्ड',
  'Right help, right place, right time.': 'सही मदद, सही जगह, सही समय।',
  'Report what is needed, fund it, deliver it, and see proof that it arrived.': 'ज़रूरत बताएँ, मदद दें, पहुँचाएँ और पहुँचने का प्रमाण देखें।',
  'SOS': 'आपातकाल', 'What is needed?': 'क्या चाहिए?', 'How much?': 'कितना?', 'People affected': 'प्रभावित लोग',
  'How urgent?': 'कितना ज़रूरी?', 'Who is there?': 'वहाँ कौन हैं?', 'Where?': 'कहाँ?', 'Use my location': 'मेरी लोकेशन लें',
  'Landmark or address': 'पहचान स्थल या पता', 'Details': 'विवरण', 'Speak': 'बोलें', 'Your name': 'आपका नाम',
  'Phone number': 'फ़ोन नंबर', 'Photo (optional)': 'फ़ोटो (वैकल्पिक)', 'Send report': 'रिपोर्ट भेजें',
  'children': 'बच्चे', 'elderly': 'बुज़ुर्ग', 'pregnant': 'गर्भवती', 'disabled': 'दिव्यांग', 'injured': 'घायल',
  'Can wait a few days': 'कुछ दिन रुक सकते हैं', 'Needed soon': 'जल्द चाहिए', 'Needed today': 'आज ही चाहिए', 'Life at risk': 'जान को ख़तरा',
  'Drinking water': 'पीने का पानी', 'Food ration': 'राशन', 'Medicines': 'दवाइयाँ', 'Temporary shelter': 'अस्थायी आश्रय',
  'Clothing': 'कपड़े', 'Hygiene': 'स्वच्छता सामग्री', 'Rescue / SOS': 'बचाव / आपातकाल',
  'No account needed. It takes about a minute.': 'खाते की ज़रूरत नहीं। लगभग एक मिनट लगेगा।',
  'litres': 'लीटर', 'family kits': 'परिवार किट', 'medical kits': 'मेडिकल किट', 'tarpaulin sets': 'तिरपाल सेट', 'clothing sets': 'कपड़ों के सेट', 'hygiene kits': 'स्वच्छता किट', 'teams': 'टीम',
  'In immediate danger? Call 112.': 'तुरंत ख़तरा है? 112 पर कॉल करें।',
};
export const Lang = createContext('en');
export const useT = () => { const lang = useContext(Lang); return (s) => (lang === 'hi' && hi[s]) || s; };
