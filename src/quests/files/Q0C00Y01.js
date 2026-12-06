// Translated from vendor/dfu-quests/Quests/Q0C00Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C00Y01",
  "title": "The Libel",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C00Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "fetch",
        "text": "Take the libelous document from _temple_ in __temple_. A _guardian_ keeps it.",
        "done": {
          "any": [
            {
              "task": "_S.01_"
            },
            {
              "item": "_document_"
            }
          ]
        },
        "mark": "_temple_"
      },
      {
        "id": "guardian",
        "text": "Deal with the _guardian_ who guards the document",
        "optional": true,
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "foeDead": "_guardian_"
        },
        "mark": "_temple_"
      },
      {
        "id": "return",
        "text": "Bring the document to _qgiver_ of ==qgiver_",
        "open": {
          "any": [
            {
              "task": "_S.01_"
            },
            {
              "item": "_document_"
            }
          ]
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The libel against ==qgiver_ is in the coven's hands, and no one else's.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The libel went to the Imperial City, to be copied for the masses.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_document_": {
      "item": "letter used 1012"
    },
    "_mitem_": {
      "item": "magic_item"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_daedra_": {
      "person": "face 80 factiontype Daedra remote"
    },
    "_temple_": {
      "place": "remote temple"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guardian_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _document_ at _temple_ ",
        "dialog link for person _daedra_ ",
        "start timer _queston_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked item _document_ ",
        "create foe _guardian_ every 1 minutes 1 times with 100% success ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _guardian_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "toting _document_ and _qgiver_ clicked ",
        "give pc _mitem_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      We would use thee to find",
        "<ce>                  a perfidious document circulated by",
        "<ce>                  our enemies in an effort to suppress",
        "<ce>                 our coven. I know wherein this packet",
        "<ce>                  of printed lies has been placed, but",
        "<ce>                   we need someone like thee to fight",
        "<ce>                 its guardian and bring it to us. Wilt",
        "<ce>                      thou assist ==qgiver_ thus?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         Wilt thou not? %oth,",
        "<ce>                      then do not ask for favor of",
        "<ce>                               ==qgiver_."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Wilt thou? Then you will have our",
        "<ce>                most unconfuted gratitude. The document",
        "<ce>                    lies in a temple, here in %reg,",
        "<ce>                      in a town called __temple_.",
        "<ce>                      _temple_ keeps it somewhere,",
        "<ce>                perhaps behind locked doors, guarded by",
        "<ce>                  a _guardian_ of unquestioned power.",
        "<ce>                If thou wilt bring the document here, to",
        "<ce>                   me, I will give to thee a _mitem_",
        "<ce>                of the coven's manufacture. Return in no",
        "<ce>                       later than =queston_ days."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Ah, the accursed document. Thou art",
        "<ce>                 to be commended for thy service to our",
        "<ce>                     sisterhood, %pct. Here is the",
        "<ce>                        _mitem_ I promised thee.",
        "<ce>                    The gratitude of ==qgiver_ need",
        "<ce>                      not be physical to be felt."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Have you read the next History of ==qgiver_. Shocking!"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The History of ==qgiver_ is being reproduced in the Imperial City."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some have read the History of ==qgiver_, but the only copy disappeared."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Art thou pleased with thy _mitem_, %pcf? Thou surely didst deserve it."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      The accursed document hath",
        "<ce>                    gone to the Imperial City to be",
        "<ce>                      reproduced for the ignorant",
        "<ce>                           masses, %pcf. Thou",
        "<ce>                         hast failed ==qgiver_.",
        "<ce>                          Go from this place."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I have agreed to get a document",
        " about ==qgiver_ from _temple_",
        " in __temple_ and return with it",
        " in =queston_ days or less. The document",
        " will likely be guarded by a _guardian_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    This is apparently the document",
        "<ce>                         that ==qgiver_ wanted."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Among the more fiendish practices of the",
        " ==qgiver_ is the rite they",
        " perform in honor of ==daedra_.",
        " The flesh of a newborn infant is boiled over",
        " the flames of burning brimstone for three and",
        " a half days until it is hard and leathery.",
        " The resultant fiber is sewn over the head of",
        " a black cat, who is kept in a cage until it",
        " has chewed through the caul or has died of",
        " suffocation. If the cat dies, the witches",
        " know that ==daedra_ will",
        " not answer their entreaties, but if the cat",
        " lives, ==qgiver_ may ask",
        " ==daedra_ for anything -- the",
        " death or mutilation of princes, economic",
        " catastrophe, famine, plague, war ..."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                     Pawn of the Fiends! Slave of",
        "<ce>                           the ==qgiver_! The",
        "<ce>                         Righteous Hand of %god",
        "<ce>                            will smite thee!"
      ]
    }
  ]
};
