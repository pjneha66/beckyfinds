export function bookSections(text) {
  const start = /^\*\*\* +START OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[\s\S]*?\*\*\*[^\S\n]*$/im.exec(text);
  if (!start) return { content: text, notices: '' };
  const body = text.slice(start.index + start[0].length);
  const end = /^\*\*\* +END OF (?:THE|THIS) PROJECT GUTENBERG EBOOK[\s\S]*?\*\*\*[^\S\n]*$/im.exec(body);
  return {
    content: (end ? body.slice(0, end.index) : body).trim(),
    notices: [text.slice(0, start.index).trim(), end ? body.slice(end.index + end[0].length).trim() : ''].filter(Boolean).join('\n\n'),
  };
}

function heading(block, titles) {
  const text = block.replace(/\s+/g, ' ').trim();
  if (text.length > 110 || !text) return '';
  const normalized = text.toLowerCase().replace(/^(?:[ivxlcdm]+|\d+)[.)]?\s+/i, '');
  if (titles.has(normalized)) return text;
  if (/^(?:chapter|part|book)\s+(?:\d+|[ivxlcdm]+)\b/i.test(text)) return text;
  if (text === text.toUpperCase() && /^[IVXLCDM]{1,9}[.)]\s+\p{L}/u.test(text)) {
    return text.toLowerCase().replace(/(^|\s)\p{L}/gu, value => value.toUpperCase()).replace(/^[ivxlcdm]+/i, value => value.toUpperCase());
  }
  return '';
}

export function readingPages(text) {
  const blocks = text.replace(/\r\n?/g, '\n').split(/\n\s*\n/).map(value => value.trim()).filter(Boolean);
  const contents = blocks.findIndex(value => /^(?:table of )?contents$/i.test(value));
  const toc = contents >= 0 ? blocks[contents + 1]?.split('\n') ?? [] : [];
  const titles = new Set(toc.map(line => line.trim().toLowerCase().replace(/^(?:[ivxlcdm]+|\d+)[.)]?\s+/i, '')).filter(Boolean));
  const chapterHeading = value => heading(value, titles);
  let first = blocks.findIndex(chapterHeading);
  if (first >= 0 && contents >= 0 && contents < first) {
    const initial = chapterHeading(blocks[first]).toLowerCase();
    const later = blocks.findIndex((value, index) => index > first && chapterHeading(value).toLowerCase() === initial);
    if (later >= 0) first = later;
  }
  let front = '';
  if (first > 0 && blocks.slice(0, first).some(value => /^(?:table of )?contents$/i.test(value))) {
    front = blocks.splice(0, first).join('\n\n');
  }
  const pages = [];
  const chapters = [];
  let current = { title: '', paragraphs: [] };
  let size = 0;
  function finish() {
    if (current.title || current.paragraphs.length) pages.push(current);
    current = { title: '', paragraphs: [] };
    size = 0;
  }
  for (const block of blocks) {
    const title = chapterHeading(block);
    if (title) {
      finish();
      chapters.push({ title, page: pages.length });
      current.title = title;
      continue;
    }
    const clean = block.replace(/\s+/g, ' ').trim();
    if (size + clean.length > 3900 && size) finish();
    current.paragraphs.push(clean);
    size += clean.length;
  }
  finish();
  return { pages, chapters, front };
}
