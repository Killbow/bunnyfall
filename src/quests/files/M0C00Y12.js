// Translated from vendor/dfu-quests/Quests/M0C00Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0C00Y12",
  "title": "Hunt for a Giant Spider",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0C00Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the giant spider that hatched in _house_",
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
        "text": "The spider is dead, and the Guild looks good for it.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The day ran out before the spider died.",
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
      "foe": "is Spider"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2dung_ ",
        "reveal _house_ ",
        "log 1010 step 0 ",
        "create npc at _house_ ",
        "place foe _monster_ at _house_ "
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
        "killed 1 _monster_ saying 1011 "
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
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         My name is _qgiver_.",
        "<ce>              I don't like handing out jobs to non-guild",
        "<ce>              members. You seem like the trustworthy sort",
        "<ce>              though. Some poor soul brought home a giant",
        "<ce>             spider's egg that hatched. Seems they mistook",
        "<ce>             it for a silkworm cocoon. The poor slob can't",
        "<ce>              afford to pay us to get rid of it. However,",
        "<ce>               if you take care of it for free the guild",
        "<ce>             looks good and I'll make sure you look good.",
        "<ce>                          Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    I should have known you were not",
        "<ce>                          serious about work."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     This is your shot at the big",
        "<ce>                      time. The spider is trapped",
        "<ce>                     in _house_. Kill it today and",
        "<ce>                   I'll put in a good word for you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                          You got spunk %pcf.",
        "<ce>                       Keep up the good work and",
        "<ce>                       you'll be Fighters Guild",
        "<ce>                             material yet."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>               Did you hear about the idiot that brought",
        "<ce>                home a giant spider's egg? Now he's got",
        "<ce>                an eight-legged pet that's trying to eat",
        "<ce>                            him for dinner!"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>              Some poor fool was stung and nearly killed",
        "<ce>              by a giant spider, in his own home no less!"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>             You're that guy that killed the giant spider.",
        "<ce>           You should join the Fighters Guild or something."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  Nicely done with that giant spider."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                If you can't handle spiders, how do you",
        "<ce>               expect to handle the other jobs the guild",
        "<ce>                         might want you to do?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Fighters Guild of",
        " ___qgiver_ has",
        " offered to let me kill",
        " a giant spider which hatched",
        " in _house_.",
        " It's got be done today."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                        The _monster_ is dead."
      ]
    }
  ]
};
