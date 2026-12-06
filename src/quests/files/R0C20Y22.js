// Translated from vendor/dfu-quests/Quests/R0C20Y22.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C20Y22",
  "title": "Business with Orcs",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C20Y22.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _item_ to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "orsinium",
        "text": "Seek out _orsinium_ in ___orsinium_, as the dying orc begged",
        "optional": true,
        "open": {
          "task": "_S.07_"
        },
        "done": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_S.08_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "orsinium",
        "text": "_orsinium_ says the _item_ was stolen from Orsinium, and asks you to give it back to the orcs.",
        "choices": [
          {
            "id": "return",
            "text": "Give the _item_ to _orsinium_",
            "sets": "_S.05_"
          },
          {
            "id": "keep",
            "text": "Keep it for _questgiver_",
            "sets": "_bookstore_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "returned",
        "text": "The _item_ is going home to Orsinium, and _questgiver_ will not forgive it.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "betrayal",
        "standing": {
          "Orsinium": 5
        }
      },
      {
        "id": "delivered",
        "text": "Orsinium's plunder reached _contact_, and the orcs will remember who carried it.",
        "on": {
          "task": "_npcclicked_"
        },
        "pay": "standard",
        "standing": {
          "Orsinium": -2
        }
      },
      {
        "id": "failed",
        "text": "The _item_ never reached _contact_, and _questgiver_ has no use for you.",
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
      "item": "trinket"
    },
    "_questgiver_": {
      "person": "group Questor anyInfo 1015 rumors 1016"
    },
    "_contact_": {
      "person": "group Local_3.0 remote"
    },
    "_orsinium_": {
      "person": "face 184 faction Orsinium remote anyInfo 1012 rumors 1013"
    },
    "_queston_": {
      "clock": "00:00 0 flag 3 range 3 5"
    },
    "_note_": {
      "foe": "is 3 Orc"
    },
    "_F.01_": {
      "foe": "is Orc_sergeant"
    }
  },
  "stages": [
    {
      "head": "Place orcCastle permanent OrsiniumCastle3",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for location orcCastle person _orsinium_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "create npc _orsinium_ ",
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
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _orsinium_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "say 1022 ",
        "change repute with _orsinium_ by +30 "
      ]
    },
    {
      "head": "until _S.05_ performed:",
      "do": [
        "create foe _note_ every 5 minutes 12 times with 35% success ",
        "create foe _F.01_ every 10 minutes 12 times with 35% success "
      ]
    },
    {
      "head": "_bookstore_ task:",
      "do": [
        "get item _item_ ",
        "say 1023 ",
        "change repute with _orsinium_ by -10 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _F.01_ ",
        "add dialog for person _orsinium_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "toting _item_ and _orsinium_ clicked ",
        "prompt 1021 yes _S.05_ no _bookstore_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   Ah, %pcf, I am glad you're here.",
        "<ce>            If you are available for hire, I am looking for",
        "<ce>                 someone to purvey a special _item_ to",
        "<ce>             an acquaintance of mine. The reward, I think,",
        "<ce>                 you will find to be extremely liberal,",
        "<ce>              to compensate for the danger of the mission.",
        "<ce>                          Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Really? Too busy, perhaps. That is a shame."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Excellent. Here's the _item_.",
        "<ce>                    Now, _contact_ needs to have it",
        "<ce>          in ___contact_ in =queston_ days.  That ought to be",
        "<ce>               plenty of time, I hope.  _contact_ will be",
        "<ce>               easy to find -- just look for a =contact_",
        "<ce>                  at __contact_.  By the way, you may",
        "<ce>           encounter some orcs who do not want this shipment",
        "<ce>          made.  I trust you know how to deal with their kind.",
        "<ce>                               Good luck."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>              Speed is vital, %pcf.  Orcs have been seen",
        "<ce>                prowling around ___questgiver_ at night.",
        "<ce>                You had best get on the road before they",
        "<ce>                             become bolder."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, good to see you %pcf. And the",
        "<ce>                 _item_ too. Excellent. Here's a little",
        "<ce>               trinket for your trouble. I hope you like",
        "<ce>                      red. Take care of yourself."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_questgiver_ is still in the smuggling business, I hear.",
        "<--->",
        "<ce>  I hear the guards chased off a couple of orcs last night.  I wonder",
        "<ce>                    what would bring them into town?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Someone found a very lovely _item_ around here recently.",
        "<--->",
        "I hear _questgiver_ is mad as hell at some %ra adventurer."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some =contact_ was just here, waving around some _item_.",
        "<--->",
        "Some jewelry store has reported the theft of a big ruby, I hear."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I hear that your mission was a success, %pcf. That's good. Very good.",
        "<--->",
        "I was pleased to hear of the success of the delivery. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    You're the courier who couldn't",
        "<ce>                  complete the delivery, yes? Wouldn't",
        "<ce>                   I be a fool to waste my breath on",
        "<ce>                    you again?  That's a rhetorical",
        "<ce>                         question, by the way."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt: ",
        " _questgiver_ has hired me",
        " to deliver a _item_ to someone",
        " in ___contact_ named _contact_.",
        " %G will meet me at __contact_",
        " in =queston_ days to reward me if I have not",
        " already been minced by the orcs who are also",
        " after the _item_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "You don't want to have anything to do with that orc-lover from ___orsinium_.",
        "<--->",
        "_orsinium_ of ___orsinium_?  They say %g actually talks to orcs."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_orsinium_ is well-known in ___orsinium_ as an orc sympathizer.",
        "<--->",
        "<ce>I know for a fact that _orsinium_ is a filthy orc-lover.  I've seen %g2",
        "<ce> myself, meeting with the brutes outside of ___orsinium_.  %G should be run out",
        "<ce>                        of town, if you ask me."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "_questgiver_ will deny it, but they say %g's in the smuggling business.",
        "<--->",
        "<ce>_questgiver_ is said to be involved in a smuggling ring, bringing in loot",
        "<ce>                     plundered out of old Orsinium."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>_questgiver_ will bring the orcs down on all of us if he keeps dealing in",
        "<ce> plunder from Orsinium.  _orsinium_ has accused _questgiver_ publicly,",
        "<ce>              but nothing's been done about it, of course.",
        "                                     <--->",
        "<ce>I don't know where _questgiver_ gets it from, but I've seen %g2 wearing",
        "<ce> some exquisite antique jewelry lately.  Ancient Orsinium craftsmanship, if",
        "<ce>                           I'm not mistaken."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                   I'm glad you sought me out, %pcn.",
        "<ce>            You should know that the _item_ you are carrying",
        "<ce>       was stolen from Orsinium, the ancient capital of the orcs.",
        "<ce>              _questgiver_, like most people, treats orcs",
        "<ce>        as beneath contempt, hence they are forced to resort to",
        "<ce>      violence to recover their stolen property.  However, I hope",
        "<ce>       that you are more enlightened than your employer.  If you",
        "<ce>       give me the _item_, I will see that it is returned to its",
        "<ce>                            rightful owners."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                        Do you give the _item_?"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>              I'm glad I was right about you.  Thank you,",
        "<ce>                    %pcf.  We will not forget this."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                That is most regrettable.  Well, we all",
        "<ce>                 have our reasons.  I hope you can live",
        "<ce>                          with this decision."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>            As the orc crumples to the ground, it gasps in",
        "<ce>                    a barely comprehensible accent,",
        "<ce>                 \"_orsinium_ ... go ... _orsinium_ ...\""
      ]
    }
  ],
  "order": [
    "cast:_reward_",
    "cast:_item_",
    "cast:_questgiver_",
    "cast:_contact_",
    "cast:_orsinium_",
    "task:0",
    "cast:_queston_",
    "cast:_note_",
    "cast:_F.01_",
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
    "task:11"
  ]
};
