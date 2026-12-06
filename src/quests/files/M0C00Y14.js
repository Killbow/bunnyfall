// Translated from vendor/dfu-quests/Quests/M0C00Y14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0C00Y14",
  "title": "A Rat Infestation",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0C00Y14.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Rid _house_ of its giant rats",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_house_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The rats are gone, and the Guild has noticed.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The day ran out before the rats were gone.",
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
        "pc at _house_ set _S.04_ ",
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
      "head": "_S.01_ task:",
      "do": [
        "killed 4 _monster_ ",
        "say 1020"
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _qgclicked_ and _S.01_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.01_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "say 1011",
        "create foe _monster_ every 2 minutes 7 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         My name is _qgiver_.",
        "<ce>             We only give jobs to guild members. However,",
        "<ce>               from time to time there are jobs that are",
        "<ce>                too menial for fighters of the guild to",
        "<ce>               accept. I have one such job. If you take",
        "<ce>              it, it will show that you really want to be",
        "<ce>                  on our good side. What do you say?"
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
        "<ce>                   Giant rats have infested _house_.",
        "<ce>                There may be as many as half a dozen of",
        "<ce>                 them. Go there and kill them all and",
        "<ce>               I'll see what strings I can pull on your",
        "<ce>                 behalf. I can only give you one day."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Killing rats, even giant ones,",
        "<ce>                      doesn't take much skill. It",
        "<ce>                      does put you in favor with",
        "<ce>                        us, though. Good work."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                   Some idiot bought four barrels of",
        "<ce>                  cheese. Now he's got giant rats in",
        "<ce>                              his house."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                  Some woman had to abandon her home.",
        "<ce>                It was overrun with giant rats and she",
        "<ce>                  didn't have enough gold to pay the",
        "<ce>                     Fighters Guild to kill them."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 I heard the Fighters Guild sent some",
        "<ce>                   %ra over to kill the rats in that",
        "<ce>                 woman's home. They didn't even charge",
        "<ce>                              her for it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 So you killed the rats. Don't get too",
        "<ce>                full of yourself. They were only rats."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 You couldn't even take care of giant",
        "<ce>                     rats. You are hopeless %pcn."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of",
        " ___qgiver_ has",
        " offered to let me rid _house_",
        " of a giant rat infestation.",
        " I have one day to get it done."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>  This building smells terribly of rats.",
        "<ce>  Your entry has likely disturbed them into activity."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   That's most of them. The Fighters",
        "<ce>                  Guild won't quibble over the rest."
      ]
    }
  ]
};
