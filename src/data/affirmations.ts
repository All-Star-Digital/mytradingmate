const affirmations = [
  "I am in control of my financial future.",
  "Every dollar I save brings me closer to freedom.",
  "I choose to spend mindfully and with purpose.",
  "My debt does not define me — my actions do.",
  "I am building wealth one smart decision at a time.",
  "Financial peace is worth every sacrifice.",
  "I deserve a life free from money stress.",
  "Today I choose progress over perfection.",
  "My budget is a tool of empowerment, not restriction.",
  "I am worthy of financial abundance.",
  "Small steps today create big results tomorrow.",
  "I release guilt about past money mistakes.",
  "I attract opportunities to grow my wealth.",
  "Discipline today means freedom tomorrow.",
  "I am grateful for what I have while working toward more.",
  "My net worth is growing every single day.",
  "I trust myself to make wise financial choices.",
  "Paying off debt is an act of self-love.",
  "I am breaking the cycle and building generational wealth.",
  "Consistency is my superpower.",
  "I celebrate every milestone, no matter how small.",
  "Money flows to me because I manage it well.",
  "I am becoming the person my future self will thank.",
  "My financial goals are achievable and within reach.",
  "I choose abundance over scarcity thinking.",
  "Every 'no' to impulse spending is a 'yes' to my dreams.",
  "I am patient with my journey and proud of my progress.",
  "Budgeting is not boring — it's brilliant.",
  "I am planting seeds today for a harvest tomorrow.",
  "My relationship with money improves every day.",
];

export function getDailyAffirmation(): string {
  const today = new Date();
  const dayOfYear = Math.floor(
    (today.getTime() - new Date(today.getFullYear(), 0, 0).getTime()) / 86400000
  );
  return affirmations[dayOfYear % affirmations.length];
}

export function getRandomAffirmation(exclude?: string): string {
  const filtered = exclude ? affirmations.filter(a => a !== exclude) : affirmations;
  return filtered[Math.floor(Math.random() * filtered.length)];
}
