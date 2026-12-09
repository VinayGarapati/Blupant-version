import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';

const resources = {
  en: {
    translation: {
      appName: 'Blupant',
      tagline: 'Healthcare assistance & care coordination',
      chooseLanguage: 'Choose your language',
      continue: 'Continue',
      sendOtp: 'Send OTP',
      verifyOtp: 'Verify',
      enterMobile: 'Enter your mobile number',
      bookAssistance: 'Book assistance',
      ourServices: 'Our services',
      home: 'Home',
      bookings: 'Bookings',
      help: 'Help',
      profile: 'Profile',
      jobs: 'Jobs',
      earnings: 'Earnings',
      inventory: 'Inventory',
      orders: 'Orders',
      offlineBanner: 'You appear to be offline. Showing last confirmed state.',
      retry: 'Retry',
      demoNotice: 'Demo prototype — fictional records & simulated external integrations.',
    },
  },
  te: {
    translation: {
      appName: 'బ్లూపాంట్ (Blupant)',
      tagline: 'ఆరోగ్య సహాయం మరియు సేవల సమన్వయం',
      chooseLanguage: 'మీ భాషను ఎంచుకోండి',
      continue: 'కొనసాగండి',
      sendOtp: 'OTP పంపండి',
      verifyOtp: 'ధృవీకరించండి',
      enterMobile: 'మీ మొబైల్ నంబర్‌ను నమోదు చేయండి',
      bookAssistance: 'సహాయం బుక్ చేయండి',
      ourServices: 'మా సేవలు',
      home: 'హోమ్',
      bookings: 'బుకింగ్‌లు',
      help: 'సహాయం',
      profile: 'ప్రొఫైల్',
      jobs: 'పనులు',
      earnings: 'ఆదాయం',
      inventory: 'ఇన్వెంటరీ',
      orders: 'ఆర్డర్లు',
      offlineBanner: 'మీరు ఆఫ్‌లైన్‌లో ఉన్నారు. చివరి నిర్ధారించిన స్థితి చూపబడుతోంది.',
      retry: 'మళ్లీ ప్రయత్నించండి',
      demoNotice: 'డెమో ప్రోటోటైప్ — నమూనా వివరాలు మాత్రమే.',
    },
  },
  hi: {
    translation: {
      appName: 'ब्लूपैंट (Blupant)',
      tagline: 'स्वास्थ्य सहायता और देखभाल समन्वय',
      chooseLanguage: 'अपनी भाषा चुनें',
      continue: 'जारी रखें',
      sendOtp: 'OTP भेजें',
      verifyOtp: 'सत्यापित करें',
      enterMobile: 'अपना मोबाइल नंबर दर्ज करें',
      bookAssistance: 'सहायता बुक करें',
      ourServices: 'हमारी सेवाएं',
      home: 'होम',
      bookings: 'बुकिंग',
      help: 'मदद',
      profile: 'प्रोफ़ाइल',
      jobs: 'कार्य',
      earnings: 'कमाई',
      inventory: 'इन्वेंटरी',
      orders: 'ऑर्डर',
      offlineBanner: 'आप ऑफ़लाइन प्रतीत होते हैं। अंतिम पुष्टि की गई स्थिति दिखाई जा रही है।',
      retry: 'पुनः प्रयास करें',
      demoNotice: 'डेमो प्रोटोटाइप — केवल काल्पनिक डेटा और सिम्युलेटेड सेवाएं।',
    },
  },
};

const savedLang = typeof window !== 'undefined' ? window.localStorage.getItem('blupant_lang') || 'en' : 'en';

i18n.use(initReactI18next).init({
  resources,
  lng: savedLang,
  fallbackLng: 'en',
  interpolation: { escapeValue: false },
});

export default i18n;

