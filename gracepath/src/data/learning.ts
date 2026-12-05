export const CHILDRENS_STORIES = [
  {
    id: "creation",
    title: "God Makes a Beautiful World",
    reference: "Genesis 1",
    age: "Ages 4–10",
    story: "In the beginning, God spoke light into the darkness. He painted the sky, filled the seas with swimming fish, planted tall trees, and made every animal. Best of all, God made people in His own image and called everything very good!",
  },
  {
    id: "david",
    title: "David and the Good Shepherd",
    reference: "1 Samuel 17; Psalm 23",
    age: "Ages 5–11",
    story: "Young David watched over sheep in the green hills. He learned that just as he cared for his little lambs, God watched over him—even when facing a giant named Goliath.",
  },
  {
    id: "good-samaritan-kids",
    title: "The Kind Neighbor",
    reference: "Luke 10:25–37",
    age: "Ages 4–10",
    story: "Jesus told a story about a traveler who was hurt on the road. Others walked by, but a Samaritan stopped, bandaged his wounds, and made sure he was safe. Jesus says: 'Go and show kindness like that!'",
  },
];

export interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  reference: string;
  explanation: string;
}

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  {
    id: "q1",
    question: "In Psalm 23, what does the psalmist say about the Lord?",
    options: ["The Lord is my shepherd", "The Lord is a distant king", "The Lord only watches from afar", "The Lord demands gold"],
    correctIndex: 0,
    reference: "Psalm 23:1",
    explanation: "Psalm 23 opens with 'Yahweh is my shepherd: I shall lack nothing.'",
  },
  {
    id: "q2",
    question: "In 1 Corinthians 13, which three remain—faith, hope, and love—and which is the greatest?",
    options: ["Faith", "Hope", "Love", "Knowledge"],
    correctIndex: 2,
    reference: "1 Corinthians 13:13",
    explanation: "'But now faith, hope, and love remain—these three. The greatest of these is love.'",
  },
  {
    id: "q3",
    question: "Where did Jesus teach the Beatitudes ('Blessed are the poor in spirit...')?",
    options: ["In a boat on the Jordan", "On the Sermon on the Mount", "In Athens", "In Rome"],
    correctIndex: 1,
    reference: "Matthew 5:1–12",
    explanation: "Matthew 5 records Jesus teaching the Beatitudes on a mountainside in Galilee.",
  },
  {
    id: "q4",
    question: "According to Philippians 4:6–7, what guards our hearts and thoughts when we pray with thanksgiving?",
    options: ["The peace of God", "Human cleverness", "Silence alone", "Fear"],
    correctIndex: 0,
    reference: "Philippians 4:7",
    explanation: "'And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.'",
  },
  {
    id: "q5",
    question: "Where were followers of Jesus first called 'Christians'?",
    options: ["Bethlehem", "Antioch", "Babylon", "Nazareth"],
    correctIndex: 1,
    reference: "Acts 11:26",
    explanation: "Acts 11:26 records: 'The disciples were first called Christians in Antioch.'",
  },
];

export const MEMORIZATION_CARDS = [
  { id: "mem-john316", reference: "John 3:16", edition: "WEB", text: "For God so loved the world, that he gave his one and only Son, that whoever believes in him should not perish, but have eternal life.", blankWord: "loved" },
  { id: "mem-ps231", reference: "Psalm 23:1", edition: "WEB", text: "Yahweh is my shepherd: I shall lack nothing.", blankWord: "shepherd" },
  { id: "mem-prov35", reference: "Proverbs 3:5", edition: "WEB", text: "Trust in Yahweh with all your heart, and don't lean on your own understanding.", blankWord: "heart" },
  { id: "mem-phil413", reference: "Philippians 4:13", edition: "WEB", text: "I can do all things through Christ, who strengthens me.", blankWord: "strengthens" },
];

export const PILGRIMAGE_SITES = [
  { name: "Church of the Holy Sepulchre", location: "Jerusalem", tradition: "Shared / Catholic / Orthodox", note: "Traditional site of Golgotha and the empty tomb." },
  { name: "Church of the Nativity", location: "Bethlehem", tradition: "Shared / Catholic / Orthodox", note: "Historic basilica marking the traditional birthplace of Jesus." },
  { name: "Basilica of the Annunciation", location: "Nazareth", tradition: "Catholic / Shared", note: "Marks the traditional site where Gabriel appeared to Mary." },
  { name: "Santiago de Compostela", location: "Galicia, Spain", tradition: "Catholic / Ecumenical Pilgrims", note: "Historic terminus of the Camino de Santiago." },
  { name: "Basilica of Our Lady of Good Health", location: "Velankanni, India", tradition: "Catholic / Indian Christian", note: "Major Marian pilgrimage shrine in Tamil Nadu, India." },
  { name: "Basilica of Bom Jesus", location: "Old Goa, India", tradition: "Catholic / UNESCO Heritage", note: "16th-century basilica preserving the relics of St. Francis Xavier." },
];
