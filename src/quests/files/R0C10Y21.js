// Translated from vendor/dfu-quests/Quests/R0C10Y21.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y21",
  "title": "The Temple of the Orcs",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y21.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the orc shaman of the new temple in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Go to _qgfriend_'s palace in ___qgfriend_ for your gold",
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
        "text": "The orc shaman is dead, and _qgfriend_'s assault faces a leaderless rabble.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The orcs' temple stands, and its shaman with it.",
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
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_qgfriend_": {
      "person": "group Noble remote anyInfo 1011"
    },
    "_dummyorc_": {
      "person": "faction Orsinium remote"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Orc_shaman"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1015 step 0 ",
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
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _mondead_ and _npcclicked_ ",
        "give pc _reward_ ",
        "change repute with _qgfriend_ by +20 ",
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
        "say 1012 ",
        "change repute with _dummyorc_ by -30 ",
        "create npc _qgfriend_ "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        My cousin, _qgfriend_,",
        "<ce>                 has appealed to me for aid in a rather",
        "<ce>                 distasteful situation. It appears that",
        "<ce>                 there is a ... temple of some variety",
        "<ce>                being consecrated, if that's the proper",
        "<ce>                   phrase for these disgusting orcish",
        "<ce>                  activities. Well, obviously, we need",
        "<ce>                  to crush it while it's budding. I am",
        "<ce>                willing to go as high as _reward_ gold.",
        "<ce>                    Can I count on your help, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      What are you, some kind of",
        "<ce>                      orc-friend? %oth, get out of",
        "<ce>                               my sight!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Thank you in advance for this, %pcf.",
        "<ce>                 What I think would be the best use of",
        "<ce>              your abilities is to infiltrate ___mondung_",
        "<ce>           and eliminate the so-called shaman of the temple.",
        "<ce>                  If we can kill it before our assault",
        "<ce>              in =1stparton_ days that would make our job",
        "<ce>               much easier. When the deed is done, report",
        "<ce>                 to my cousin's palace in ___qgfriend_.",
        "<ce>                  %G's the one who's going to pay you",
        "<ce>                             for all this."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                Better get on the road to ___mondung_,",
        "<ce>               %pcf.  The plan is already in motion, and",
        "<ce>                         we're counting on you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Greetings to you, %pcf. First",
        "<ce>                  rate job with that stinking, rancid",
        "<ce>                  shaman. How dare they set up one of",
        "<ce>                   their cannibal temples in my land!",
        "<ce>                    The leaderless rabble should be",
        "<ce>                  easier to deal with now. Here's your",
        "<ce>                     _reward_ gold pieces. Go wild."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's an orc community in ___mondung_ that's been bothering _qgfriend_.",
        "<--->",
        "___mondung_ was, I think, an orc temple years ago. Now they're bringing it back."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That whole orcish community got a whiff of _qgfriend_ and it's moved on.",
        "<--->",
        "Poor _qgfriend_ didn't get to exact his revenge on the orcs in ___mondung_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That'll teach those pig-faced degenerate cannibals to come to %reg.",
        "<--->",
        "%god bless _qgfriend_ and _questgiver_ and that unknown %ra soldier."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Heard any good orc jokes lately? My cousin told me what a good job you did.",
        "<--->",
        "My cousin was mightily impressed with your work on that orc shaman, my friend."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                       My cousin says you didn't",
        "<ce>                    kill that orc shaman after all.",
        "<ce>                     I'm not interested in speaking",
        "<ce>                        on the subject anymore."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "=qgfriend_, yes? A possible ally of _questgiver_ with a problem with orcs.",
        "<--->",
        "_qgfriend_ is a violent bigot when it comes to orcs."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                    You have killed the orc shaman."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I have =1stparton_ days to slay an orc shaman",
        " in ___mondung_, and then get to _qgfriend_'s",
        " palace in ___qgfriend_.  %G",
        " will pay me my _reward_ gold pieces",
        " for the shaman's death."
      ]
    }
  ]
};
