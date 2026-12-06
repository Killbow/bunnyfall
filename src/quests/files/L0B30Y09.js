// Translated from vendor/dfu-quests/Quests/L0B30Y09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B30Y09",
  "title": "An Anonymous Job",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B30Y09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Account the mark with a scar on the left cheek at _mondung_ in ___mondung_",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your payment",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The scarred mark is dead, the client is still nameless, and the questor feels a ballad coming on.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The scarred mark still walks _mondung_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_mondung_": {
      "place": "remote palace"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 0 2"
    },
    "_F.00_": {
      "foe": "is Healer"
    },
    "_F.01_": {
      "foe": "is Rogue"
    },
    "_F.02_": {
      "foe": "is Burglar"
    },
    "_F.03_": {
      "foe": "is Daedra_seducer"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "pick one of _S.06_ _S.07_ _S.08_ _onehour_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _F.03_ saying 1021 ",
        "killed 1 _F.02_ saying 1021 ",
        "killed 1 _F.01_ saying 1021 ",
        "killed 1 _F.00_ saying 1021 "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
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
      "head": "_S.06_ task:",
      "do": [
        "place foe _F.00_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _F.01_ at _mondung_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "place foe _F.02_ at _mondung_ "
      ]
    },
    {
      "head": "_onehour_ task:",
      "do": [
        "place foe _F.03_ at _mondung_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 We have an anonymous job for you. It",
        "<ce>                happens every now and then that someone",
        "<ce>                 pays us to remove someone, but never",
        "<ce>                 reveals why, or may even work through",
        "<ce>                  a go-between to keep their identity",
        "<ce>                 secret. At any rate, the job is yours",
        "<ce>                            if you want it."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Can't blame you for not wanting to",
        "<ce>                       get mixed up in this one."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Go to _mondung_ of ___mondung_.",
        "<ce>                  Your target has a scar on the left",
        "<ce>                    cheek. That's all we know. Come",
        "<ce>                  back in =1stparton_ days to collect",
        "<ce>                   your payment. Mephala bless your",
        "<ce>                             blade, %pcn."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   I don't know who you think you've",
        "<ce>                killed, but it wasn't the right target.",
        "<ce>                  Get your butt over to _mondung_ and",
        "<ce>                    do what we were contracted for."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Beautiful, %pcf, truly. Brings",
        "<ce>                 tears to these weary eyes. As lovely",
        "<ce>                  an accounting as I've ever seen. I",
        "<ce>                  feel like writing a poem. Why don't",
        "<ce>                you take your _reward_ gold pieces and",
        "<ce>                   get the hell out of here so I can",
        "<ce>                  write a ballad about it. Seriously,",
        "<ce>                         I'm very proud, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Lovely weather."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "They say the king is having an affair."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "If you ask me, our taxes are too high."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Good work with that anonymous job."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Too bad you couldn't complete that anonymous job. Definitely a stain on your record."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " My new contract for the Dark Brotherhood",
        " in ___questgiver_ is an ",
        " anonymous mark at _mondung_,",
        " in ___mondung_. I'll only be able to",
        " recognize the target by a scar on the",
        " left cheek. The deed must be done in =1stparton_ days."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>              A fresh scar mars the target's left cheek."
      ]
    }
  ]
};
