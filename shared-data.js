(function (global) {
  "use strict";

  const COUNTABLE_PRAYERS = [
    { key: "Fajr", en: "Fajr", ar: "الفجر", countable: true },
    { key: "Sunrise", en: "Sunrise", ar: "الشروق", countable: false },
    { key: "Dhuhr", en: "Dhuhr", ar: "الظهر", countable: true },
    { key: "Asr", en: "Asr", ar: "العصر", countable: true },
    { key: "Maghrib", en: "Maghrib", ar: "المغرب", countable: true },
    { key: "Isha", en: "Isha", ar: "العشاء", countable: true }
  ];

  const ADHAN_PRESETS = [
    {
      id: "makkah1",
      labelEn: "Adhan 1 (Classic)",
      labelAr: "الأذان 1 (كلاسيك)",
      url: "https://www.islamcan.com/audio/adhan/azan1.mp3"
    },
    {
      id: "makkah2",
      labelEn: "Adhan 2 (Calm)",
      labelAr: "الأذان 2 (هادئ)",
      url: "https://www.islamcan.com/audio/adhan/azan2.mp3"
    }
  ];

  const DUAS_BY_CATEGORY = {
    morning: [
      "أَصْبَحْنَا وَأَصْبَحَ الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ",
      "اللَّهُمَّ بِكَ أَصْبَحْنَا، وَبِكَ أَمْسَيْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ النُّشُورُ",
      "اللَّهُمَّ إِنِّي أَسْأَلُكَ عِلْمًا نَافِعًا، وَرِزْقًا طَيِّبًا، وَعَمَلًا مُتَقَبَّلًا",
      "اللَّهُمَّ عَافِنِي فِي بَدَنِي، اللَّهُمَّ عَافِنِي فِي سَمْعِي، اللَّهُمَّ عَافِنِي فِي بَصَرِي"
    ],
    evening: [
      "أَمْسَيْنَا وَأَمْسَى الْمُلْكُ لِلَّهِ، وَالْحَمْدُ لِلَّهِ، لَا إِلَهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ",
      "اللَّهُمَّ بِكَ أَمْسَيْنَا، وَبِكَ أَصْبَحْنَا، وَبِكَ نَحْيَا، وَبِكَ نَمُوتُ، وَإِلَيْكَ الْمَصِيرُ",
      "أَعُوذُ بِكَلِمَاتِ اللَّهِ التَّامَّاتِ مِنْ شَرِّ مَا خَلَقَ",
      "اللَّهُمَّ إِنِّي أَسْأَلُكَ الْعَفْوَ وَالْعَافِيَةَ فِي الدُّنْيَا وَالآخِرَةِ"
    ],
    general: [
      "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
      "يَا حَيُّ يَا قَيُّومُ بِرَحْمَتِكَ أَسْتَغِيثُ، أَصْلِحْ لِي شَأْنِي كُلَّهُ",
      "اللَّهُمَّ أَعِنِّي عَلَى ذِكْرِكَ وَشُكْرِكَ وَحُسْنِ عِبَادَتِكَ",
      "رَبِّ اشْرَحْ لِي صَدْرِي وَيَسِّرْ لِي أَمْرِي",
      "اللَّهُمَّ اكْفِنِي بِحَلَالِكَ عَنْ حَرَامِكَ، وَأَغْنِنِي بِفَضْلِكَ عَمَّنْ سِوَاكَ",
      "رَبِّ اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ"
    ],
    tasbih: [
      "سُبْحَانَ اللَّهِ وَبِحَمْدِهِ ، سُبْحَانَ اللَّهِ الْعَظِيمِ",
      "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
      "لَا إِلَهَ إِلَّا أَنْتَ سُبْحَانَكَ إِنِّي كُنْتُ مِنَ الظَّالِمِينَ",
      "أَسْتَغْفِرُ اللَّهَ الْعَظِيمَ وَأَتُوبُ إِلَيْهِ",
      "اللَّهُمَّ صَلِّ وَسَلِّمْ عَلَى نَبِيِّنَا مُحَمَّدٍ",
      "حَسْبُنَا اللَّهُ وَنِعْمَ الْوَكِيلُ",
      "لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ الْعَلِيِّ الْعَظِيمِ",
      "سُبْحَانَ اللَّهِ، وَالْحَمْدُ لِلَّهِ، وَلَا إِلَهَ إِلَّا اللَّهُ، وَاللَّهُ أَكْبَرُ"
    ]
  };

  function getDuasForCategory(category) {
    if (category && category !== "all" && Array.isArray(DUAS_BY_CATEGORY[category])) {
      return DUAS_BY_CATEGORY[category];
    }
    return [
      ...DUAS_BY_CATEGORY.tasbih,
      ...DUAS_BY_CATEGORY.general,
      ...DUAS_BY_CATEGORY.morning,
      ...DUAS_BY_CATEGORY.evening
    ];
  }

  function getAdhanUrls(presetId, customUrl) {
    const urls = [];
    if (customUrl && /^https?:\/\//i.test(customUrl)) {
      urls.push(customUrl);
    }
    const chosen = ADHAN_PRESETS.find((p) => p.id === presetId);
    if (chosen && !urls.includes(chosen.url)) urls.push(chosen.url);
    ADHAN_PRESETS.forEach((p) => {
      if (!urls.includes(p.url)) urls.push(p.url);
    });
    return urls;
  }

  global.DAYMARK_SHARED = {
    COUNTABLE_PRAYERS,
    ADHAN_PRESETS,
    DUAS_BY_CATEGORY,
    getDuasForCategory,
    getAdhanUrls
  };
})(typeof self !== "undefined" ? self : window);
