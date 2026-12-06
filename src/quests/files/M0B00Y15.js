// Translated from vendor/dfu-quests/Quests/M0B00Y15.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B00Y15",
  "title": "Hunt for Giant Rodents",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B00Y15.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Clear _house_ of its giant vermin",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_ for your pay",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The house is clear of vermin.",
        "on": {
          "task": "_S.02_"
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
    "_qgiver_": {
      "person": "group Questor"
    },
    "_house_": {
      "place": "local random"
    },
    "_2dung_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_monster_": {
      "foe": "is Giant_bat"
    },
    "_rats_": {
      "foe": "is Giant_rat"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _house_ ",
        "log 1010 step 0 ",
        "pick one of _monster1_ _monster2_ ",
        "create npc at _house_ "
      ]
    },
    {
      "head": "_2dung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 4 _rats_ ",
        "killed 4 _monster_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "say 1011",
        "create foe _rats_ every 2 minutes 7 times with 100% success "
      ]
    },
    {
      "head": "_monster1_ task:",
      "do": [
        "pc at _house_ set _S.04_ "
      ]
    },
    {
      "head": "_monster2_ task:",
      "do": [
        "pc at _house_ set _S.07_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "say 1012",
        "create foe _monster_ every 2 minutes 7 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            I am _qgiver_.",
        "<ce>                I have a relatively menial job, if you",
        "<ce>                are willing to take it. Actually, some",
        "<ce>                members prefer these jobs because they",
        "<ce>                pay just as well as the more difficult",
        "<ce>                ones. A house here in town is infested",
        "<ce>                by giant rodents. The wife claims they",
        "<ce>                 are rats, the husband claims they are",
        "<ce>                bats. Either way, they want them gone.",
        "<ce>                          Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Obviously you have no love for the",
        "<ce>                 Fighters Guild. I will make sure to",
        "<ce>                   tell them what you really think."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    The bats have infested _house_.",
        "<ce>                 Go there and kill them all and you'll",
        "<ce>                 get your pay. I can only give you one",
        "<ce>                        day to finish this one."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Killing bats, even giant ones,",
        "<ce>                    doesn't take much skill, but it",
        "<ce>                          pays the same, eh?"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   Some idiot didn't repair her roof",
        "<ce>                   for a couple of months. Now she's",
        "<ce>                     got giant bats in her house."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                   Did you hear about the woman that",
        "<ce>                    had to abandon her home? It was",
        "<ce>                    overrun with giant bats and she",
        "<ce>                  didn't have enough gold to pay the",
        "<ce>                     Fighters Guild to kill them."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 I heard the Fighters Guild sent some",
        "<ce>                   %ra over to kill the bats in that",
        "<ce>                 woman's home. Cost her a bundle, but",
        "<ce>                 I suppose it's better than abandoning",
        "<ce>                               her home."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  So you killed the giant bats. Don't",
        "<ce>                  get too full of yourself. They were",
        "<ce>                           only giant bats."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 You couldn't even take care of giant",
        "<ce>                     bats. You are hopeless %pcn."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___qgiver_",
        " has asked me rid _house_",
        " of the giant rats or bats that have",
        " infested it. I have one day to get it done."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>  You faintly hear the sound of several rats' claws",
        "<ce>  scratching the ground. They seem to be drawing closer."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>  You faintly hear the sound of several bats chittering.",
        "<ce>  They seem to be drawing closer."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                That's most of them. The Fighters Guild",
        "<ce>                     won't quibble over the rest."
      ]
    }
  ]
};
