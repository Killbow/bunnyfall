// Translated from vendor/dfu-quests/Quests/Q0C00Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C00Y06",
  "title": "Problems with Vampires",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C00Y06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the vampire ancient =vamprival_ in ___mondung_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _witch_ in ___witch_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "falseAide0"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=vamprival_ is truly dead, and the witches of %reg sleep easier.",
        "on": {
          "task": "falseAide0"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "=vamprival_ still walks the night, feeding on the coven's sisters.",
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
    "_reward_": {
      "item": "magic_item"
    },
    "_witch_": {
      "person": "face 44 group Questor anyInfo 1011 rumors 1012"
    },
    "_mondung_": {
      "place": "remote dungeon8"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_vamprival_": {
      "foe": "is Ancient_vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1015 step 0 ",
        "place foe _vamprival_ at _mondung_ "
      ]
    },
    {
      "head": "falseAide0 task:",
      "do": [
        "when _vampclicked_ and _S.01_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _vamprival_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _witch_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _vampclicked_ and not _S.01_ ",
        "say 1003",
        "clear _vampclicked_ _clearclick_"
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 We have a potential problem, I fear.",
        "<ce>                 A vampire ancient hateful of witches",
        "<ce>                  hath moved into an abandoned castle",
        "<ce>                  in our territory. Obviously this is",
        "<ce>                   a situation we must remedy, doth",
        "<ce>                           thou agree, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    I can understand thy fear. Only",
        "<ce>                   the very able or the very foolish",
        "<ce>                    would agree to slay a vampiric",
        "<ce>                               ancient."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Wouldst thou? And yet, a vampiric",
        "<ce>                    ancient is no feeble adversary.",
        "<ce>                     Do not go into battle without",
        "<ce>                     preparation. This creature is",
        "<ce>                          called =vamprival_,",
        "<ce>                    and its new sanctuary is called",
        "<ce>                    ___mondung_. Thou wilt find it",
        "<ce>                           in ____mondung_.",
        "<ce>                     I will expect ye back here in",
        "<ce>                      =1stparton_ nights. Do not",
        "<ce>                       get thyself killed, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                      Perhaps you were hoping for",
        "<ce>                            =vamprival_ to",
        "<ce>                       commit suicide? Unlikely.",
        "<ce>                       You must be the agent of",
        "<ce>                              %g3 death."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  We could almost hear the screams of",
        "<ce>                     that ancient from here, %pcf.",
        "<ce>                   Thou hast the witches' gratitude."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's been a lot of activity at ___mondung_, but it's been abandoned for years.",
        "<--->",
        "That =vamprival_ is an aristocrat. Says %g's cleaning up ___mondung_ and %reg."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=vamprival_ finally moved out of ___mondung_, I hear. No place for an aristocrat.",
        "<--->",
        "Now that =vamprival_ moved out of ___mondung_, %g's over at the palace a lot."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It turns out that nice =vamprival_ was a vampire! I had no idea!",
        "<--->",
        "Thank %god that wonderful %ra mercenary killed the vampire in ___mondung_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "We have not forgot =vamprival_, %pcf. What may we do for thee?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                        =vamprival_ still walks",
        "<ce>                  the night, feeding on our sisters.",
        "<ce>                    Thou should have said that thou",
        "<ce>                    could not defeat it. Go from us",
        "<ce>                   now. We would not speak further."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_witch_ is a very nice and intelligent =witch_ at __witch_.",
        "<--->",
        "_witch_ is that nice =witch_ you'll find at __witch_, %di of here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_witch_ is a witch of ___witch_.",
        "<--->",
        "_witch_ is a ___witch_ witch, a =witch_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _witch_ of",
        " ___witch_ has sent me to slay",
        " a vampire ancient bent on the destruction",
        " of the witches of %reg. I",
        " have promised to have the undead creature",
        " in ___mondung_ permanently dead in",
        " =1stparton_ days and be back in ___witch_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                      You have slain =vamprival_."
      ]
    }
  ]
};
