const common = new Set('about after and are being but could during for from has have how into its just new officially scene that the their then there they this was were what when where which who will with would you your'.split(' '));
const teaser = /\b(?:finally explains|what happened|confirms where|details have emerged|spoilers ahead|read (?:the )?full (?:story|article)|everything (?:we|you) know)\b/i;
const reportedAction = /\b(?:abduct\w*|kidnap\w*|cast(?:ing)?|released?|releas(?:es|ing)|renew\w*|cancel\w*|announc\w*|reveal\w*|confirm\w*|gross\w*|earn\w*|win|won|delay\w*|open\w*|premier\w*|introduc\w*|return\w*)\b/i;

function words(text) {
  return (text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter(word => word.length > 2 && !common.has(word));
}

export function summarizePost(title, text, fallback = '') {
  const topics = new Set(words(title));
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'sentence' });
  const candidates = [...segmenter.segment(text.replace(/\s+/g, ' '))]
    .map(({ segment }) => segment.trim()
      .replace(/\s+([,.;?!:])/g, '$1')
      .replace(/^That['’]s where things get interesting, as /i, '')
      .replace(/,?\s+as (?:he|she|they) name-drops?\b.*$/i, '.'))
    .filter(sentence => sentence.length >= 35 && sentence.length <= 310 && !teaser.test(sentence) && !sentence.endsWith(':'))
    .map((sentence, index) => {
      const tokens = new Set(words(sentence));
      const overlap = [...topics].filter(word => tokens.has(word)).length;
      const specificity = Number(reportedAction.test(sentence)) * 3 + Number(/\b\d+\b/.test(sentence))
        + Number(/\b(?:abduct|kidnap)\w*\b/i.test(sentence)) * 6;
      const score = overlap * 2 + specificity - (overlap >= Math.max(topics.size - 1, 4) ? 6 : 0)
        - (/^(?:it|he|she|they|this|that)\b/i.test(sentence) ? 3 : 0)
        - (/\b(?:could|might|speculat\w*|rumou?r\w*)\b/i.test(sentence) ? 2 : 0);
      return { sentence, score, index };
    });
  candidates.sort((a, b) => b.score - a.score || a.index - b.index);
  return candidates.find(candidate => candidate.score > 0)?.sentence || fallback.trim();
}
