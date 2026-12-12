// Multilingual alert templates: English, Hindi, Assamese, Bengali.
// NOTE: have a native speaker review these before real-world use.
const LANGS = ['en', 'hi', 'as', 'bn'];

const TYPES = {
  Landslide: { en: 'Landslide', hi: 'भूस्खलन', as: 'ভূমিস্খলন', bn: 'ভূমিধস' },
  Flood: { en: 'Flood', hi: 'बाढ़', as: 'বানপানী', bn: 'বন্যা' },
  'Road Blockage': { en: 'Road Blockage', hi: 'सड़क अवरोध', as: 'পথ অৱৰোধ', bn: 'রাস্তা অবরোধ' },
  'Heavy Rainfall': { en: 'Heavy Rainfall', hi: 'भारी वर्षा', as: 'প্ৰবল বৰষুণ', bn: 'ভারী বৃষ্টি' },
  'Damaged Bridge': { en: 'Damaged Bridge', hi: 'क्षतिग्रस्त पुल', as: 'ক্ষতিগ্ৰস্ত দলং', bn: 'ক্ষতিগ্রস্ত সেতু' },
  'Infrastructure Problem': {
    en: 'Infrastructure Problem',
    hi: 'बुनियादी ढांचे की समस्या',
    as: 'আন্তঃগাঁথনিৰ সমস্যা',
    bn: 'অবকাঠামোগত সমস্যা',
  },
};
const SEVERITY = {
  Low: { en: 'Low', hi: 'कम', as: 'কম', bn: 'কম' },
  Medium: { en: 'Medium', hi: 'मध्यम', as: 'মধ্যম', bn: 'মাঝারি' },
  High: { en: 'High', hi: 'उच्च', as: 'উচ্চ', bn: 'উচ্চ' },
  Critical: { en: 'Critical', hi: 'गंभीर', as: 'গুৰুতৰ', bn: 'গুরুতর' },
};
const LEVEL = {
  Heavy: { en: 'Heavy', hi: 'भारी', as: 'ভাৰী', bn: 'ভারী' },
  'Very Heavy': { en: 'Very heavy', hi: 'बहुत भारी', as: 'অতি ভাৰী', bn: 'অত্যন্ত ভারী' },
  'Extremely Heavy': { en: 'Extremely heavy', hi: 'अत्यधिक भारी', as: 'অত্যাধিক ভাৰী', bn: 'চরম ভারী' },
};
const CARGO = {
  Medicine: { en: 'medicines', hi: 'दवाइयाँ', as: 'ঔষধ', bn: 'ওষুধ' },
  Food: { en: 'food supplies', hi: 'खाद्य सामग्री', as: 'খাদ্যসামগ্ৰী', bn: 'খাদ্যসামগ্রী' },
};
const DICTS = { type: TYPES, severity: SEVERITY, level: LEVEL, cargo: CARGO };

const T = {
  incident_new: {
    title: {
      en: '{type} reported',
      hi: '{type} की सूचना',
      as: '{type}ৰ খবৰ',
      bn: '{type} রিপোর্ট করা হয়েছে',
    },
    message: {
      en: '{type} reported near {place} (Severity: {severity}).',
      hi: '{place} के पास {type} की सूचना मिली है (गंभीरता: {severity})।',
      as: '{place}ৰ ওচৰত {type}ৰ খবৰ পোৱা গৈছে (গুৰুত্ব: {severity})।',
      bn: '{place}-এর কাছে {type} রিপোর্ট করা হয়েছে (তীব্রতা: {severity})।',
    },
  },
  incident_resolved: {
    title: {
      en: '{type} resolved',
      hi: '{type} का समाधान हुआ',
      as: '{type} সমাধান হ\'ল',
      bn: '{type} সমাধান হয়েছে',
    },
    message: {
      en: '{type} near {place} has been marked resolved.',
      hi: '{place} के पास {type} की स्थिति सुलझा ली गई है।',
      as: '{place}ৰ ওচৰৰ {type} সমাধান হোৱা বুলি চিহ্নিত কৰা হৈছে।',
      bn: '{place}-এর কাছে {type} সমাধান হয়েছে বলে চিহ্নিত করা হয়েছে।',
    },
  },
  vehicle_blocked: {
    title: { en: 'Route blocked', hi: 'मार्ग अवरुद्ध', as: 'পথ অৱৰোধ', bn: 'পথ অবরুদ্ধ' },
    message: {
      en: 'Vehicle {vehicle} is held: {type} blocks its route near {place}. Choose an alternate route.',
      hi: 'वाहन {vehicle} रुका है: {place} के पास {type} के कारण मार्ग बंद है। वैकल्पिक मार्ग चुनें।',
      as: '{vehicle} যান ৰৈ আছে: {place}ৰ ওচৰত {type}ৰ কাৰণে পথ বন্ধ। বৈকল্পিক পথ বাছনি কৰক।',
      bn: 'যান {vehicle} আটকে আছে: {place}-এর কাছে {type}-এর কারণে পথ বন্ধ। বিকল্প পথ বেছে নিন।',
    },
  },
  vehicle_resumed: {
    title: { en: 'Route clear', hi: 'मार्ग साफ', as: 'পথ পৰিষ্কাৰ', bn: 'পথ পরিষ্কার' },
    message: {
      en: 'Vehicle {vehicle} has resumed its journey.',
      hi: 'वाहन {vehicle} ने यात्रा फिर शुरू कर दी है।',
      as: '{vehicle} যানে পুনৰ যাত্ৰা আৰম্ভ কৰিছে।',
      bn: 'যান {vehicle} আবার যাত্রা শুরু করেছে।',
    },
  },
  delivery_done: {
    title: { en: 'Delivery completed', hi: 'डिलीवरी पूर्ण', as: 'বিতৰণ সম্পূৰ্ণ', bn: 'ডেলিভারি সম্পন্ন' },
    message: {
      en: 'Vehicle {vehicle} completed delivery at {place}.',
      hi: 'वाहन {vehicle} ने {place} में डिलीवरी पूरी की।',
      as: '{vehicle} যানে {place}ত বিতৰণ সম্পূৰ্ণ কৰিছে।',
      bn: 'যান {vehicle} {place}-এ ডেলিভারি সম্পন্ন করেছে।',
    },
  },
  heavy_rain: {
    title: {
      en: 'Heavy rainfall warning',
      hi: 'भारी वर्षा की चेतावनी',
      as: 'প্ৰবল বৰষুণৰ সতৰ্কবাণী',
      bn: 'ভারী বৃষ্টির সতর্কতা',
    },
    message: {
      en: '{level} rainfall ({mm} mm in 24 h) expected near {place}. Expect delays and slippery roads.',
      hi: '{place} के पास {level} वर्षा (24 घंटे में {mm} मिमी) की संभावना है। देरी और फिसलन भरी सड़कों की आशंका।',
      as: '{place}ৰ ওচৰত {level} বৰষুণৰ (২৪ ঘণ্টাত {mm} মিমি) সম্ভাৱনা আছে। পলম আৰু পিছল পথৰ আশংকা।',
      bn: '{place}-এর কাছে {level} বৃষ্টির (২৪ ঘণ্টায় {mm} মিমি) সম্ভাবনা। দেরি ও পিচ্ছিল রাস্তার আশঙ্কা।',
    },
  },
  report_verified: {
    title: {
      en: 'Field report verified',
      hi: 'फ़ील्ड रिपोर्ट सत्यापित',
      as: 'ক্ষেত্ৰ প্ৰতিবেদন যাচাই হ\'ল',
      bn: 'ফিল্ড রিপোর্ট যাচাই হয়েছে',
    },
    message: {
      en: 'A field report of {type} near {place} was verified and added as an incident.',
      hi: '{place} के पास {type} की फ़ील्ड रिपोर्ट सत्यापित कर घटना के रूप में जोड़ी गई।',
      as: '{place}ৰ ওচৰৰ {type}ৰ ক্ষেত্ৰ প্ৰতিবেদন যাচাই কৰি ঘটনা হিচাপে যোগ কৰা হৈছে।',
      bn: '{place}-এর কাছে {type} সংক্রান্ত ফিল্ড রিপোর্ট যাচাই করে ঘটনা হিসেবে যোগ করা হয়েছে।',
    },
  },
  emergency_dispatch: {
    title: { en: 'Emergency dispatch', hi: 'आपातकालीन रवानगी', as: 'জৰুৰীকালীন প্ৰেৰণ', bn: 'জরুরি প্রেরণ' },
    message: {
      en: 'Vehicle {vehicle} dispatched with {cargo} to {place}.',
      hi: 'वाहन {vehicle} को {cargo} के साथ {place} के लिए रवाना किया गया।',
      as: '{vehicle} যানক {cargo} সহ {place}লৈ পঠিওৱা হৈছে।',
      bn: 'যান {vehicle} {cargo} সহ {place}-এর উদ্দেশে পাঠানো হয়েছে।',
    },
  },
};

function fill(tpl, vars, lang) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => {
    const v = vars[k];
    if (v === undefined || v === null) return '';
    const dict = DICTS[k];
    if (dict && dict[v]) return dict[v][lang];
    return String(v);
  });
}

/** -> { title: {en,hi,as,bn}, message: {en,hi,as,bn} } */
function localize(key, vars = {}) {
  const t = T[key];
  if (!t) throw new Error(`Unknown alert template: ${key}`);
  const title = {};
  const message = {};
  for (const l of LANGS) {
    title[l] = fill(t.title[l], vars, l);
    message[l] = fill(t.message[l], vars, l);
  }
  return { title, message };
}

module.exports = { localize, LANGS };