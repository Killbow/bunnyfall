// Translated from vendor/dfu-quests/Quests/S0000502.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000502",
  "title": "Former Student Part II",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000502.txt",
  "sheet": {
    "objectives": [
      {
        "id": "messenger",
        "text": "Meet _rebel_'s messenger at _tavern_ in __tavern_ of ____tavern_",
        "open": {
          "any": [
            {
              "step": 0
            },
            {
              "item": "_letter_"
            }
          ]
        },
        "done": {
          "task": "_S.01_"
        },
        "fail": {
          "task": "_S.14_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "tower",
        "text": "Meet _rebel_ inside Direnni Tower on the Isle of Balfiera",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.04_"
        },
        "fail": {
          "clockDone": "_towertime_"
        },
        "mark": "_direni1_"
      },
      {
        "id": "box",
        "text": "Find the _item_ _rebel_ wants, somewhere in Direnni Tower",
        "open": {
          "any": [
            {
              "task": "_S.07_"
            },
            {
              "task": "_S.08_"
            }
          ]
        },
        "done": {
          "task": "_goout_"
        },
        "mark": "_direni2_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_rebel_ has his box from Direnni Tower, and gave you a piece of his own work for the help.",
        "on": {
          "task": "_goout_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_rebel_'s jaunt to Direnni Tower came to nothing.",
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
    "_letter_": {
      "item": "letter used 1030"
    },
    "_item_": {
      "item": "item class 1 subclass 10"
    },
    "_reward_": {
      "item": "item class 4 subclass 3"
    },
    "_rebel_": {
      "person": "face 1 named Baltham_Greyman"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_direni1_": {
      "place": "permanent DirenniTower2"
    },
    "_direni2_": {
      "place": "permanent DirenniTower3"
    },
    "_S.00_": {
      "clock": "31.06:00 93.18:00"
    },
    "_S.03_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_towertime_": {
      "clock": "31.06:00 0 flag 1 range 0 1"
    },
    "_S.18_": {
      "clock": "00:01 0 flag 1 range 0 1"
    },
    "_outgoing_": {
      "clock": "62.12:00 97.05:20"
    },
    "_atronach_": {
      "foe": "is Iron_atronach"
    },
    "_guardian_": {
      "foe": "is Fire_daedra"
    },
    "_monster1_": {
      "foe": "is Mummy"
    },
    "_monster2_": {
      "foe": "is Zombie"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.00_ ",
        "pc at _direni1_ set _S.10_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "pc at _tavern_ set _S.05_ ",
        "_letter_ used do _readletter_ ",
        "place item _item_ at _direni2_ ",
        "start timer _S.03_ ",
        "give pc _letter_ notify 1070 ",
        "place npc _rebel_ at _direni1_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "injured _atronach_ ",
        "start timer _towertime_ ",
        "log 1021 step 1 ",
        "reveal _direni1_ in province 9 at 204718 ",
        "say 1032 ",
        "remove foe _atronach_ "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "log 1020 step 0 "
      ]
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _rebel_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "say 1031 ",
        "restrain foe _atronach_ ",
        "place foe _atronach_ at _tavern_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked item _item_ ",
        "place foe _guardian_ at _direni2_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _S.04_ and not _S.06_ ",
        "hide npc _rebel_ ",
        "say 1041 ",
        "add _rebel_ face ",
        "start task _accompany_"
      ]
    },
    {
      "head": "variable _accompany_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "toting _item_ and _rebel_ clicked ",
        "hide npc _rebel_",
        "say 1040 ",
        "give pc _reward_ ",
        "start task _goout_"
      ]
    },
    {
      "head": "_outgoing_ task:",
      "do": [
        "start quest 503 503 ",
        "end quest "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.06_ and _accompany_ ",
        "start timer _S.18_ ",
        "say 1042"
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.10_ and _accompany_ and not _goout_",
        "create foe _monster2_ every 7 minutes 10 times with 20% success ",
        "create foe _monster1_ every 5 minutes 10 times with 20% success "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "injured _monster1_ ",
        "say 1050 ",
        "cast Gods'_Fire spell on _monster1_ ",
        "unset _S.12_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "injured _monster2_ ",
        "say 1051 ",
        "cast Lightning spell on _monster2_ ",
        "unset _S.13_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.03_ and not _S.01_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _towertime_",
      "do": []
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when not _S.10_ and _accompany_ ",
        "when _towertime_ and _accompany_ ",
        "say 1043 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _S.16_ and _S.09_ ",
        "give pc _reward_ ",
        "start task _goout_"
      ]
    },
    {
      "head": "_goout_ task:",
      "do": [
        "remove log step 0",
        "remove log step 1",
        "drop _rebel_ face",
        "take _item_ from pc",
        "start timer _outgoing_"
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "say 1052 ",
        "cast Banish_Daedra spell on _guardian_"
      ]
    },
    {
      "head": "_timeup_ task:",
      "do": [
        "when _towertime_ and not _goout_",
        "when _S.16_ and not _goout_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>            Here's a little something I've been working on.",
        "<ce>                    See how you like it.  I'm off!"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _rebel_, the rebel mage",
        " who was once my quarry, has",
        " asked me to meet his messenger",
        " in _tavern_ in __tavern_",
        " of ____tavern_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " An atronach sent by _rebel_",
        " informed me that he would like me",
        " to help him explore Direnni Tower",
        " on the Isle of Balfiera.",
        " _rebel_ will meet me there,",
        " somewhere."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%pcn:  Greetings!",
        " ",
        " I hope this note finds you well.",
        " Are you interested in a little",
        " adventure?  If so, meet my messenger",
        " at _tavern_ in __tavern_",
        " in ____tavern_.",
        " ",
        "<ce>                 Your partner in Unsanctioned Magery,",
        "<ce>                                    ",
        "<ce>                                _rebel_"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                 A faint scent of brimstone greets you",
        "<ce>                     as you walk through the door.",
        "<ce>                    Is that an atronach over there?",
        "<ce>                       With a note pinned to its",
        "<ce>                        back saying, \"HIT ME\"?"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                     The atronach intones stonily:",
        "<ce>                                    ",
        "<ce>                    \"Hello %pcn.  I am =atronach_,",
        "<ce>                      humble servant of _rebel_.",
        "<ce>                 He asks if you would like to explore",
        "<ce>                 Direnni Tower on the Isle of Balfiera",
        "<ce>                  with him.  A magical place full of",
        "<ce>                 wonders beyond imagining.  My master",
        "<ce>               will wait inside for =towertime_ days.\"",
        "<ce>                                    ",
        "<ce>                   With that, =atronach_ disappears",
        "<ce>                          in a puff of smoke."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                     %pcf, good to see you again!",
        "<ce>                   You seem to have started without",
        "<ce>                   me -- that chest you're carrying",
        "<ce>                  is exactly the thing I was looking",
        "<ce>                   for.  You don't mind if I borrow",
        "<ce>                     it, do you?  Thanks so much!"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                   %pcf, I'm glad you could join my",
        "<ce>                  little party.  Listen, I'm looking",
        "<ce>                   for one specific thing, a _item_",
        "<ce>                  which I believe is somewhere within",
        "<ce>                 Direnni Tower.  You can keep anything",
        "<ce>                 else we find, all I want is that box.",
        "<ce>               Well then, let's be on our way, shall we?"
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>               Ah, this is the _item_ I was looking for.",
        "<ce>              Hmm, I was expecting there to be some kind",
        "<ce>                        of guardian... uh oh..."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                       Well then, it's been fun.",
        "<ce>                        Perhaps we can do this",
        "<ce>                        again sometime.  Ta ta!"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                       Take that! And that! You",
        "<ce>                           moldy old thing!"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                        That's the spirit!  How",
        "<ce>                     about a little of this, too!"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                      Bloody hell, let's get out",
        "<ce>                        of here!  If I can just",
        "<ce>                       get this spell to work..."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>                A raven circles overhead, then alights",
        "<ce>                 on your shoulder.  Most unusually, it",
        "<ce>               is carrying an engraved card in its beak.",
        "<ce>              It fixes you with one beady eye, tucks the",
        "<ce>                 card into your shirt, and flaps away."
      ]
    }
  ]
};
