# HSK 3.0 Vocabulary with English Translations

Official HSK 3.0 vocabulary list (levels 1–6, 7-9), parsed from CTI's PDF syllabus and
merged with English translations. Built for personal study / Anki import; shared in
case it's useful to others.

This is **not** an official CTI/Hanban product and is **not** affiliated with or
endorsed by them. HSK (汉语水平考试) is their exam; this repo only contains data
extracted and reorganized from their public syllabus, plus community translation
data (see Sources below).

## Columns

- **level**: HSK 3.0 level — `1`, `2`, `3`, `4`, `5`, `6`, or `7-9` for the
  combined advanced tier (HSK 3.0 does not split 7-9 further).
- **word**: term in simplified characters, as listed in the official syllabus.
- **pinyin**: pinyin with tone diacritics, as listed in the official syllabus.
- **english**: English gloss(es), semicolon-separated when a term has more than
  one sense under the same pinyin reading. Matched against the translation
  source below by word + pinyin; **not proofread by a human** — treat as a
  starting point, not a dictionary-quality translation.

## Quiz app

This repository also includes a React quiz for practicing the vocabulary by
HSK level. Choose a multiple-choice meaning quiz or write your own Chinese
sentence and compare it with a practice example. Answer choices explain the
word using its English gloss. Swipe left to move on; skipping an unanswered
word asks for confirmation and records it as missed so it can return for
review. Missed words are weighted more heavily in future quizzes. A level
cycles through its unrecognized words before starting another review cycle;
words become recognized after three correct answers in a row. You can toggle
pinyin on or off; that preference, review schedule, and practice history are
saved in this browser's local storage. Sentence practice checks that the target
appears, the sentence has enough Chinese characters and punctuation, and at
least one other HSK vocabulary word is recognized. It displays the recognized
words and their meanings, then asks the learner to judge whether the sentence
sounds natural. These checks cannot verify Chinese grammar or meaning. Examples
include an English translation and a breakdown of each word's meaning and role.
Open **View history** to search by word or meaning, filter by HSK level, sort
by recent practice, missed answers, success rate, or word, and review per-word
success rates and recognition streaks. Success rates include self-rated
sentence checks as well as meaning quizzes. The history list loads in pages so
large study records remain easy to browse.

Example sentences, pinyin, translations, and average HSK difficulty are loaded
from the bundled `hsk_vocab/sentences.ods` data, so examples work offline and
do not depend on a live internet service. The app selects sentences that
contain the target as a recognized vocabulary word and shows meanings for
other HSK words it can identify. If no matching sentence is available, it
falls back to built-in practice examples. Spreadsheet translations and
sentences have not been independently verified.

Open **Browse sentence audio** to search the full bundled sentence collection
by Chinese, pinyin, or English, filter by HSK level, and choose normal or slow
playback. Pinyin search ignores tone marks. Since the spreadsheet provides an
average HSK difficulty rather than a fixed level, the level filter uses the
rounded average. The same library and sentence data are available offline
inside the Android app. Start a listening quiz from the library to hear a
sentence and choose its English translation or type the sentence you hear.
Dictation checks the exact Chinese characters while ignoring spaces and
punctuation. To translate English prompts into Chinese, select **Translate a
sentence** on the home page; the selected HSK level determines the sentence
pool. Translation answers are self-rated because many different Chinese
sentences can express the same meaning. After answering, the example, pinyin,
and English meaning are shown.

Tap an HSK word, example sentence, or your own sentence to hear Mandarin
pronunciation through the device's text-to-speech engine. On Android, install
an offline Chinese voice in the system text-to-speech settings once; speech
playback then works without the app needing an internet connection. Speech
availability and voice quality depend on the device.

Open **Read a book** to import a text-based PDF, EPUB, or UTF-8 `.txt` book.
The reader extracts text locally, splits it into manageable pages, and stores
the book in IndexedDB so it remains available offline. Tap HSK words to see
their bundled pinyin and English glosses; tap several neighboring words to
view a phrase, a combined approximate gloss, and each word's dictionary
meanings. The combined gloss joins the first HSK meaning of each word in
Chinese order; it is not an automatic context-aware sentence translation.
Mark words as known or still learning; those choices and your reading position
are saved on the device and kept separate from quiz scores. PDF files made
from scanned images are not supported because they require OCR. The HSK
glosses can have multiple senses and are not proofread dictionary-quality
translations.

Run the app locally with Node.js:

```sh
npm install
npm run dev
```

To create a production build, run `npm run build`. The quiz uses the CSV files
and bundled sentence data in `hsk_vocab/`; no runtime data setup is needed.
After updating the spreadsheet, regenerate the bundled sentence file with
Python's standard library:

```sh
python scripts/convert_sentences.py
```

## Android app

This project is configured as a standalone Android app with Capacitor. Install
Android Studio (including its Android SDK) and Node.js, then run these commands
from the project folder:

```sh
npm install
npm run build
npx cap sync android
npx cap open android
```

The vocabulary CSVs are bundled with the app, and practice history is stored
locally on the phone. Imported books are saved in the app's local IndexedDB;
the PDF/EPUB parsing libraries are bundled with the app, so reading does not
need a network connection. For a personal install, use **Build > Build Bundle(s) /
APK(s) > Build APK(s)** in Android Studio. The debug APK is created at
`android/app/build/outputs/apk/debug/app-debug.apk`; transfer it to the phone
and open it to install. Android may ask you to allow installs from that file
source. For sharing or publishing, use **Build > Generate Signed Bundle / APK**
to create a signed release. After changing the quiz, run `npm run build` and
`npx cap sync android` before building the APK again.

The Android app also provides a **Wordwise word** home-screen widget. Add it
from your launcher's widget picker (usually by long-pressing an empty area of
the home screen), then drag it onto the screen. It shows a random word from
the bundled HSK levels with pinyin and an English meaning, and changes about
every two hours. Android may delay scheduled widget updates to save battery;
use **Next word** on the widget to change it immediately. Tapping the widget
opens the app. This widget is available in the installed Android app, not in
the browser version.

## Sources

- **Word list, pinyin, levels**: CTI (Chinese Test International) / Hanban,
  official HSK 3.0 Examination Syllabus (新版HSK考试大纲), published at
  https://www.chinesetest.cn/hsk. All rights to the original syllabus remain
  with CTI/Hanban; this repo republishes only the extracted word/level/pinyin
  data, not the original document, its layout, or its branding.
- **English translations**: [drkameleon/complete-hsk-vocabulary](https://github.com/drkameleon/complete-hsk-vocabulary)
  (MIT licensed), itself compiled from CC-CEDICT and other open sources.
  Not every term has a corresponding entry there
- **Example sentences**: `hsk_vocab/sentences.ods`, supplied with this project.
  Its provenance and reuse license have not been independently confirmed.

## License

The word/level/pinyin data is extracted from CTI/Hanban's official syllabus;
no explicit reuse license is published for it. It's included here as (a) a
compilation of individual facts (a word, its pinyin, its assigned level),
which are generally treated as unprotectable facts rather than creative
expression, and (b) reasonably necessary to enable independent study of a
public examination's requirements. If you are CTI/Hanban and have concerns
about this repo, please open an issue.

The English translation column is derived from the MIT-licensed
drkameleon/complete-hsk-vocabulary dataset

This project is unofficial and provided as-is, with no warranty of accuracy —
double-check anything you're relying on for an actual exam.
