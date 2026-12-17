/** Answers used when Gemini is off, slow or out of quota. [pattern, en, hi] */
const ANSWERS = [
  [/safe|temperature|kharab|spoil|fridge temp|how long|सुरक्षित|ख़?राब|कितनी देर/i,
    'Cooked food is safest when eaten within 4 hours, or within 2 hours in hot weather. Keep it covered, above 60°C or below 5°C. If it smells sour or has been out too long, please do not donate it.',
    'पका खाना 4 घंटे के भीतर, गर्मी में 2 घंटे के भीतर सबसे सुरक्षित है। इसे ढककर 60°C से ऊपर या 5°C से नीचे रखें। खट्टी गंध आए या बहुत देर बाहर रहा हो तो दान न करें।'],
  [/verif|document|approve|reject|सत्याप|दस्तावेज़?/i,
    'Open Verification in the menu to upload documents or see your status. If they were rejected, the reason is shown there, and you can submit again after 24 hours, up to 3 rejections.',
    'दस्तावेज़ अपलोड करने या स्थिति देखने के लिए मेन्यू में "सत्यापन" खोलें। अस्वीकार होने पर कारण वहीं दिखेगा, और 24 घंटे बाद फिर जमा कर सकते हैं, अधिकतम 3 बार।'],
  [/code|otp|qr|कोड/i,
    'Codes prove each handover. The donor shows the pickup code and the NGO shows the delivery code. The volunteer types it or scans the QR, then adds a photo. Never share a code by phone.',
    'कोड हर हैंडओवर का प्रमाण है। दाता पिकअप कोड दिखाता है और NGO डिलीवरी कोड। स्वयंसेवक कोड डालता है या QR स्कैन करता है और फ़ोटो जोड़ता है। फ़ोन पर कोड न बताएँ।'],
  [/trust|score|rating|भरोसा|स्कोर|रेटिंग/i,
    'Your trust score rises with on-time pickups, completed rescues and good ratings. It falls with late cancellations, dropped pickups and upheld complaints. Open Trust score to see every change.',
    'समय पर पिकअप, पूरे रेस्क्यू और अच्छी रेटिंग से भरोसा स्कोर बढ़ता है। देर से रद्द करने, पिकअप छोड़ने और सही पाई गई शिकायत से घटता है। हर बदलाव "भरोसा स्कोर" में देखें।'],
  [/certificate|badge|impact|प्रमाणपत्र|बैज|प्रभाव/i,
    'Open Impact wallet to see your meals and badges and to download a certificate for each completed rescue. Its QR code opens a public page that proves it is real.',
    'अपनी थालियाँ, बैज और हर पूरे रेस्क्यू का प्रमाणपत्र देखने के लिए "प्रभाव वॉलेट" खोलें। उसका QR कोड एक सार्वजनिक पेज खोलता है जो उसकी पुष्टि करता है।'],
  [/event|wedding|shaadi|शादी|कार्यक्रम/i,
    'Add your event under Events before it starts. Nearby NGOs and volunteers are alerted 2 hours before it ends, so they are ready for the surplus.',
    'कार्यक्रम शुरू होने से पहले उसे "कार्यक्रम" में जोड़ें। ख़त्म होने से 2 घंटे पहले पास के NGO और स्वयंसेवकों को सूचना जाती है।'],
  [/donat|post|give food|daan|दान|पोस्ट/i,
    'Tap Donate, then take a photo, speak, or fill in the form. Check the details and post. We offer it to the best-placed NGO, and a volunteer collects it.',
    '"दान करें" दबाएँ, फिर फ़ोटो लें, बोलें या फ़ॉर्म भरें। जानकारी जाँचकर पोस्ट करें। हम सबसे उपयुक्त NGO को ऑफ़र करते हैं और स्वयंसेवक खाना ले जाता है।'],
  [/offer|accept|pickup|deliver|ऑफ़?र|पिकअप|डिलीवरी/i,
    'New offers appear under Offers with a timer. Accept to see the exact address. If you do not answer in time, the offer goes to the next person.',
    'नए ऑफ़र "ऑफ़र" में टाइमर के साथ दिखते हैं। स्वीकार करने पर सही पता दिखता है। समय पर जवाब न देने पर ऑफ़र अगले व्यक्ति को जाता है।'],
];
const DEFAULT = [
  'I can help with donating food, offers and pickups, codes, verification, trust scores, certificates and food safety. What would you like to know?',
  'मैं खाना दान करने, ऑफ़र और पिकअप, कोड, सत्यापन, भरोसा स्कोर, प्रमाणपत्र और खाद्य सुरक्षा में मदद कर सकता हूँ। आप क्या जानना चाहते हैं?',
];
export function fallbackAnswer(message, language = 'en') {
  const hit = ANSWERS.find(([re]) => re.test(message));
  const i = language === 'hi' ? 1 : 0;
  return hit ? hit[i + 1] : DEFAULT[i];
}
