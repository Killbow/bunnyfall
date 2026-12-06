// Translated from vendor/dfu-quests/Quests/S0000009.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000009",
  "title": "Elysana's Betrayal",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000009.txt",
  "sheet": {
    "objectives": [
      {
        "id": "invite",
        "text": "Call on Princess Elysana at Castle Wayrest, as her letter asks",
        "open": {
          "task": "_giveLetter_"
        },
        "done": {
          "any": [
            {
              "task": "_yes_"
            },
            {
              "task": "_no_"
            }
          ]
        }
      },
      {
        "id": "escort",
        "text": "Escort _foil_ to _contact_ at __contact_ in ___contact_",
        "open": {
          "task": "_yes_"
        },
        "done": {
          "task": "_npcclicked_"
        }
      }
    ],
    "success": "trap",
    "outcomes": [
      {
        "id": "trap",
        "text": "_contact_ paid you off and fled. There was never any Totem in it. Princess Elysana had set you up.",
        "on": {
          "task": "_npcclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You turned Princess Elysana down.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "You never reached _contact_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_note_": {
      "item": "letter used 1013"
    },
    "_reward_": {
      "item": "gold"
    },
    "_letter45_": {
      "item": "letter used 1018"
    },
    "_letter46_": {
      "item": "letter used 1016"
    },
    "_letter47_": {
      "item": "letter used 1019"
    },
    "_bribe_": {
      "item": "gold"
    },
    "_elysana_": {
      "person": "named Princess_Elysana atHome"
    },
    "_foil_": {
      "person": "face 115 faction The_Prostitutes female remote"
    },
    "_contact_": {
      "person": "group Local_3.3 remote"
    },
    "_giveLetter_": {
      "clock": "7.00:00 14.00:00"
    },
    "_S.14_": {
      "clock": "2.00:00 0 flag 1 range 0 1"
    },
    "_barbarians_": {
      "foe": "is Barbarian"
    },
    "_knights_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": "Person Woodborne face 1 named Lord_Woodborne",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _giveLetter_ ",
        "give pc _letter45_ notify 1015 ",
        "add _elysana_ as questor "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _contact_ ",
        "start timer _S.14_ ",
        "hide npc _contact_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "when not _foilGone_ and _npcclicked_ ",
        "give pc _reward_ ",
        "drop _foil_ face "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _foilGone_ and _npcclicked_ ",
        "get item _reward_ ",
        "get item _bribe_ ",
        "say 1012 ",
        "drop _foil_ face "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "log 1010 step 0 ",
        "say AcceptQuest ",
        "add _foil_ face ",
        "change repute with _elysana_ by -25 ",
        "unset _clickedElysana_ ",
        "start task _spawnBarbarians_",
        "start task _spawnKnights_"
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say RefuseQuest ",
        "end quest "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "injured _barbarians_ ",
        "give item _note_ to _barbarians_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _knights_ ",
        "give item _letter47_ to _knights_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 3 _barbarians_ ",
        "unset _spawnBarbarians_"
      ]
    },
    {
      "head": "_slainBarbarians_ task:",
      "do": [
        "when _S.07_ and _yes_",
        "say 1020 "
      ]
    },
    {
      "head": "_spawnBarbarians_ task:",
      "do": [
        "send _barbarians_ every 70 minutes 10 times with 10% success "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "killed 2 _knights_ ",
        "unset _spawnKnights_"
      ]
    },
    {
      "head": "_slainKnights_ task:",
      "do": [
        "when _S.08_ and _yes_",
        "say 1021 "
      ]
    },
    {
      "head": "_spawnKnights_ task:",
      "do": [
        "send _knights_ every 91 minutes 10 times with 10% success "
      ]
    },
    {
      "head": "_foilGone_ task:",
      "do": [
        "when _slainKnights_ and _slainBarbarians_ and not _daytime_ ",
        "say 1011 ",
        "drop _foil_ face "
      ]
    },
    {
      "head": "_daytime_ task:",
      "do": [
        "daily from 06:00 to 18:00 "
      ]
    },
    {
      "head": "_giveLetter_ task:",
      "do": [
        "give pc _letter46_ silently "
      ]
    },
    {
      "head": "_clickedElysana_ task:",
      "do": [
        "clicked npc _elysana_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _clickedElysana_ and _giveLetter_ ",
        "prompt QuestorOffer yes _yes_ no _no_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _clickedElysana_ and not _giveLetter_",
        "clear _clickedElysana_ _clearclick_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "FinishedMantellanCrux _S.15_",
      "do": [
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  You are even more dashing in person",
        "<ce>                 than Lord Woodborne said. I just love",
        "<ce>                  talking to men and women of action!",
        "<ce>                    I know that you're looking for a",
        "<ce>                   certain object, %pcf. A totem pole",
        "<ce>                  or something? Well, an acquaintance",
        "<ce>                    of mine, a perfectly delightful",
        "<ce>                        =contact_, has something",
        "<ce>                    that may help you. If you would",
        "<ce>                       escort my cousin _foil_ to",
        "<ce>                       _contact_ you can have it.",
        "<ce>                    Would you do this teensy weensy",
        "<ce>                             favor for me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   No? How dreadful! My poor cousin",
        "<ce>                    will be so disappointed. You are",
        "<ce>                  not nearly as fun as Lord Woodborne",
        "<ce>                           said you would be."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    How exciting! It will be a real",
        "<ce>                    adventure. _foil_ just loves to",
        "<ce>                travel and has been dying to spend some",
        "<ce>                       time with _contact_. Go to",
        "<ce>                      ___contact_ of ____contact_,",
        "<ce>                     to a place called __contact_.",
        "<ce>                %G will pay you =reward_ gold pieces for",
        "<ce>                     bringing %g2 _foil_. Don't you",
        "<ce>                  just love these dangerous missions?"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  I have nothing to discuss with you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      %pcf! How did... I mean, I'm",
        "<ce>                      glad to see you. And _foil_",
        "<ce>                too. Here, take the gold. Object? What's",
        "<ce>                a totem? Well, it's been nice talking to",
        "<ce>                            you. Gotta run!"
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "A crowd of shady characters was here a while ago, looking for a %ra mercenary.",
        "<--->",
        "Princess Elysana's been spending a lot of time in the Wayrest wilderness, I hear."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Hear about the gang that ambushed that %ra? Funny business that, if you ask me.",
        "<--->",
        "Those guys who ambushed that %ra weren't from around here. Hired assassins."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Hear some mystery man is hiring assassins to kill a certain %ra mercenary.",
        "<--->",
        "_contact_ was mad as can be. You'd think %g'd be happy to see %g3 cousin."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Princess Elysana has asked me to escort",
        " her cousin _foil_ to ___contact_",
        " of ____contact_ to meet _contact_. %G will pay",
        " me =reward_ gold, and give me something",
        " relative to the Totem."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    _foil_ suddenly runs away, %g3",
        "<ce>               feet making no sound as %g disappears into",
        "<ce>                              the shadows."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       %pcf, it wasn't my fault!",
        "<ce>                 I was hired to set you up! Here, take",
        "<ce>                 the _reward_ gold. Some guy in a gray",
        "<ce>                   cloak paid me exactly that much to",
        "<ce>                      do it. _foil_ was just some",
        "<ce>                  whore paid to go with you. You know,",
        "<ce>                 I just remembered. I have _bribe_ gold",
        "<ce>                   pieces that are just too heavy to",
        "<ce>                 carry anymore. Why don't you take them",
        "<ce>                        and I'll just be going."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Kill %pcn before too much is",
        " learned. Use any means.",
        "<ce>                                    ",
        "<ce>                                 -- W."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                   A street urchin races up calling",
        "<ce>                         \"Message for %pcn from",
        "<ce>                  the man in gray.\" The child runs off",
        "<ce>                  before you can grab him, leaving you",
        "<ce>                            holding a note."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%pcn,",
        " ",
        " My good friend Lord Woodborne says",
        " you are a hero that can be trusted.",
        " I would be truly indebted to you if",
        " you would stop by some time to chat.",
        " Maybe you could even do something",
        " for me. I would be oh so grateful.",
        " ",
        "<ce>                            Princess Elysana",
        "<ce>                             Castle Wayrest"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "%pcf,",
        " ",
        " If you don't want to be dead as",
        " Lysandus, stop your investigations",
        " immediately. Do you really want to",
        " risk your life for a dead man?",
        " You are being watched."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%pcn needs to die. No excuses.",
        "<ce>                                    ",
        "<ce>                                 -- W."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                      _foil_ says \"Who were those",
        "<ce>                  barbarians? They almost killed you!",
        "<ce>                   Maybe you should just forget about",
        "<ce>                           Lysandus' ghost.\""
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                       _foil_ says \"You're much",
        "<ce>                          tougher than Elysana",
        "<ce>                          said you would be.\""
      ]
    }
  ],
  "order": [
    "cast:_note_",
    "cast:_reward_",
    "cast:_letter45_",
    "cast:_letter46_",
    "cast:_letter47_",
    "cast:_bribe_",
    "cast:_elysana_",
    "cast:_foil_",
    "cast:_contact_",
    "task:0",
    "cast:_giveLetter_",
    "cast:_S.14_",
    "cast:_barbarians_",
    "cast:_knights_",
    "task:1",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22"
  ]
};
