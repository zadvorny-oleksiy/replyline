/**
 * Turns a visitor's question into search terms for the knowledge base: lower-cased words
 * without punctuation and common stop words (English and Ukrainian), de-duplicated.
 */
const STOP_WORDS = new Set(
  // English
  (
    "a an and are as at be but by can could do does did for from had has have how i if in is it " +
    "its me my of on or our please so tell than that the their them then there these they this " +
    "to us was we what when where which who whom why will with would you your yours about any " +
    "some get got want need know just also there here hi hello hey thanks thank " +
    // Ukrainian
    "а аби але в во де до є же з за зі й і із к ким кого коли котрий ли мені мене ми мій моя на " +
    "над не ні о об по при про та так також те ти то той ту у хто це ці цей ця чи що щоб як яка " +
    "які який яке я ви вам вас ваш ваша ваші ваше можна можу мені привіт дякую будь ласка скажіть"
  ).split(/\s+/),
);

const MAX_TERMS = 12;

export function extractSearchTerms(question: string): string[] {
  const words = question
    .toLowerCase()
    .normalize("NFKC")
    .replace(/['’ʼ]/g, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length >= 2 && !STOP_WORDS.has(word));
  return [...new Set(words)].slice(0, MAX_TERMS);
}
