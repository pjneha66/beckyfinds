import type { Prayer } from "./types";

export const PRAYERS: Prayer[] = [
  {
    id: "lords-prayer",
    title: "The Lord's Prayer",
    tradition: "All Christians",
    category: "Scriptural",
    source: "Matthew 6:9–13 (WEB / Ecumenical traditional form)",
    text: `Our Father in heaven,
hallowed be your name.
Your kingdom come,
your will be done,
on earth as it is in heaven.
Give us today our daily bread.
Forgive us our trespasses,
as we forgive those who trespass against us.
Lead us not into temptation,
but deliver us from evil.
For yours is the kingdom, the power, and the glory,
now and forever. Amen.`,
  },
  {
    id: "morning-offering",
    title: "Morning Prayer of Gratitude",
    tradition: "All Christians",
    category: "Daily",
    source: "Traditional Christian Morning Devotion",
    text: `Heavenly Father, thank you for the gift of this new day.
Guide my steps in truth, guard my words in love, and strengthen my hands for service.
May I walk by faith and live by your grace in every conversation and task today.
Through Jesus Christ our Lord. Amen.`,
  },
  {
    id: "evening-peace",
    title: "Evening Prayer for Rest",
    tradition: "All Christians",
    category: "Daily",
    source: "Traditional Christian Night Prayer",
    text: `Lord Jesus Christ, as the day draws to a close, I place my work, my worries, and my loved ones into your hands.
Forgive where I fell short today, heal what is weary, and grant peaceful rest under the shadow of your wings. Amen.`,
  },
  {
    id: "apostles-creed",
    title: "The Apostles' Creed",
    tradition: "All Christians",
    category: "Creed",
    source: "Historic Ecumenical Creed (Western Tradition)",
    text: `I believe in God, the Father almighty, Creator of heaven and earth,
and in Jesus Christ, his only Son, our Lord,
who was conceived by the Holy Spirit, born of the Virgin Mary,
suffered under Pontius Pilate, was crucified, died, and was buried;
he descended into hell; on the third day he rose again from the dead;
he ascended into heaven, and is seated at the right hand of God the Father almighty;
from there he will come to judge the living and the dead.
I believe in the Holy Spirit, the holy catholic Church,
the communion of saints, the forgiveness of sins,
the resurrection of the body, and life everlasting. Amen.`,
  },
  {
    id: "nicene-creed",
    title: "The Nicene-Constantinopolitan Creed",
    tradition: "All Christians",
    category: "Creed",
    source: "First Council of Nicaea (325) & Constantinople (381)",
    text: `We believe in one God, the Father, the Almighty, maker of heaven and earth, of all that is, seen and unseen.
We believe in one Lord, Jesus Christ, the only Son of God, eternally begotten of the Father, God from God, Light from Light, true God from true God, begotten, not made, of one Being with the Father; through him all things were made.
For us and for our salvation he came down from heaven, was incarnate of the Holy Spirit and the Virgin Mary and became truly human.
For our sake he was crucified under Pontius Pilate; he suffered death and was buried.
On the third day he rose again in accordance with the Scriptures; he ascended into heaven and is seated at the right hand of the Father.
He will come again in glory to judge the living and the dead, and his kingdom will have no end.
We believe in the Holy Spirit, the Lord, the giver of life, who proceeds from the Father, who with the Father and the Son is worshipped and glorified, who has spoken through the prophets.
We believe in one holy catholic and apostolic Church. We acknowledge one baptism for the forgiveness of sins. We look for the resurrection of the dead, and the life of the world to come. Amen.`,
  },
  {
    id: "hail-mary",
    title: "Hail Mary (Ave Maria)",
    tradition: "Catholic",
    category: "Marian",
    source: "Luke 1:28, 42 & Traditional Catholic Prayer",
    text: `Hail Mary, full of grace, the Lord is with thee.
Blessed art thou among women, and blessed is the fruit of thy womb, Jesus.
Holy Mary, Mother of God, pray for us sinners, now and at the hour of our death. Amen.`,
  },
  {
    id: "glory-be",
    title: "Glory Be (Doxology)",
    tradition: "Catholic",
    category: "Daily",
    source: "Traditional Christian Doxology",
    text: `Glory be to the Father, and to the Son, and to the Holy Spirit;
as it was in the beginning, is now, and ever shall be, world without end. Amen.`,
  },
  {
    id: "jesus-prayer",
    title: "The Jesus Prayer",
    tradition: "Eastern Orthodox",
    category: "Orthodox",
    source: "Eastern Christian Hesychast Tradition (cf. Luke 18:13)",
    text: `Lord Jesus Christ, Son of God, have mercy on me, a sinner.`,
  },
  {
    id: "serenity-prayer",
    title: "The Serenity Prayer",
    tradition: "Protestant",
    category: "Peace",
    source: "Attributed to Reinhold Niebuhr (short traditional form)",
    text: `God, grant me the serenity to accept the things I cannot change,
the courage to change the things I can,
and the wisdom to know the difference. Amen.`,
  },
];
