// Translated from vendor/dfu-quests/Quests/10C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "10C00Y00",
  "title": "Meridia's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/10C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Pay the _monster_ =monster_ a visit in ___mondung_. Reneging on Lady Meridia is fatal.",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Go to Meridia's friend _qgfriend_ at __qgfriend_ in ___qgfriend_ for the _artifact_",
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
        "text": "=monster_ learned what a broken bargain with Meridia costs, and her _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The days ran out, and Meridia's kindness went unrepaid.",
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
      "item": "artifact Ring_of_Khajiit anyInfo 1014"
    },
    "_questgiver_": {
      "person": "face 112 named Meridia anyInfo 1013"
    },
    "_qgfriend_": {
      "person": "group Librarian anyInfo 1011 rumors 1012"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Sorceror"
    },
    "_daedra1_": {
      "foe": "is Fire_daedra"
    },
    "_daedra2_": {
      "foe": "is Daedroth"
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
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _npcclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1030 ",
        "clear _S.08_ "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _npcclicked_ and not _mondead_ ",
        "say 1003",
        "clear _npcclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _monster_ ",
        "say 1040 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.07_ and not _mondead_ ",
        "create foe _daedra2_ every 3 minutes 3 times with 100% success ",
        "create foe _daedra1_ every 2 minutes 2 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>           Oh, yes my dear, I think I can help you with your",
        "<ce>           ambition. If I give you something quite valuable,",
        "<ce>                  will you do something for me first?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>            Oh, that's a shame. As a friendly warning, bad",
        "<ce>            things happen to greedy %ra adventurers willing",
        "<ce>                   to take, but not willing to give."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>          You will? Oh, that's very sweet. Much sweeter than",
        "<ce>              a certain _monster_ I know named =monster_,",
        "<ce>          who made a certain arrangement with me, but decided",
        "<ce>           later to renege. If you would be so kind as to pay",
        "<ce>              =monster_ a visit in ___mondung_ and",
        "<ce>            let %g2 know that such ungallant behavior is fatal. Then go to",
        "<ce>         my dear friend, _qgfriend_, who will wait for =1stparton_ days",
        "<ce>                for you at __qgfriend_ in ___qgfriend_,",
        "<ce>         and give you my _artifact_ when you arrive. It's just",
        "<ce>        the thing you need. Now, you'd best be off. Be careful."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>          You aren't planning on repaying Meridia's kindness",
        "<ce>               by telling me that you've slain =monster_",
        "<ce>               when both of us know you haven't, are you?",
        "<ce>                         I certainly hope not."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                %pcn? I'm _qgfriend_. I believe you're",
        "<ce>              looking for me. I have here the _artifact_,",
        "<ce>           as Meridia promised. Meridia is impressed with you",
        "<ce>         for fulfilling your end of the contract, I might add."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The sorcerer in ___mondung_ is a notorious collector of strange artifacts.",
        "<--->",
        "I hear that =monster_ contracts with spirits for additions to %g3 collections."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That packrat sorcerer finally left ___mondung_. I guess to acquire more stuff.",
        "<--->",
        "That =qgfriend_ _qgfriend_ left __qgfriend_ muttering about a dishonest %ra."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They say that some creature from =monster_'s collection rose up and killed %g2.",
        "<--->",
        "=monster_ was apparently killed by someone interested in %g3 vast collection."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is the name of that =qgfriend_ at __qgfriend_, just %di of here.",
        "<--->",
        "_qgfriend_ is a quiet =qgfriend_ I met at __qgfriend_. That's to the %di."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgfriend_ is one of Meridia's collectors in %reg. Charming, as %g has to be.",
        "<--->",
        "_qgfriend_ is a servitor of the Daedra Lady of Greed, Meridia."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Meridia is a Daedra Regent and a collector of human specimens.",
        "<--->",
        "Meridia is a kind of acting Daedra Prince, and ruthless in her acquisitiveness."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>   The ring is an ancient item of power. Reputedly, it can make its",
        "<ce>          wearer as invisible, silent, and swift as the wind."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have =1stparton_ days to find and slay a",
        " _monster_ named =monster_, be in",
        " ___qgfriend_ to meet a =qgfriend_",
        " named _qgfriend_, and receive Meridia's",
        " promised artifact, the _artifact_.",
        " I know =monster_'s location is",
        " ___mondung_, and _qgfriend_ is",
        " in ___qgfriend_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                   =monster_ lies dead at your feet.",
        "<ce>                   Lady Meridia is now in your debt."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>               So, Meridia sends her lackeys against me.",
        "<ce>                 But I am not without allies of my own.",
        "<ce>                Come to me, children of Oblivion!  Serve",
        "<ce>               your master =monster_ in %g3 hour of need!"
      ]
    }
  ]
};
