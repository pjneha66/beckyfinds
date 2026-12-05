import type { Devotional, TopicGuide, WorshipTrack } from "./types";

export const DAILY_DEVOTIONALS: Devotional[] = [
  {
    id: "dev-peace",
    title: "Peace That Surpasses Understanding",
    category: "Peace",
    reference: "Philippians 4:6–7",
    verseText:
      "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.",
    edition: "WEB",
    reflection:
      "Scripture does not ask us to pretend life has no weight; instead, it invites us to bring every burden into honest prayer with gratitude. God's peace stands like a sentry at the door of our hearts.",
    application:
      "Write down one worry you are carrying today and turn it into a two-sentence prayer of trust.",
    prayer:
      "Lord Jesus, guard my heart and mind today with your peace that goes beyond what I can explain. Amen.",
    attribution: "GracePath Curated Devotional (WEB Scripture)",
  },
  {
    id: "dev-shepherd",
    title: "Led Beside Still Waters",
    category: "Trust",
    reference: "Psalm 23:1–3",
    verseText:
      "Yahweh is my shepherd: I shall lack nothing. He makes me lie down in green pastures. He leads me beside still waters. He restores my soul.",
    edition: "WEB",
    reflection:
      "A shepherd knows the pace of the flock and where quiet water flows. Even when days feel rushed, God offers restoration to weary souls.",
    application:
      "Pause for three quiet minutes today without screens and read Psalm 23 slowly.",
    prayer:
      "Good Shepherd, restore my soul today and guide me in paths of righteousness for your name's sake. Amen.",
    attribution: "GracePath Curated Devotional (WEB Scripture)",
  },
];

export const TOPIC_GUIDES: TopicGuide[] = [
  {
    id: "topic-anxiety",
    topic: "Anxiety & Worry",
    summary: "Bringing restless thoughts to God in prayer and trusting His daily care.",
    passages: [
      {
        reference: "Matthew 6:34",
        text: "Therefore don't be anxious for tomorrow, for tomorrow will be anxious for itself. Each day's own evil is sufficient.",
        edition: "WEB",
      },
      {
        reference: "Philippians 4:6–7",
        text: "In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God.",
        edition: "WEB",
      },
    ],
    reflection:
      "Jesus acknowledges that each day has real challenges, yet invites us to live one day at a time in the Father's care. Note: spiritual resources complement, and do not replace, professional medical or mental health care.",
    prayer: "Lord, quiet my anxious thoughts and help me rest in your faithful care today. Amen.",
  },
  {
    id: "topic-forgiveness",
    topic: "Forgiveness & Grace",
    summary: "Receiving God's mercy and extending grace toward others.",
    passages: [
      {
        reference: "Matthew 6:12",
        text: "Forgive us our debts, as we also forgive our debtors.",
        edition: "WEB",
      },
      {
        reference: "Romans 8:1",
        text: "There is therefore now no condemnation to those who are in Christ Jesus, who don't walk according to the flesh, but according to the Spirit.",
        edition: "WEB",
      },
    ],
    reflection:
      "Forgiveness does not excuse harm, nor does it rush healing; it releases bitterness into God's hands because we ourselves live by grace.",
    prayer: "Merciful Father, help me receive your forgiveness and walk in grace toward others. Amen.",
  },
  {
    id: "topic-hope",
    topic: "Hope & Strength",
    summary: "Finding endurance and unshakeable hope in God's love.",
    passages: [
      {
        reference: "Romans 8:38–39",
        text: "For I am persuaded that neither death, nor life, nor angels... will be able to separate us from God's love which is in Christ Jesus our Lord.",
        edition: "WEB",
      },
      {
        reference: "Psalm 121:1–2",
        text: "I will lift up my eyes to the hills. Where does my help come from? My help comes from Yahweh, who made heaven and earth.",
        edition: "WEB",
      },
    ],
    reflection:
      "Christian hope is anchored not in easy circumstances, but in the unbreakable love of God revealed in Christ.",
    prayer: "God of hope, strengthen my heart and lift my eyes to your faithfulness. Amen.",
  },
];

export const WORSHIP_TRACKS: WorshipTrack[] = [
  {
    id: "amazing-grace",
    title: "Amazing Grace (John Newton, 1779)",
    tradition: "Shared / Traditional Hymn",
    category: "Hymn",
    durationLabel: "3:45",
    license: "Public Domain",
    lyricsExcerpt:
      "Amazing grace! How sweet the sound, that saved a wretch like me! I once was lost, but now am found, was blind, but now I see.",
    toneHz: 432,
  },
  {
    id: "be-thou-my-vision",
    title: "Be Thou My Vision (Ancient Irish Hymn)",
    tradition: "Shared / Celtic Christian",
    category: "Hymn",
    durationLabel: "4:10",
    license: "Public Domain (translated 1905/1912)",
    lyricsExcerpt:
      "Be Thou my Vision, O Lord of my heart; naught be all else to me, save that Thou art.",
    toneHz: 396,
  },
  {
    id: "veni-creator",
    title: "Veni Creator Spiritus (Chant Meditation)",
    tradition: "Catholic / Liturgical",
    category: "Chant",
    durationLabel: "5:00",
    license: "Public Domain",
    lyricsExcerpt:
      "Come, Holy Spirit, Creator blest, and in our souls take up Thy rest.",
    toneHz: 528,
  },
  {
    id: "jesus-prayer-stillness",
    title: "Stillness Bell & Contemplative Chime",
    tradition: "Orthodox / Contemplative",
    category: "Meditation",
    durationLabel: "5:00",
    license: "Built-in Web Audio Synthesis",
    lyricsExcerpt:
      "Gentle harmonic chime for silent prayer, Lectio Divina, or Jesus Prayer pacing.",
    toneHz: 440,
  },
];
