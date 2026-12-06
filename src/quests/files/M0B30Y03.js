// Translated from vendor/dfu-quests/Quests/M0B30Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B30Y03",
  "title": "Hunt for a Daedroth",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B30Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the Daedroth in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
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
        "text": "The Daedroth is slain.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Guild gave the job to someone else.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ _map_ ",
        "place foe _monster_ at _mondung_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ saying 1020 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _map_ and _pcgetsgold_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _nomap_ and _pcgetsgold_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.07_ or _S.08_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   Something's come up. I don't know",
        "<ce>                   who else could handle it but you,",
        "<ce>                          %pcf. There's this",
        "<ce>                      bad critter in ___mondung_,",
        "<ce>                   a Daedroth. Now, I ain't lying --",
        "<ce>                   no one knows why it's there, but",
        "<ce>                 everyone wants it gone. For _reward_",
        "<ce>                   gold, you think you could handle",
        "<ce>                               it, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       I don't blame you, %pcf.",
        "<ce>                      I wouldn't wanna take on a",
        "<ce>                           Daedroth either."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Hey, alright, your funeral, %pcf.",
        "<ce>                  Listen, knock off that Daedroth and",
        "<ce>                 get back here in =1stparton_ days for",
        "<ce>                  your reward. I don't know how long",
        "<ce>                that thing's gonna be around, so you're",
        "<ce>                   gonna want to move your ass. And",
        "<ce>                      listen to me on this, %pcf --",
        "<ce>                 go prepared for a hell of a fight."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   Are you waiting for that Daedroth",
        "<ce>                       to die of old age, %pcf?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Hey, you're a better %ra",
        "<ce>                    than me, %pcf. Daedroth-killer.",
        "<ce>                     I like it. Here's your gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I don't know what that big lizard thing is in ___mondung_, but I don't like it.",
        "<--->",
        "Everyone's talking about that big, nasty thing over in ___mondung_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I don't know what happened to that Daedroth. It's still around here somewhere.",
        "<--->",
        "Liked it best when I knew where the Daedroth was. I don't know where's safe."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Thank %god the Fighters Guild is around to take care of Daedroths.",
        "<--->",
        "I wonder what that big nasty lizard thing was anyway."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 You're the %ra that slew the Daedroth",
        "<ce>                        in ___mondung_ for me.",
        "<ce>                        Let me shake your hand."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  Failure is not taken lightly in the",
        "<ce>                Fighters Guild. If you couldn't handle",
        "<ce>                 a Daedroth, you shouldn't have taken",
        "<ce>                 the job. I've got better things to do",
        "<ce>                  than waste my time talking to you."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                         The Daedroth is dead."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Fighters Guild in",
        " ___questgiver_ will pay me _reward_ gold pieces",
        " if I slay the Daedroth in ___mondung_ in",
        " =1stparton_ days or less."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                 Since you didn't even blink at offing",
        "<ce>               a Daedroth, take this map to ___newdung_.",
        "<ce>                  Plenty of fun for a %pct like you."
      ]
    }
  ]
};
