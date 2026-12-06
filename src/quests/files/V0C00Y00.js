// Translated from vendor/dfu-quests/Quests/V0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "V0C00Y00",
  "title": "Clavicus Vile's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/V0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Exterminate the werewolf preying on Clavicus Vile's friends in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Meet Vile's friend _contact_ at __contact_ in ___contact_ for the _artifact_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The werewolf is dead, and Clavicus Vile paid as promised: the _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The werewolf outlived Clavicus Vile's deadline, and his offer with it.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Daedra"
  },
  "cast": {
    "_artifact_": {
      "item": "artifact Masque_of_Clavicus_Vile anyInfo 1014"
    },
    "_questgiver_": {
      "person": "face 112 named Clavicus_Vile anyInfo 1011"
    },
    "_contact_": {
      "person": "face 238 faction The_Cabal female remote anyInfo 1012"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_monster_": {
      "foe": "is Werewolf"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _monster_ at _mondung_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _contact_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                My needs are rather ... modest, but my",
        "<ce>             offer, I think you will agree, is altruism",
        "<ce>               and generosity indissoluble. In return for",
        "<ce>                        _artifact_, an artifact",
        "<ce>            of great power, I only ask that you exterminate",
        "<ce>            a nasty little bit of fur that has been preying",
        "<ce>                  on some of my friends who live near",
        "<ce>                   ___mondung_. Lupines are generally",
        "<ce>               quite friendly with me and my associates,",
        "<ce>                    but this one ... well, kids will",
        "<ce>                 be kids. Do we understand one another?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Why, you nauseating insect. You poison the",
        "<ce>             air with your thickwitted insolence. How dare",
        "<ce>              you summon forth the greatest of the Princes",
        "<ce>              of Oblivion and refuse the simplest request",
        "<ce>             I could possibly propose? In return for water,",
        "<ce>             I offer you wine and you spit both in my face.",
        "<ce>                     I will not forget this, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>              Ah, recognize a good deal, do you? You will",
        "<ce>              find the lupine menace somewhere in a place",
        "<ce>                   called ___mondung_. Unfortunately,",
        "<ce>               time is not our friend in this matter. For",
        "<ce>              reasons too dull to discuss, I need the oaf",
        "<ce>                dead in =1stparton_ days. After you have",
        "<ce>                murdered the creature, meet my friend at",
        "<ce>                    __contact_ in ___contact_. Just",
        "<ce>                    look for a =contact_. Nice doing",
        "<ce>                        business with you, %pcn.",
        "<ce>                       I'm sure we'll meet again."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>              Listen, kid. I don't know how much business",
        "<ce>               you've done with Clavicus Vile before, but",
        "<ce>              I'll tell you this -- he don't like anything",
        "<ce>                done halfway. I know that werewolf ain't",
        "<ce>               dead, and if you think you can fool Vile,",
        "<ce>  you're an idiot. No dead werewolf, no _artifact_. Simple as that."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, %pcf, Vile told me to expect",
        "<ce>             you. Well, you fulfilled your end I understand",
        "<ce>           so here's the _artifact_, just like Vile promised.",
        "<ce>             He's impressed with you, by the way. Not a bad",
        "<ce>                    friend to have. Take it from me."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I've heard there's some kind of werewolf on the loose around here.",
        "<--->",
        "I hear the werewolf's found a lair in someplace called ___mondung_.",
        "<--->",
        "Didja hear that howling last night? Wolf howling?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Werewolves are real nomads, I guess. I hear our loup moved down south.",
        "<--->",
        "My cousin tells me that our werewolf was spotted down south a ways."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some kind of weird cult activity started up over by ___mondung_.",
        "<--->",
        "A lot of people feel safer knowing that werewolf is dead.",
        "<--->",
        "You heard about that werewolf some %ra hunted down?"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Clavicus Vile is the consummate politician of Oblivion.",
        "<--->",
        "You won't find a more carefully neutral Daedric Prince than Clavicus Vile."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "That smooth-talking =contact_ is %di of here in __contact_.",
        "<--->",
        "If you go %di of here in __contact_, just look for a =contact_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Supposedly, the Masque enhances the personality of the wearer."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " Clavicus Vile wants me to kill a werewolf",
        " located in the dungeon ___mondung_.",
        " A =contact_ named _contact_ will",
        " wait for =1stparton_ days for me at __contact_",
        " in ___contact_ to give me the Masque",
        " of Clavicus Vile."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                     You have slain the werewolf,",
        "<ce>                      as ordered by Clavicus Vile."
      ]
    }
  ]
};
