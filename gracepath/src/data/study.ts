export interface ReadingPlan {
  id: string;
  title: string;
  durationDays: number;
  description: string;
  days: { day: number; reference: string; focus: string; href: string }[];
}

export const READING_PLANS: ReadingPlan[] = [
  {
    id: "psalms-comfort",
    title: "7-Day Psalms of Comfort",
    durationDays: 7,
    description: "A gentle week in the Psalms for peace, shelter, and trust.",
    days: [
      { day: 1, reference: "Psalm 23", focus: "The Lord is my shepherd", href: "/bible?book=psalms&chapter=23" },
      { day: 2, reference: "Psalm 91", focus: "Dwelling in the shelter of the Most High", href: "/bible?book=psalms&chapter=91" },
      { day: 3, reference: "Psalm 121", focus: "My help comes from the Maker of heaven and earth", href: "/bible?book=psalms&chapter=121" },
      { day: 4, reference: "Proverbs 3:5–7", focus: "Trust in the Lord with all your heart", href: "/bible?book=proverbs&chapter=3" },
      { day: 5, reference: "Matthew 5:1–16", focus: "The Beatitudes & light of the world", href: "/bible?book=matthew&chapter=5" },
      { day: 6, reference: "John 14:1–27", focus: "My peace I give to you", href: "/bible?book=john&chapter=14" },
      { day: 7, reference: "Philippians 4:4–13", focus: "Rejoice and guard your heart in peace", href: "/bible?book=philippians&chapter=4" },
    ],
  },
  {
    id: "gospel-foundations",
    title: "5-Day Foundations of Grace",
    durationDays: 5,
    description: "Core New Testament passages on God's love, prayer, and life in Christ.",
    days: [
      { day: 1, reference: "John 1:1–14", focus: "The Word became flesh", href: "/bible?book=john&chapter=1" },
      { day: 2, reference: "John 3:16–17", focus: "God so loved the world", href: "/bible?book=john&chapter=3" },
      { day: 3, reference: "Matthew 6:9–34", focus: "The Lord's Prayer & daily trust", href: "/bible?book=matthew&chapter=6" },
      { day: 4, reference: "Romans 8:1–39", focus: "Nothing separates us from God's love", href: "/bible?book=romans&chapter=8" },
      { day: 5, reference: "1 Corinthians 13", focus: "The way of love", href: "/bible?book=1corinthians&chapter=13" },
    ],
  },
];

export interface WordStudyEntry {
  id: string;
  term: string;
  original: string;
  transliteration: string;
  language: "Greek" | "Hebrew";
  meaning: string;
  verses: string[];
  note: string;
}

export const WORD_STUDIES: WordStudyEntry[] = [
  {
    id: "charis",
    term: "Grace",
    original: "χάρις",
    transliteration: "charis",
    language: "Greek",
    meaning: "Unmerited favor, kindness, gift, or gracious care freely given by God.",
    verses: ["John 1:14", "Romans 3:24", "Ephesians 2:8"],
    note: "Central to the New Testament message: salvation and spiritual life are received as a gift, not earned.",
  },
  {
    id: "agape",
    term: "Love",
    original: "ἀγάπη",
    transliteration: "agapē",
    language: "Greek",
    meaning: "Self-giving, faithful, sacrificial love that seeks the good of the other.",
    verses: ["John 3:16", "1 Corinthians 13:4–8", "Romans 8:39"],
    note: "Used in the New Testament for God's love for humanity and Christ's command to love neighbor and enemy.",
  },
  {
    id: "shalom",
    term: "Peace",
    original: "שָׁלוֹם",
    transliteration: "shalōm",
    language: "Hebrew",
    meaning: "Wholeness, completeness, well-being, harmony, and peace with God and neighbor.",
    verses: ["Numbers 6:24–26", "Psalm 23", "John 14:27"],
    note: "More than the absence of conflict; shalom describes flourishing life restored under God's care.",
  },
  {
    id: "hesed",
    term: "Loving-kindness / Steadfast Love",
    original: "חֶסֶד",
    transliteration: "ḥeseḏ",
    language: "Hebrew",
    meaning: "Covenant loyalty, steadfast mercy, and faithful love that endures.",
    verses: ["Psalm 23:6", "Psalm 136:1", "Lamentations 3:22"],
    note: "Frequently translated as 'mercy' (KJV) or 'loving kindness' (WEB) throughout the Psalms.",
  },
  {
    id: "logos",
    term: "Word",
    original: "λόγος",
    transliteration: "logos",
    language: "Greek",
    meaning: "Word, message, reason, or divine self-expression.",
    verses: ["John 1:1", "John 1:14"],
    note: "John 1 identifies Jesus as the eternal Logos who became flesh and dwelt among us.",
  },
];

export interface JesusEvent {
  id: string;
  title: string;
  period: string;
  references: string;
  location: string;
  summary: string;
  chronologyNote?: string;
}

export const LIFE_OF_JESUS: JesusEvent[] = [
  { id: "annunciation", title: "The Annunciation", period: "Before Birth", references: "Luke 1:26–38", location: "Nazareth", summary: "The angel Gabriel announces to Mary that she will conceive Jesus by the Holy Spirit." },
  { id: "nativity", title: "The Nativity", period: "Birth", references: "Luke 2:1–20; Matthew 1:18–25", location: "Bethlehem", summary: "Jesus is born in Bethlehem and laid in a manger; shepherds and magi visit.", chronologyNote: "Exact year (c. 6–4 BC) is inferred by historians." },
  { id: "baptism", title: "Baptism in the Jordan", period: "Beginning of Ministry", references: "Matthew 3:13–17; Mark 1:9–11", location: "Jordan River", summary: "John baptizes Jesus; the Spirit descends like a dove and the Father speaks." },
  { id: "sermon-mount", title: "Sermon on the Mount", period: "Galilean Ministry", references: "Matthew 5–7", location: "Galilee", summary: "Jesus teaches the Beatitudes, the Lord's Prayer, and love of enemies." },
  { id: "transfiguration", title: "The Transfiguration", period: "Galilean Ministry", references: "Matthew 17:1–9; Luke 9:28–36", location: "High mountain (trad. Tabor or Hermon)", summary: "Jesus's face shines before Peter, James, and John alongside Moses and Elijah." },
  { id: "last-supper", title: "The Last Supper", period: "Holy Week", references: "Luke 22:14–20; John 13–17", location: "Jerusalem", summary: "Jesus washes the disciples' feet and institutes the Eucharist / Lord's Supper." },
  { id: "crucifixion", title: "Crucifixion & Burial", period: "Good Friday", references: "Matthew 27; Mark 15; Luke 23; John 19", location: "Golgotha, Jerusalem", summary: "Jesus gives His life on the cross and is laid in a tomb." },
  { id: "resurrection", title: "The Resurrection", period: "Easter", references: "Matthew 28; Luke 24; John 20", location: "Jerusalem", summary: "On the third day, the tomb is empty and the risen Christ appears to His followers." },
  { id: "ascension", title: "The Ascension", period: "40 Days after Easter", references: "Luke 24:50–53; Acts 1:6–11", location: "Mount of Olives", summary: "Jesus blesses His disciples and ascends, promising the Holy Spirit." },
];

export const MIRACLES_AND_PARABLES = [
  { id: "cana", kind: "Miracle", title: "Water Turned to Wine at Cana", reference: "John 2:1–11", summary: "Jesus's first sign, revealing His glory at a wedding feast." },
  { id: "feeding-5000", kind: "Miracle", title: "Feeding the Five Thousand", reference: "John 6:1–14; Matthew 14:13–21", summary: "Jesus multiplies five loaves and two fish to feed a multitude." },
  { id: "lazarus", kind: "Miracle", title: "Raising of Lazarus", reference: "John 11:1–44", summary: "Jesus declares 'I am the resurrection and the life' and raises Lazarus." },
  { id: "good-samaritan", kind: "Parable", title: "The Good Samaritan", reference: "Luke 10:25–37", summary: "Teaches that our neighbor is anyone in need, regardless of boundary." },
  { id: "prodigal-son", kind: "Parable", title: "The Prodigal Son", reference: "Luke 15:11–32", summary: "Pictures the Father's extravagant mercy welcoming the lost home." },
  { id: "sower", kind: "Parable", title: "The Parable of the Sower", reference: "Matthew 13:1–23", summary: "The seed is the word of the Kingdom falling on different hearts." },
  { id: "mustard-seed", kind: "Parable", title: "The Mustard Seed", reference: "Matthew 13:31–32", summary: "The smallest seed grows into a great tree where birds find shelter." },
];

export const BIBLICAL_CHARACTERS = [
  { id: "abraham", name: "Abraham", role: "Patriarch", references: "Genesis 12–25; Romans 4", summary: "Called by God to leave Ur and trusted God's promise of a blessing for all nations." },
  { id: "moses", name: "Moses", role: "Prophet & Lawgiver", references: "Exodus 2–Deuteronomy 34", summary: "Led Israel out of Egypt through the Red Sea and received the Ten Commandments at Sinai." },
  { id: "ruth", name: "Ruth", role: "Moabite Ancestor of David", references: "Book of Ruth; Matthew 1:5", summary: "Known for faithful loyalty ('Where you go, I will go') and included in Jesus's genealogy." },
  { id: "david", name: "King David", role: "King & Psalmist", references: "1–2 Samuel; Psalms", summary: "Shepherd-king of Israel, author of many Psalms, and ancestor of Jesus." },
  { id: "mary", name: "Mary of Nazareth", role: "Mother of Jesus", references: "Luke 1–2; John 19:25–27; Acts 1:14", summary: "Responded in faith ('Let it be to me according to your word') and stood at the cross." },
  { id: "peter", name: "Simon Peter", role: "Apostle", references: "Gospels; Acts 1–12; 1–2 Peter", summary: "Fisherman of Galilee who confessed Jesus as the Christ and strengthened the early Church." },
  { id: "mary-magdalene", name: "Mary Magdalene", role: "Disciple & First Witness", references: "Luke 8:2; John 20:1–18", summary: "Faithful follower of Jesus and the first witness to proclaim the Resurrection." },
  { id: "paul", name: "Paul of Tarsus", role: "Apostle to the Gentiles", references: "Acts 9–28; Romans–Philemon", summary: "Transformed on the Damascus road; carried the Gospel across the Mediterranean." },
];

export const BIBLE_TIMELINE = [
  { era: "Creation & Patriarchs", approx: "Primeval / c. 2000–1800 BC (narrative)", books: "Genesis", summary: "Creation, Abraham, Isaac, Jacob, and Joseph in Egypt." },
  { era: "Exodus & Wilderness", approx: "c. 15th–13th century BC (debated)", books: "Exodus–Deuteronomy", summary: "Deliverance from Egypt, Sinai covenant, and journey toward Canaan." },
  { era: "Judges & Monarchy", approx: "c. 1200–930 BC", books: "Joshua–1 Kings 11; Psalms", summary: "Settlement, Judges, Saul, David, and Solomon's Temple." },
  { era: "Divided Kingdoms & Exile", approx: "930–539 BC", books: "Kings, Chronicles, Prophets", summary: "Israel and Judah; Assyrian and Babylonian exiles." },
  { era: "Return & Second Temple", approx: "539 BC–1st century AD", books: "Ezra, Nehemiah, Maccabees (Deut.)", summary: "Rebuilding Jerusalem and awaiting the Messiah." },
  { era: "Jesus & Early Church", approx: "c. 4 BC–100 AD", books: "Gospels, Acts, Epistles, Revelation", summary: "Ministry, death, and resurrection of Jesus; growth of the Church." },
];

export const BIBLICAL_LOCATIONS = [
  { id: "jerusalem", name: "Jerusalem", x: 52, y: 68, region: "Judea", verses: "Psalm 122; Luke 24", note: "City of David, Temple, Last Supper, Crucifixion, and Resurrection." },
  { id: "bethlehem", name: "Bethlehem", x: 50, y: 74, region: "Judea", verses: "Micah 5:2; Luke 2:4", note: "Birthplace of David and Jesus." },
  { id: "nazareth", name: "Nazareth", x: 50, y: 38, region: "Galilee", verses: "Luke 1:26; Matthew 2:23", note: "Home of Mary and Joseph where Jesus grew up." },
  { id: "galilee", name: "Sea of Galilee", x: 58, y: 34, region: "Galilee", verses: "Matthew 4:18; Mark 4:39", note: "Center of Jesus's ministry, teaching, and calling of fishermen." },
  { id: "egypt", name: "Egypt (Nile Delta)", x: 18, y: 84, region: "North Africa", verses: "Exodus 12; Matthew 2:13", note: "Israel's sojourn and the Holy Family's refuge." },
  { id: "antioch", name: "Antioch", x: 64, y: 16, region: "Syria", verses: "Acts 11:26", note: "Where followers of Jesus were first called 'Christians'." },
  { id: "rome", name: "Rome", x: 14, y: 20, region: "Italy", verses: "Acts 28; Romans 1", note: "Paul's final ministry and letter to the Roman church." },
];
