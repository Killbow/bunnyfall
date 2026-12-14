# Design notes: Quests

Longer notes on rules, balance and design, moved out of the source files' header comments. Each section is named
after the file it describes; the file's own header keeps a one-line summary.

## `src/quests/translate.js`

BUNNYFALL: translates a quest script (the DFU QuestMachine's .txt) into a quest file (src/quests/questLaw.js), and
proves the translation by compiling it back (compile.js): `scriptShape(compileQuest(file))` must equal
`scriptShape(script)`. Pure: the tool (tools/questTranslate.mjs) reads the files and passes the tables in.

It reads a script the way the machine's parser does (src/systems/quest/parser.js), so a translated file keeps
every block boundary the script had:
- `Quest:` and `DisplayName:` become slug and title; other head lines (`Messages: 32`, comments) are not read.
- QRC message blocks become `messages`, in the script's order, each with its header word (`QuestorOffer`) kept.
- QBN resource lines go to `cast` where the compiler writes them back as they were; one it would not (a symbol
  declared twice, a lower-case keyword) stays a one-line script block, which the parser reads as a resource again.
- Every task block becomes a script stage `{ head, do }`; a line no action template reads is kept as `{ raw }`.
- `order` keeps the script's order of resources and tasks where they were mixed.
