// Translated from vendor/dfu-quests/Quests/P0B10L07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B10L07",
  "title": "Intimidation",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B10L07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _vamp_'s summons at __vamp_ in ___vamp_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        }
      },
      {
        "id": "frighten",
        "text": "Throttle _knight_ in ___mondung_ until he yields, but do not kill him",
        "open": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_S.04_"
        },
        "fail": {
          "task": "_S.05_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _vamp_ in ___vamp_",
        "open": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_S.05_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_reward_"
            },
            {
              "task": "_S.07_"
            }
          ]
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_knight_ is half out of his mind with fear, and ready to bend to %vam.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "killed",
        "text": "_knight_ is dead, when %vam wanted him only frightened.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_knight_ still wages his war on %vam.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1010"
    },
    "_jewelry_": {
      "item": "trinket"
    },
    "_vamp_": {
      "person": "factiontype Vampire_Clan local"
    },
    "_knight_": {
      "person": "face 69 factiontype Knightly_Guard male remote"
    },
    "_mondung_": {
      "place": "remote dungeon2"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _vamp_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.09_ ",
        "give pc _letter_ notify 1017 ",
        "place foe _F.00_ at _mondung_ "
      ]
    },
    {
      "head": "variable _S.00_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "change repute with _vamp_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vamp_ ",
        "reveal _mondung_ ",
        "log 1013 step 1 ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _vampclicked_ and not _S.05_ and not _S.04_ ",
        "clear _vampclicked_ _S.03_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "injured _F.00_ ",
        "say 1014 ",
        "restrain foe _F.00_"
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "killed 1 _F.00_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _vampclicked_ and _S.04_ and not _S.05_ ",
        "give pc _jewelry_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _vampclicked_ and _S.05_ ",
        "say 1016 ",
        "change repute with _vamp_ by -5 ",
        "end quest "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for location _mondung_ person _vamp_ ",
        "log 1012 step 0 ",
        "create npc _vamp_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "start timer _queston_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 Called."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 Called."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         _knight_ is half out",
        "<ce>                    of %g3 mind, %pcf. What a terror",
        "<ce>                           you are. %vam feel",
        "<ce>                    that you deserve this _jewelry_",
        "<ce>                   in recognition of your loyalty and",
        "<ce>                    remarkable ... restraint in this",
        "<ce>                     matter. Well done, tribesman."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "If _knight_ doesn't watch out, those vampires are going to turn on %g2.",
        "<--->",
        "_knight_ thinks %g knows about vampires. But %g's a fool."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_knight_ has moved across the Bay, but %g's keeping an eye on the vampires.",
        "<--->",
        "_knight_'s not afraid of any vampires. Killed thousands of 'em, I hear."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_knight_ got taught the lesson of %g3 life. It doesn't pay to fight vampires.",
        "<--->",
        "_knight_ was a stupid do-gooder. Just leave the vampires alone, I say."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "              __vamp_",
        "               ___vamp_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "     %vam need you. Come",
        " immediately.",
        " ",
        " ",
        "               Yours in Death,",
        " ",
        " ",
        "               _vamp_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                  Ah, good evening, my tribesman. We",
        "<ce>                   are having difficulty with a local",
        "<ce>                  warlord who, despite our many, many",
        "<ce>                   polite verbal and written threats,",
        "<ce>                    continues to wage a war against",
        "<ce>                 %vam. Ordinarily, this irksome knight",
        "<ce>                    would have been in the hereafter",
        "<ce>                   weeks ago. Our mercy is not sprung",
        "<ce>                      from sentiment. We could use",
        "<ce>                          _knight_ as an ally",
        "<ce>                   in %reg, but %g needs to be taught",
        "<ce>                  obedience. I want you to have a talk",
        "<ce>                        with %g2 in ___mondung_",
        "<ce>                   where %g feels most secure. Don't",
        "<ce>                  kill %g2 -- just rough %g2 up a bit.",
        "<ce>                 I'll expect you back in =queston_ days",
        "<ce>                           after _knight_ has",
        "<ce>                           been ... softened."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " I received a letter",
        " from _vamp_, of",
        " %vam of ___vamp_. I",
        " am needed in __vamp_",
        " as soon as possible."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " _vamp_ wants me",
        " to go to ___mondung_",
        " and throttle _knight_,",
        " a knight who refuses to bend to the",
        " will of %vam. I am",
        " ordered not to kill %g2, just",
        " frighten %g2, and be back in",
        " ___vamp_ in =queston_ days."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                         Sweet %god, tell %vam",
        "<ce>                         that I'll do anything!",
        "<ce>                          Just don't kill me!",
        "                                     <--->",
        "<ce>                          %oth, I surrender!",
        "<ce>                      I'll do anything they want,",
        "<ce>                      just please, in the name of",
        "<ce>                            %god, don't kill",
        "<ce>                                  me!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                           _knight_ is dead.",
        "<ce>                           _vamp_ will not be",
        "<ce>                                pleased."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                       I've already heard, %pcf.",
        "<ce>                           You slew _knight_",
        "<ce>                 though I specifically told you only to",
        "<ce>                       frighten %g2. %oth, you're",
        "<ce>                    no better than a thug, are you?",
        "<ce>                          %vam and I are very",
        "<ce>                          disappointed, %pcf."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                     A pale young boy hands you a",
        "<ce>                      letter before scurrying away",
        "<ce>                        with surprising agility."
      ]
    }
  ]
};
