const classics = [
  [1342, 'Pride and Prejudice', 'Jane Austen', '9780141439518', 'Fiction'],
  [84, 'Frankenstein', 'Mary Shelley', '9780141439471', 'Gothic'],
  [1661, 'The Adventures of Sherlock Holmes', 'Arthur Conan Doyle', '9780140437713', 'Mystery'],
  [11, "Alice’s Adventures in Wonderland", 'Lewis Carroll', '9780141439761', 'Fantasy'],
  [1260, 'Jane Eyre', 'Charlotte Brontë', '9780141441146', 'Fiction'],
  [35, 'The Time Machine', 'H. G. Wells', '9780141439976', 'Science fiction'],
  [2701, 'Moby-Dick', 'Herman Melville', '9780142437247', 'Adventure'],
  [174, 'The Picture of Dorian Gray', 'Oscar Wilde', '9780141439570', 'Gothic'],
].map(([id, title, author, isbn, genre]) => ({
  id: 'pg:' + id, title, author, genre, book: String(id), access: 'read', source: 'Project Gutenberg',
  cover: 'https://covers.openlibrary.org/b/isbn/' + isbn + '-M.jpg?default=false',
  url: 'https://www.gutenberg.org/ebooks/' + id,
}));

const sherlockVolumes = [
  [244, 'A Study in Scarlet'],
  [2097, 'The Sign of the Four'],
  [2852, 'The Hound of the Baskervilles'],
  [3289, 'The Valley of Fear'],
  [1661, 'The Adventures of Sherlock Holmes'],
  [834, 'The Memoirs of Sherlock Holmes'],
  [108, 'The Return of Sherlock Holmes'],
  [2350, 'His Last Bow'],
  [69700, 'The Case-Book of Sherlock Holmes'],
].map(([id, title]) => ({
  id: 'pg:' + id, book: String(id), title, author: 'Arthur Conan Doyle',
  source: 'Project Gutenberg', access: 'read',
}));

const sources = [
  ['Project Gutenberg', 'Public-domain ebooks', 'https://www.gutenberg.org/'],
  ['Standard Ebooks', 'Edited public-domain editions', 'https://standardebooks.org/'],
  ['Open Library', 'Catalog and digital lending', 'https://openlibrary.org/'],
  ['Libby', 'Library-card borrowing', 'https://libbyapp.com/interview/welcome'],
  ['Baen Free Library', 'Free science fiction and fantasy', 'https://www.baen.com/allbooks/category/index/id/2012'],
  ['Internet Archive', 'Digitized books and research', 'https://archive.org/'],
  ['ManyBooks', 'Free and discounted ebooks', 'https://manybooks.net/'],
  ['Smashwords', 'Independent ebooks', 'https://www.smashwords.com/'],
  ['HathiTrust Digital Library', 'Academic and historical collections', 'https://www.hathitrust.org/'],
  ['Google Books', 'Bibliographic search and previews', 'https://books.google.com/'],
  ['Faded Page', 'Public-domain books in Canada', 'https://www.fadedpage.com/'],
  ['EpubBooks', 'Public-domain EPUB editions', 'https://www.epubbooks.com/'],
  ['Library of Congress', 'Research catalog', 'https://catalog.loc.gov/'],
  ['BookSpry', 'Ebook promotions', 'https://www.bookspry.com/'],
  ['The Fussy Librarian', 'Free ebook offers', 'https://www.thefussylibrarian.com/'],
  ['My Book Cave', 'Free and discounted ebooks', 'https://mybookcave.com/'],
  ['Gutenberg collection at Internet Archive', 'Catalog mirror', 'https://archive.org/details/gutenberg'],
  ['Gutenberg in the Wayback Machine', 'Archived catalog', 'https://web.archive.org/web/20261107011234/https://www.gutenberg.org/ebooks/search/'],
  ['Gutenberg in Kiwix', 'Offline library catalog', 'https://browse.library.kiwix.org/#lang=&category=gutenberg'],
  ['GITenberg', 'Book text repositories', 'https://github.com/GITenberg'],
  ['Bookracy', 'Search service currently unavailable', 'https://bookracy.com/'],
  ['Anna’s Archive', 'Search unavailable in Book Flock', 'https://annas-archive.gl/search'],
];

export { classics, sherlockVolumes, sources };
