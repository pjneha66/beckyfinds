export const DAILY_PROMPTS = [
  "What can you set down today?",
  "Name one thing that felt good this week.",
  "What would make today a little lighter?",
  "Who or what are you grateful for right now?",
  "What do you want to make room for?",
  "Where do you need a pause today?",
  "What is one small thing you can finish?",
  "What is worth keeping from this week?",
] as const;

export function getDailyPrompt(date = new Date()): string {
  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - startOfYear.getTime()) / 86_400_000);
  return DAILY_PROMPTS[((dayOfYear % DAILY_PROMPTS.length) + DAILY_PROMPTS.length) % DAILY_PROMPTS.length];
}
