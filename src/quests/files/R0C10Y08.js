// Translated from vendor/dfu-quests/Quests/R0C10Y08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y08",
  "title": "Theft from a Temple",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _item_ from _itemplace_ in __itemplace_",
        "done": {
          "task": "_pchasitem_"
        },
        "mark": "_itemplace_"
      },
      {
        "id": "deliver",
        "text": "Get the _item_ to _transporter_ at _inn_ in __inn_",
        "open": {
          "task": "_pchasitem_"
        },
        "done": {
          "task": "_S.05_"
        },
        "mark": "_inn_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ at __questgiver_ in ___questgiver_ for your gold",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _item_ is in _transporter_'s hands, and _questgiver_ is spared the embarrassment.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Time ran out, and _questgiver_ now pretends you never existed.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_item_": {
      "item": "religious"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_transporter_": {
      "person": "face 1 group Local_3.0 remote anyInfo 1011"
    },
    "_dummypriest_": {
      "person": "factiontype Temple remote"
    },
    "_itemplace_": {
      "place": "remote temple"
    },
    "_inn_": {
      "place": "remote tavern"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 2 3"
    },
    "_F.00_": {
      "foe": "is Monk"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _item_ at _itemplace_ ",
        "start timer _1stparton_ ",
        "reveal _inn_ ",
        "log 1015 step 0 ",
        "place npc _transporter_ at _inn_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _S.05_ and _qgclicked_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_pchasitem_ task:",
      "do": [
        "clicked item _item_ ",
        "pc at _itemplace_ set _S.09_ ",
        "say 1012 ",
        "change repute with _dummypriest_ by -10 "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _2ndparton_ ",
        "when _1stparton_ and not _S.05_ ",
        "make _item_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting _item_ and _transporter_ clicked ",
        "start timer _2ndparton_ ",
        "say 1010 "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.05_ ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "create foe _F.00_ every 3 minutes 4 times with 50% success "
      ]
    },
    {
      "head": "totemLetter5 task:",
      "do": [
        "injured _F.00_ saying 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      If you could, %pcf, I am in",
        "<ce>              need of assistance from someone I know isn't",
        "<ce>              a complete buffoon. I sent another mercenary",
        "<ce>              out to deliver a small package to a temple,",
        "<ce>            nothing of great value, but damned if it wasn't",
        "<ce>               stolen. Well, at least this idiotic hired",
        "<ce>                hand paid attention to where the bandits",
        "<ce>                   went. Do you think you could help",
        "<ce>                     me out and get my parcel back?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 %oth, I was afraid you were going to",
        "<ce>              say that. Ah well, I suppose that is better",
        "<ce>                      than saying yes and failing."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Thank you in advance, %pcf.",
        "<ce>              Now, the complications. The bandits sold the",
        "<ce>                    _item_ to a temple, _itemplace_",
        "<ce>                     in __itemplace_. It apparently",
        "<ce>               has some sort of religious significance to",
        "<ce>              them. In order to avoid embarrassment, I need",
        "<ce>                   you to steal the _item_ out of the",
        "<ce>                  temple and get it to _transporter_.",
        "<ce>                  You'll find %g2 at _inn_ in __inn_.",
        "<ce>           The _item_ must be in the moronic _transporter_'s",
        "<ce>          hands within =1stparton_ days; and you must be back",
        "<ce>            here from __inn_ in =2ndparton_ days after that,",
        "<ce>          understand?  Not a lot of time. I'm counting on you,",
        "<ce>                     %pcf. Good luck and farewell."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>              Yes? You didn't expect a reward before you",
        "<ce>                 actually did anything, did you, %pcf?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   %oth, welcome back, %pcf. I don't",
        "<ce>             know why I hired that mental deficient in the",
        "<ce>              first place. Well, here's your _reward_ gold",
        "<ce>                   pieces. You certainly deserve it."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_itemplace_ is tightening up their security for some reason.",
        "<--->",
        "For some reason, _itemplace_ is more worried about thieves than usual."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_itemplace_ recovered some kind of _item_ that was stolen.",
        "<--->",
        "_itemplace_ recovered their stolen _item_ and moved it to a safer place."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some kind of valuable _item_ was stolen from _itemplace_.",
        "<--->",
        "It's getting so even temples are having break-ins. Shocking."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Fearfully good to see you again. How may I help you?",
        "<--->",
        "You're the %ra who helped me with that unpleasantness with the temple, yes?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                        %oth, it's you. Come to",
        "<ce>                  apologize for your sloppy questing,",
        "<ce>                     I suppose. Well, don't bother.",
        "<ce>                          I haven't the time."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                     Thank %god you arrived, %pcf.",
        "<ce>                   Listen, hurry back to _questgiver_",
        "<ce>                 -- %g will pretend to forget you ever",
        "<ce>                 existed and you won't get a copper if",
        "<ce>                  you're not back in =2ndparton_ days.",
        "<ce>                      Believe me, I know %g3 ways."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>           _transporter_ is a nervous-looking =transporter_",
        "<ce>                   with connections to _questgiver_.",
        "                                     <--->",
        "A =transporter_ -- %g's %di of here at __transporter_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                        You pick up the _item_.",
        "<ce>                    Now to get it to _transporter_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "_questgiver_",
        " has sent me to _itemplace_",
        " in __itemplace_ to steal",
        " a certain _item_, then deliver it to",
        " _transporter_ in __inn_",
        " at a place called _inn_.",
        " I have =1stparton_ days to make the delivery.",
        " Finally, I have to return for my reward.",
        " I have =2ndparton_ days to travel from",
        " __inn_ to __questgiver_,",
        " _questgiver_'s home in ___questgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>           Stop, thief!  Vile desecrator of our holy _item_!"
      ]
    }
  ]
};
