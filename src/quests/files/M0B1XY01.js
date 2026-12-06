// Translated from vendor/dfu-quests/Quests/M0B1XY01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B1XY01",
  "title": "Hunt for Harpies",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B1XY01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill at least five harpies in ___mondung_",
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
        "text": "The harpies' nest is broken and the roads are safer.",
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
      "place": "remote dungeon10"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Harpy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ ",
        "pc at _mondung_ set _S.04_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 5 _monster_ saying 1020 "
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
      "head": "_S.04_ task:",
      "do": [
        "create foe _monster_ every 15 minutes 20 times with 50% success "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_",
        "say 1003 ",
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
      "head": "_S.08_ task:",
      "do": [
        "when _map_ and _pcgetsgold_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                I like you, kid. This assignment ain't",
        "<ce>                 for just anyone. Seems there's a flock",
        "<ce>                 of flyin' carnivores -- harpies -- who",
        "<ce>               are making a bunch of travelling merchants",
        "<ce>                real nervous. Will _reward_ gold get you",
        "<ce>                       over to ___mondung_ and a",
        "<ce>                      little hackin' 'n slashin'?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         Too bad. Seemed like",
        "<ce>                   a pretty damn generous deal to me."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Okay then. There are five of these",
        "<ce>                        beauties in ___mondung_,",
        "<ce>               and they all gotta be dead in =1stparton_",
        "<ce>                 days or no deal. And a word of advice:",
        "<ce>                 you get back here in =1stparton_ days",
        "<ce>                         but get to ___mondung_",
        "<ce>                      as soon as possible or those",
        "<ce>                harpies are gonna migrate and you'll be",
        "<ce>                  outta luck. Okay kid, good luck and",
        "<ce>                            get outta here."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   Listen kid, I know I'm a charmer,",
        "<ce>                     but them harpies are waiting,",
        "<ce>                     and make sure to get all five",
        "<ce>                            of 'em, get it?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>               Awright, kid, good goin'. That's _reward_",
        "<ce>                     gold your way. Not too shabby."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Someone went up to check out ___mondung_ recently and was torn to shreds.",
        "<--->",
        "I only hope those harpies keep migrating south."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I hear the harpies soiled their nest at ___mondung_ and had to move on.",
        "<--->",
        "Those harpies are following the merchants' caravans like a moveable feast."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The harpies were a real economic problem. Things should get better now.",
        "<--->",
        "I hear they found thousands and thousands of eggs over in that harpy nest."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                      Hey! The %ra who took care",
        "<ce>                       of those Harpies is back."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   You're the %ra that couldn't even",
        "<ce>               take care of a bunch of Harpies. Pathetic."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   That's five. That should be enough",
        "<ce>                         to hold _questgiver_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Fighters Guild",
        " of ___questgiver_ has hired me",
        " to exterminate a nest of harpies",
        " that has infested ___mondung_",
        " I need to have at least five of them dead and",
        " be back in =1stparton_ days if I want to",
        " collect my reward."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                  Hey, since you've been so helpful,",
        "<ce>                      here's a map to ___newdung_.",
        "<ce>                    All the killing and looting you",
        "<ce>                         can stand.  My treat."
      ]
    }
  ]
};
