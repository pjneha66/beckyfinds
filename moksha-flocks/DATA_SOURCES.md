# Data sources

| Collection | Pinned source | Imported scope |
| --- | --- | --- |
| Bhagavad Gita | [Gita Data v1](https://github.com/ravisiyer/gita-data/tree/710247be849cd03009e42a75b16d7cc7635a2bfb/data/v1) | 18 chapters, 701 numbered Sanskrit records in this edition. The edition includes the additional opening verse in chapter 13. |
| Valmiki Ramayana | [Itihāsa Dutt corpus](https://github.com/rahular/itihasa/blob/a9e3807cdd20d46a0757f6d94760b92eefd46464/res/ramayana.json) | 4 digitized volumes, 642 chapters, 19,371 aligned Sanskrit and English passages. |
| Mahabharata | [Itihāsa Dutt corpus](https://github.com/rahular/itihasa/blob/a9e3807cdd20d46a0757f6d94760b92eefd46464/res/mahabharata.json) | 9 digitized volumes, 2,110 chapters, 73,659 aligned Sanskrit and English passages. |

Itihāsa preserves a specific edition. Some passages combine source material or have OCR or alignment errors. Browse labels preserve the corpus chapter number and available sub-parva name. Passage positions are local to this corpus. See the [authors' paper](https://aclanthology.org/2021.wat-1.22/) for extraction and alignment details.

To reproduce the import, run `sh scripts/fetch-scriptures.sh <source-directory>` and then `pnpm import:scriptures <source-directory>`. The importer normalizes Unicode, checks identity and alignment, prints counts and refuses to replace changed files without review.

The Gita library also links to the [1905 Annie Besant and Bhagavan Das edition](https://archive.org/details/bhagavadgitawith00londiala) as a separate English reading edition on Internet Archive. Its scans are hosted by Internet Archive. The in-app Sanskrit text preserves its own edition and numbering.
