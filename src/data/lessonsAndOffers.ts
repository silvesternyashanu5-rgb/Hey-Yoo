export interface LanguageLesson {
  id: string;
  greeting: string;
  language: string;
  sizeLabel: string;
  phrases: { phrase: string; meaning: string }[];
}

export const LANGUAGE_LESSONS: LanguageLesson[] = [
  {
    id: 'en',
    greeting: 'Hello',
    language: 'English',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Hello! How are you?', meaning: 'Friendly greeting' },
      { phrase: 'Talk anytime on Hey Yoo.', meaning: 'Quick invitation' },
      { phrase: 'Thank you very much.', meaning: 'Expressing gratitude' },
    ],
  },
  {
    id: 'zh',
    greeting: '你好',
    language: 'Mandarin Chinese',
    sizeLabel: 'Free · 1.7 KB · TXT',
    phrases: [
      { phrase: '你好 (Nǐ hǎo)', meaning: 'Hello' },
      { phrase: '你最近怎么样？(Nǐ zuìjìn zěnmeyàng?)', meaning: 'How have you been?' },
      { phrase: '谢谢 (Xièxie)', meaning: 'Thank you' },
    ],
  },
  {
    id: 'ja',
    greeting: 'こんにちは',
    language: 'Japanese',
    sizeLabel: 'Free · 1.8 KB · TXT',
    phrases: [
      { phrase: 'こんにちは (Konnichiwa)', meaning: 'Hello' },
      { phrase: 'お元気ですか？(Ogenki desu ka?)', meaning: 'How are you?' },
      { phrase: 'ありがとうございます (Arigatō gozaimasu)', meaning: 'Thank you' },
    ],
  },
  {
    id: 'sn',
    greeting: 'Mhoro',
    language: 'Shona',
    sizeLabel: 'Free · 1.2 KB · TXT',
    phrases: [
      { phrase: 'Mhoro! Wakadini?', meaning: 'Hello! How are you?' },
      { phrase: 'Ndiripo, makadiiwo?', meaning: 'I am well, and how are you?' },
      { phrase: 'Tatenda chaizvo.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'es',
    greeting: 'Hola',
    language: 'Spanish',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: '¡Hola! ¿Cómo estás?', meaning: 'Hello! How are you?' },
      { phrase: 'Mucho gusto.', meaning: 'Nice to meet you.' },
      { phrase: 'Muchas gracias.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'sw',
    greeting: 'Habari',
    language: 'Swahili',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Habari yako?', meaning: 'How are you?' },
      { phrase: 'Nzuri sana, asante.', meaning: 'Very good, thank you.' },
      { phrase: 'Karibu sana.', meaning: 'You are very welcome.' },
    ],
  },
  {
    id: 'fr',
    greeting: 'Français',
    language: 'French',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Bonjour ! Comment ça va ?', meaning: 'Hello! How are you?' },
      { phrase: 'À très bientôt.', meaning: 'See you very soon.' },
      { phrase: 'Merci beaucoup.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'pt',
    greeting: 'Português',
    language: 'Portuguese',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Olá! Tudo bem?', meaning: 'Hello! How is everything?' },
      { phrase: 'Muito obrigado.', meaning: 'Thank you very much.' },
      { phrase: 'Até logo!', meaning: 'See you soon!' },
    ],
  },
  {
    id: 'ar',
    greeting: 'العربية',
    language: 'Arabic',
    sizeLabel: 'Free · 1.2 KB · TXT',
    phrases: [
      { phrase: 'مرحباً! كيف حالك؟ (Marhaban! Kayfa haluk?)', meaning: 'Hello! How are you?' },
      { phrase: 'شكراً جزيلاً (Shukran jazilan)', meaning: 'Thank you very much' },
    ],
  },
  {
    id: 'hi',
    greeting: 'हिन्दी',
    language: 'Hindi',
    sizeLabel: 'Free · 1.4 KB · TXT',
    phrases: [
      { phrase: 'नमस्ते! आप कैसे हैं? (Namaste! Aap kaise hain?)', meaning: 'Hello! How are you?' },
      { phrase: 'धन्यवाद (Dhanyavaad)', meaning: 'Thank you' },
    ],
  },
  {
    id: 'de',
    greeting: 'Deutsch',
    language: 'German',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Hallo! Wie geht es dir?', meaning: 'Hello! How are you?' },
      { phrase: 'Vielen Dank.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'it',
    greeting: 'Italiano',
    language: 'Italian',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Ciao! Come stai?', meaning: 'Hello! How are you?' },
      { phrase: 'Grazie mille.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'tr',
    greeting: 'Türkçe',
    language: 'Turkish',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Merhaba! Nasılsın?', meaning: 'Hello! How are you?' },
      { phrase: 'Çok teşekkür ederim.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'ur',
    greeting: 'اردو',
    language: 'Urdu',
    sizeLabel: 'Free · 1.3 KB · TXT',
    phrases: [
      { phrase: 'السلام علیکم! آپ کیسے ہیں؟', meaning: 'Peace be upon you! How are you?' },
      { phrase: 'بہت شکریہ', meaning: 'Thank you very much' },
    ],
  },
  {
    id: 'bn',
    greeting: 'বাংলা',
    language: 'Bengali',
    sizeLabel: 'Free · 1.5 KB · TXT',
    phrases: [
      { phrase: 'হ্যালো! কেমন আছেন?', meaning: 'Hello! How are you?' },
      { phrase: 'অনেক ধন্যবাদ।', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'id',
    greeting: 'Bahasa Indonesia',
    language: 'Indonesian',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Halo! Apa kabar?', meaning: 'Hello! How are you?' },
      { phrase: 'Terima kasih banyak.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'vi',
    greeting: 'Tiếng Việt',
    language: 'Vietnamese',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Xin chào! Bạn khỏe không?', meaning: 'Hello! How are you?' },
      { phrase: 'Cảm ơn rất nhiều.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'th',
    greeting: 'ไทย',
    language: 'Thai',
    sizeLabel: 'Free · 1.2 KB · TXT',
    phrases: [
      { phrase: 'สวัสดีครับ/ค่ะ (Sawatdee)', meaning: 'Hello' },
      { phrase: 'ขอบคุณมาก (Khop khun mak)', meaning: 'Thank you very much' },
    ],
  },
  {
    id: 'ha',
    greeting: 'Hausa',
    language: 'Hausa',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Sannu! Yaya kake?', meaning: 'Hello! How are you?' },
      { phrase: 'Na gode sosai.', meaning: 'Thank you very much.' },
    ],
  },
  {
    id: 'so',
    greeting: 'Soomaali',
    language: 'Somali',
    sizeLabel: 'Free · 1.1 KB · TXT',
    phrases: [
      { phrase: 'Salaan! Sidee tahay?', meaning: 'Hello! How are you?' },
      { phrase: 'Mahadsanid.', meaning: 'Thank you.' },
    ],
  },
];

export const JAIS_LANGUAGES = LANGUAGE_LESSONS.map((l) => l.language);

export interface SponsoredOffer {
  id: string;
  sponsor: string;
  title: string;
  description: string;
  cta: string;
  imageUrl: string;
  imageAlt: string;
  details: string;
}

export const SPONSORED_OFFERS: SponsoredOffer[] = [
  {
    id: 'netconnect',
    sponsor: 'SPONSORED · NETCONNECT',
    title: 'Unlimited data weekends',
    description: 'Stay connected all weekend long with bundles from just $2.',
    cta: 'Get bundle',
    imageUrl: '/src/assets/images/offer_unlimited_data_1797888998194.jpg',
    imageAlt: 'Smartphone resting on an oak desk showing messaging apps',
    details: 'Unlimited weekend messaging and voice/video calling data on NetConnect prepaid and postpaid SIMs.',
  },
  {
    id: 'market-basket',
    sponsor: 'SPONSORED · MARKET BASKET',
    title: 'Fresh groceries delivered',
    description: 'Order before noon and get same-day delivery to your door.',
    cta: 'Shop now',
    imageUrl: '/src/assets/images/offer_fresh_groceries_1797888997881.jpg',
    imageAlt: 'Fresh leafy greens, bell peppers, tomatoes, and citrus in wooden crates',
    details: 'Farm-fresh produce, pantry staples, and same-day doorstep delivery across metro neighborhoods.',
  },
  {
    id: 'payfast',
    sponsor: 'SPONSORED · PAYFAST',
    title: 'Send money home instantly',
    description: 'Zero fees on your first three transfers.',
    cta: 'Send now',
    imageUrl: '/src/assets/images/offer_money_transfer_1797888998851.jpg',
    imageAlt: 'Hands holding a dark payment card over an open laptop',
    details: 'Fast cross-border mobile wallet and bank transfers with transparent exchange rates.',
  },
];
