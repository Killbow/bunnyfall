// Translated from vendor/dfu-quests/Quests/O0B10Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B10Y07",
  "title": "The Noble's Jewelry",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B10Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Break into _palace_ in __palace_ and steal the new _jewelry_",
        "done": {
          "item": "_jewelry_"
        },
        "mark": "_palace_"
      },
      {
        "id": "return",
        "text": "Put the _jewelry_ in _qgiver_'s hands in ___qgiver_",
        "open": {
          "item": "_jewelry_"
        },
        "done": {
          "task": "_S.01_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "You robbed a palace for no pay, and the people who matter in the Guild took note.",
        "on": {
          "task": "_S.01_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The palace kept its _jewelry_, and the Guild's eye moved on.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "ThievesGuild"
  },
  "cast": {
    "_jewelry_": {
      "item": "trinket"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_2palace_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Knight"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    },
    "_F.02_": {
      "foe": "is 3 Archer"
    },
    "_F.03_": {
      "foe": "is Gargoyle"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _jewelry_ at _palace_ ",
        "start timer _2palace_ ",
        "log 1010 step 0 ",
        "pc at _palace_ set _S.02_ "
      ]
    },
    {
      "head": "_2palace_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "toting _jewelry_ and _qgiver_ clicked ",
        "give pc nothing ",
        "change repute with _qgiver_ by +5 ",
        "end quest"
      ]
    },
    {
      "head": "_qgtalk_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgtalk_ and not _S.01_",
        "say 1003",
        "clear _clearclick_ _qgtalk_"
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "create foe _F.03_ every 11 minutes 3 times with 15% success ",
        "create foe _F.00_ every 10 minutes 10 times with 15% success ",
        "create foe _battlemage_ every 12 minutes 5 times with 15% success ",
        "create foe _F.02_ every 13 minutes 20 times with 15% success "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked item _jewelry_",
        "say 1020",
        "say 1015 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      We have had our eye on you",
        "<ce>                          %pcf. Never mind who",
        "<ce>                      \"we\" are. You're an up-and-",
        "<ce>                      coming member of this guild.",
        "<ce>                      If you were to do a special",
        "<ce>                       job for us, for no pay, we",
        "<ce>                      might look favorably on you",
        "<ce>                             in the future.",
        "<ce>                            What do you say?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                       Watch your back, you dirty",
        "<ce>                            little turncoat!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Your assignment is very simple.",
        "<ce>                          The %rt in __palace_",
        "<ce>                   has recently \"bought\" a _jewelry_",
        "<ce>                of decent enough worksmanship that we're",
        "<ce>                innerested in taking a closer look. Yer",
        "<ce>             gonna have precisely =2palace_ days to find a",
        "<ce>             way into the palace, abscond with said bauble,",
        "<ce>              and be back here. Not impossible for a true",
        "<ce>                member of the Thieves Guild. So, what're",
        "<ce>                         you waiting for, %pcf?",
        "<ce>                             Off with you!"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         I said, off with you!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        Congratulations, %pcf.",
        "<ce>                       You'll be hearing from us",
        "<ce>                           not long from now."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "%t %rn is evidently proud of %g3 new _jewelry_. Everyone wants to see it.",
        "<--->",
        "Security is up in _palace_, apparently because of the new _jewelry_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The %t's men managed to recover that _jewelry_ after the botched burglary.",
        "<--->",
        "The Thieves Guild wouldn't botch such an opportunity to get the _jewelry_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Thieves Guild is getting pretty daring, stealing directly from the %t.",
        "<--->",
        "The Thieves Guild has successfully hidden the identity of the _palace_ burglar."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " To gain influence in the Thieves Guild,",
        " I have agreed to break into",
        " _palace_, the %t's palace",
        " in __palace_ and steal the",
        " %t's new _jewelry_. I have =2palace_ days to",
        " have the _jewelry_ in _qgiver_'s",
        " hands in ___qgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                        You have the _jewelry_",
        "<ce>                       you have been sent to get."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                        This must be the piece!"
      ]
    }
  ]
};
