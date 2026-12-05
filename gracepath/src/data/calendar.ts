export interface LiturgicalSeason {
  name: string;
  color: string;
  hex: string;
  description: string;
}

export const LITURGICAL_SEASONS: LiturgicalSeason[] = [
  { name: "Advent", color: "Violet / Purple", hex: "#5B3A70", description: "Four weeks of hopeful preparation for the coming of Christ." },
  { name: "Christmas", color: "White / Gold", hex: "#B89A60", description: "Celebrating the Nativity of Jesus, the Word made flesh." },
  { name: "Lent", color: "Violet / Purple", hex: "#5B3A70", description: "Forty days of prayer, fasting, and repentance leading to Holy Week." },
  { name: "Easter", color: "White / Gold", hex: "#B89A60", description: "Fifty days rejoicing in the Resurrection through Pentecost." },
  { name: "Pentecost & Ordinary Time", color: "Red / Green", hex: "#2E6F40", description: "Growing in discipleship and life in the Holy Spirit." },
];

/** Anonymous Gregorian Easter algorithm (Meeus/Jones/Butcher). */
export function calculateWesternEaster(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

export function getFeastDatesForYear(year: number) {
  const easter = calculateWesternEaster(year);
  const addDays = (base: Date, days: number) => {
    const d = new Date(base);
    d.setDate(d.getDate() + days);
    return d;
  };
  return [
    { name: "Epiphany", date: new Date(year, 0, 6), tradition: "Western / Shared" },
    { name: "Ash Wednesday", date: addDays(easter, -46), tradition: "Western Liturgical" },
    { name: "Palm Sunday", date: addDays(easter, -7), tradition: "Shared" },
    { name: "Good Friday", date: addDays(easter, -2), tradition: "Shared" },
    { name: "Easter Sunday (Western)", date: easter, tradition: "Western / Gregorian" },
    { name: "Ascension Day", date: addDays(easter, 39), tradition: "Shared" },
    { name: "Pentecost Sunday", date: addDays(easter, 49), tradition: "Shared" },
    { name: "All Saints' Day", date: new Date(year, 10, 1), tradition: "Western / Catholic / Anglican" },
    { name: "Christmas Day", date: new Date(year, 11, 25), tradition: "Shared (Gregorian)" },
  ];
}

export const STATIONS_OF_THE_CROSS = [
  { station: 1, title: "Jesus is condemned to death", basis: "Scriptural (Mark 15:15)", reflection: "Jesus stands silent before unjust judgment out of love for us." },
  { station: 2, title: "Jesus carries His cross", basis: "Scriptural (John 19:17)", reflection: "He takes up the cross willingly for our salvation." },
  { station: 3, title: "Jesus falls the first time", basis: "Traditional", reflection: "In human weakness, Christ shares the weight of our burdens." },
  { station: 4, title: "Jesus meets His mother Mary", basis: "Traditional", reflection: "A sword of sorrow pierces Mary's heart (cf. Luke 2:35)." },
  { station: 5, title: "Simon of Cyrene helps carry the cross", basis: "Scriptural (Luke 23:26)", reflection: "We are called to bear one another's burdens." },
  { station: 6, title: "Veronica wipes the face of Jesus", basis: "Traditional", reflection: "Small acts of compassion reflect the face of Christ." },
  { station: 7, title: "Jesus falls the second time", basis: "Traditional", reflection: "Christ rises again when strength seems exhausted." },
  { station: 8, title: "Jesus meets the women of Jerusalem", basis: "Scriptural (Luke 23:27–31)", reflection: "Even in suffering, Jesus consoles those who weep." },
  { station: 9, title: "Jesus falls the third time", basis: "Traditional", reflection: "Perseverance continues even at the point of collapse." },
  { station: 10, title: "Jesus is stripped of His garments", basis: "Scriptural (John 19:23–24)", reflection: "He empties Himself completely for our sake." },
  { station: 11, title: "Jesus is nailed to the cross", basis: "Scriptural (Luke 23:33–34)", reflection: "'Father, forgive them, for they don't know what they are doing.'" },
  { station: 12, title: "Jesus dies on the cross", basis: "Scriptural (Luke 23:44–46)", reflection: "'Into your hands I commit my spirit.'" },
  { station: 13, title: "Jesus is taken down from the cross", basis: "Scriptural (John 19:38–40)", reflection: "Grief held in faith by Joseph of Arimathea and the disciples." },
  { station: 14, title: "Jesus is laid in the tomb", basis: "Scriptural (John 19:41–42)", reflection: "In the silence of the tomb, hope awaits Easter morning." },
];

export const DIVINE_MERCY_PRAYERS = {
  opening: "You expired, Jesus, but the source of life gushed forth for souls, and the ocean of mercy opened up for the whole world.",
  eternalFather: "Eternal Father, I offer you the Body and Blood, Soul and Divinity of Your Dearly Beloved Son, Our Lord, Jesus Christ, in atonement for our sins and those of the whole world.",
  sorrowfulPassion: "For the sake of His sorrowful Passion, have mercy on us and on the whole world.",
  closingHolyGod: "Holy God, Holy Mighty One, Holy Immortal One, have mercy on us and on the whole world. (Repeat 3 times)",
};

export const SAINTS_AND_HISTORY = [
  { name: "St. Athanasius of Alexandria", period: "c. 296–373", tradition: "Shared / Early Church", summary: "Defended the full divinity of Christ at the Council of Nicaea (325) and authored 'On the Incarnation'." },
  { name: "St. Augustine of Hippo", period: "354–430", tradition: "Catholic / Protestant / Anglican", summary: "Bishop and theologian whose 'Confessions' ('Our hearts are restless until they rest in You') shaped Western Christianity." },
  { name: "St. Francis of Assisi", period: "c. 1181–1226", tradition: "Catholic / Ecumenical", summary: "Embraced gospel simplicity, care for the poor, and gratitude for God's creation." },
  { name: "Julian of Norwich", period: "c. 1343–1416", tradition: "Anglican / Catholic", summary: "English mystic who wrote 'Revelations of Divine Love': 'All shall be well, and all manner of thing shall be well.'" },
  { name: "Martin Luther", period: "1483–1546", tradition: "Protestant / Lutheran", summary: "German Reformer who translated the Bible into German and emphasized justification by grace through faith." },
];
