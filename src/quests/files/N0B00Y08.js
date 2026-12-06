// Translated from vendor/dfu-quests/Quests/N0B00Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B00Y08",
  "title": "Cast the Sleep spell",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B00Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "sleep",
        "text": "Cast Sleep on _warrior_ at _castle_ in __castle_, and no other spell",
        "done": {
          "task": "_out_"
        },
        "mark": "_castle_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ at the Mages Guild of ___qgiver_",
        "open": {
          "task": "_out_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_warrior_ dropped into a deep sleep on the spot, and the Guild kept a friend.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_warrior_ is still awake, and still cursed.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_warrior_": {
      "person": "face 219 group Group_5.0 female remote"
    },
    "_witch_": {
      "person": "face 218 factiontype Witches_Coven female remote"
    },
    "_castle_": {
      "place": "remote house1"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "pc at _castle_ set _S.05_ ",
        "restrain foe _F.00_ ",
        "create npc at _castle_ ",
        "place foe _F.00_ at _castle_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _out_ ",
        "give pc _gold_ ",
        "change repute with _witch_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and not _out_ ",
        "clear _qgclicked_ _S.02_ "
      ]
    },
    {
      "head": "_out_ task:",
      "do": [
        "say 1011 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "cast Sleep spell do _out_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                          Noble _warrior_ has",
        "<ce>                  sponsored the Guild in many of our",
        "<ce>                   enterprises, and as we have made",
        "<ce>                   enemies, so has %g. We have word",
        "<ce>                   from %g2 courier that a witch has",
        "<ce>                  cursed %g2 with unending insomnia.",
        "<ce>                    A simple Sleep spell would cure",
        "<ce>                    %g2 -- perhaps you are willing",
        "<ce>                     and able to cast it? I would",
        "<ce>                    willingly pay you _gold_ gold.",
        "                                     <--->",
        "<ce>                   If you are capable of casting the",
        "<ce>                   standard circinate spell Sleep, a",
        "<ce>                    friend of the Guild is in need.",
        "<ce>                          _warrior_ has been",
        "<ce>                     cursed and is in need of that",
        "<ce>                       somniferous spell. I can",
        "<ce>                     offer you _gold_ gold pieces",
        "<ce>                     in exchange for this service."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        I see. %oth, Sleep is a",
        "<ce>                   relatively simple spell. It would",
        "<ce>                   probably do you well to learn it."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Very good. Now, I told the courier",
        "<ce>                  that we wouldn't use any spell but",
        "<ce>                          Sleep on _warrior_.",
        "<ce>                  Given %g2 previous experience with",
        "<ce>                  cursed spells, you can hardly blame",
        "<ce>                   %g2 for this anxiety. You'll find",
        "<ce>                         _warrior_ in _castle_",
        "<ce>                        in __castle_. _warrior_",
        "<ce>                   will be the well-armored one. Be",
        "<ce>                 certain to be back in =queston_ days,",
        "<ce>                    with our friend in sound sopor."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         I hear that _warrior_",
        "<ce>                   dropped into sublime torpescence",
        "<ce>                    right on %g3 feet. I do hope %g",
        "<ce>                  wakes before next New Life. As for",
        "<ce>                         you, my fine %ra, you",
        "<ce>                   have certainly earned your _gold_",
        "<ce>                             gold pieces."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Poor _warrior_ has been awake for days. I think %g3 sanity is going.",
        "<--->",
        "The witch who cursed _warrior_ with sleeplessness really did a job on %g2."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_warrior_ and the Mages Guild are at odds. They couldn't help %g2.",
        "<--->",
        "_warrior_ made peace with the witches, but hasn't forgiven the Mages Guild."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_warrior_ is still sleeping, I hear. Now they're afraid %g'll never wake up.",
        "<--->",
        "The witch who cursed _warrior_ has vowed vengeance on the man who cured %g2."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You helped us maintain good relations with _warrior_. What may I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>               You failed the Guild when you failed our",
        "<ce>                         friend _warrior_. Go",
        "<ce>               from here. Perhaps in time I may forgive",
        "<ce>                              thee, %pcn."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I have agreed to cast Sleep",
        " on _warrior_, a patron",
        " of the Mages Guild of",
        " ___qgiver_. I have =queston_",
        " days to get to _castle_",
        " in __castle_ where",
        " _warrior_ lives, cast",
        " the spell successfully, and return",
        " to _qgiver_ in the",
        " Mages Guild."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                            _warrior_ falls",
        "<ce>                     into a profound sleep, still",
        "<ce>                             on %g3 feet."
      ]
    }
  ]
};
