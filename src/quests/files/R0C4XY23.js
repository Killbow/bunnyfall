// Translated from vendor/dfu-quests/Quests/R0C4XY23.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C4XY23",
  "title": "The Daedric Book",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C4XY23.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the book, _item_, to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "mediator",
        "text": "Seek out _oblivion_, who alone can call the daedra off",
        "optional": true,
        "open": {
          "task": "_killmon_"
        },
        "done": {
          "task": "_clickoblivion_"
        }
      }
    ],
    "branches": [
      {
        "id": "mediator",
        "text": "_oblivion_, the mediator between Oblivion and Tamriel, demands the book to call off the daedra.",
        "choices": [
          {
            "id": "surrender",
            "text": "Give _item_ to _oblivion_",
            "sets": "_thankyou_"
          },
          {
            "id": "refuse",
            "text": "Refuse, and keep the book",
            "sets": "_gimmegimme_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "surrendered",
        "text": "You gave _item_ up to _oblivion_, and Oblivion has taken note of you.",
        "on": {
          "task": "_thankyou_"
        },
        "pay": "betrayal",
        "standing": {
          "Oblivion": 5
        }
      },
      {
        "id": "defied",
        "text": "You refused _oblivion_ to the face, and _item_ reached _contact_ despite the daedra.",
        "on": {
          "all": [
            {
              "task": "_npcclicked_"
            },
            {
              "task": "_gimmegimme_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "Oblivion": -3
        }
      },
      {
        "id": "delivered",
        "text": "_item_ reached _contact_, and the daedra could not stop you.",
        "on": {
          "task": "_npcclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The book never reached _contact_, and _questgiver_ is still in trouble with the daedra.",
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
      "item": "ruby"
    },
    "_item_": {
      "item": "book2"
    },
    "_map_": {
      "item": "letter used 1030"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "faction Dancers remote"
    },
    "_oblivion_": {
      "person": "factiontype Daedra remote anyInfo 1013 rumors 1014"
    },
    "_skeffingcoven_": {
      "place": "permanent SkeffingtonCoven"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 3 5"
    },
    "_firedaedra_": {
      "foe": "is Fire_daedra"
    },
    "_frostdaedra_": {
      "foe": "is Frost_daedra"
    },
    "_seducer_": {
      "foe": "is Daedra_seducer"
    },
    "_lesserdaedra_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _oblivion_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "pick one of _yesmap_ _nomap_ _nomap_ _nomap_ ",
        "_map_ used do _readmap_ ",
        "create npc _oblivion_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "variable _pchasitem_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _item_ and _contact_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_thankyou_ task:",
      "do": [
        "say 1012 ",
        "change repute with _oblivion_ by +20 ",
        "end quest"
      ]
    },
    {
      "head": "until _thankyou_ performed:",
      "do": [
        "create foe _firedaedra_ every 6 minutes 7 times with 25% success ",
        "create foe _seducer_ every 12 minutes 7 times with 50% success ",
        "create foe _lesserdaedra_ every 3 minutes 7 times with 12% success ",
        "create foe _frostdaedra_ every 4 minutes 7 times with 17% success "
      ]
    },
    {
      "head": "_clickoblivion_ task:",
      "do": [
        "toting _item_ and _oblivion_ clicked ",
        "prompt 1011 yes _thankyou_ no _gimmegimme_ "
      ]
    },
    {
      "head": "_gimmegimme_ task:",
      "do": [
        "get item _item_ ",
        "say 1025 ",
        "change repute with _oblivion_ by -10 "
      ]
    },
    {
      "head": "_killmon_ task:",
      "do": [
        "killed 1 _seducer_ ",
        "add dialog for person _oblivion_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_hitseducer_ task:",
      "do": [
        "injured _seducer_ "
      ]
    },
    {
      "head": "_readmap_ task:",
      "do": [
        "reveal _skeffingcoven_ in province 38 at 5531 "
      ]
    },
    {
      "head": "variable _yesmap_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_placemap_ task:",
      "do": [
        "when _yesmap_ and _hitseducer_ ",
        "give item _map_ to _seducer_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               %pcf, old friend, am I glad you're here.",
        "<ce>             I am in trouble with a group of daedra and am",
        "<ce>                 looking for someone to purvey a rare",
        "<ce>                   manuscript to an acquaintance of",
        "<ce>              mine. The reward will be extremely liberal,",
        "<ce>              but the possibility of daedric intervention",
        "<ce>                  is quite high.  Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     I understand, %pcf. You are a",
        "<ce>                               busy %ra."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Excellent. Here's the book, _item_.",
        "<ce>                    Now, _contact_ needs to have it",
        "<ce>                   in __contact_ in =queston_ days.",
        "<ce>                    You can still make it, I think.",
        "<ce>                 Just be on guard against the daedra.",
        "<ce>                              Good luck."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>              Unless you have already delivered the book,",
        "<ce>                    we have nothing to talk about."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Ah, good to see you %pcf. And",
        "<ce>                  _item_ too. Excellent.  I hope the",
        "<ce>                   daedra didn't cause you too much",
        "<ce>                  difficulty.  Ha!  If they actually",
        "<ce>                 knew what I can use this little book",
        "<ce>                  for, they would have sent twice the",
        "<ce>                   number to stop you!  Here is your",
        "<ce>                      reward for a job well done."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The daedra are excited tonight. You can feel it in the air.",
        "<--->",
        "What could _questgiver_ have done to infuriate the daedra so?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Someone found a very rare book around here recently.",
        "<--->",
        "I hear _questgiver_ is mad as hell at some %ra adventurer."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>Some =contact_ was just here, waving around some old book and cackling to %g2-",
        "<ce>                                 self.",
        "                                     <--->",
        "Some jewelry store has reported the theft of a big ruby, I hear."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I told my contact that you were tougher than any daedra. Guess you proved it.",
        "<--->",
        "Hail to thee, circumventer of daedra. What can your friend do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 The daedra proved to be too much, eh,",
        "<ce>                     %pcf? I'm disappointed. I had",
        "<ce>                    expected much better from you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        "_questgiver_ has",
        " sent me to ___contact_ to deliver a certain",
        " book, _item_, to _contact_ in",
        " ___contact_. I have =queston_ days",
        " to deliver it to get my reward. A group of",
        " daedra apparently wants my mission to fail."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>             Greetings, %pcn.  I have been expecting you.",
        "<ce>             I am _oblivion_, at your service.  My friends",
        "<ce>              in Oblivion tell me that you have involved",
        "<ce>          yourself in their affairs.  I may still be able to",
        "<ce>           placate them, but I must have the book you carry.",
        "<ce>             I should warn you, daedra have long memories.",
        "<ce>              Now, give it to me, before it is too late!"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>               As you hand over the book, a shadowy form",
        "<ce>                             materializes:",
        "<ce>                                    ",
        " \"Oblivion appreciates your service, %pcf.",
        " We have been watching you. It would seem that our",
        " interest has been justifiable.\"",
        "<ce>                                    ",
        "<ce>                   You feel the book disappear from",
        "<ce>               your grasp as the figure vanishes again."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_oblivion_ is a powerful mage living in ___oblivion_.",
        "<--->",
        "_oblivion_ of ___oblivion_?  %G's in league with the Daedra, I hear."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_oblivion_ is some kind of sorcerer, I think.  Try __oblivion_ in ___oblivion_.",
        "<--->",
        "<ce>  A dangerous meddler in daedric affairs.  You'll find _oblivion_ in",
        "<ce>                     ___oblivion_, at __oblivion_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                You deal the daedra a fearful blow, but",
        "<ce>             it remains upright for a moment, eyes locked",
        "<ce>             with yours, and a harsh voice issues from its",
        "<ce>                            bloody throat:",
        "<ce>                                    ",
        " \"You may slay my mortal form, %pcn,",
        " but my brethren will harry you mercilessly",
        " until we pluck the book from",
        " your lifeless hand.  If you wish to avoid",
        " this fate, seek out _oblivion_",
        " and surrender it to %g2.  As the",
        " mediator between your world and mine,",
        " %g alone can persuade my Lord to call",
        " us off the hunt.\""
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>             Insolent puppy!  You come here asking for my",
        "<ce>         help, then refuse my advice?  May Oblivion take you!"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                This parchment reveals the location of",
        "<ce>                 Skeffington Coven in Ykalon, whatever",
        "<ce>                             that may be."
      ]
    }
  ]
};
