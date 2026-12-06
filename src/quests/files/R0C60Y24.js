// Translated from vendor/dfu-quests/Quests/R0C60Y24.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C60Y24",
  "title": "Business with Vampires",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C60Y24.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _item_ to the shaman _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "vampire",
        "text": "Meet _vampire_ at _vamphouse_ in __vamphouse_, as the vampires' letter asks",
        "optional": true,
        "open": {
          "task": "_readnote_"
        },
        "done": {
          "task": "_vampclicked_"
        },
        "mark": "_vamphouse_"
      }
    ],
    "branches": [
      {
        "id": "offer",
        "text": "_vampire_ offers gold and a magic _vampitem_ if the _item_ goes to the vampires instead.",
        "choices": [
          {
            "id": "sell",
            "text": "Sell the _item_ to _vampire_",
            "sets": "_thankyou_"
          },
          {
            "id": "refuse",
            "text": "Stay loyal to _questgiver_",
            "sets": "_gimme_"
          }
        ]
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "sold",
        "text": "_vampire_ has the _item_, and you have the vampires' gold. _questgiver_ will not be pleased.",
        "on": {
          "task": "_thankyou_"
        },
        "pay": "betrayal",
        "standing": {
          "Generic_Temple": -3
        }
      },
      {
        "id": "refused",
        "text": "You turned down _vampire_'s gold, and the _item_ reached _contact_ all the same.",
        "on": {
          "all": [
            {
              "task": "_npcclicked_"
            },
            {
              "task": "_gimme_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "Generic_Temple": 3
        }
      },
      {
        "id": "delivered",
        "text": "The _item_ reached _contact_, despite the nightstalkers.",
        "on": {
          "task": "_npcclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item_ never reached _contact_, and the reward was forfeit.",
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
      "item": "Holy_relic"
    },
    "_map_": {
      "item": "letter used 1030"
    },
    "_note_": {
      "item": "letter used 1040"
    },
    "_vampreward_": {
      "item": "gold"
    },
    "_vampitem_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "group Cleric remote anyInfo 1015 rumors 1015"
    },
    "_vampire_": {
      "person": "face 1 factiontype Vampire_Clan remote"
    },
    "_vamphouse_": {
      "place": "remote house1"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 4"
    },
    "_vampires_": {
      "foe": "is Vampire"
    },
    "_vampleader_": {
      "foe": "is Ancient_vampire"
    }
  },
  "stages": [
    {
      "head": "Place kykosCoven permanent KykosCoven",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for location _vamphouse_ person _vampire_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _item_ ",
        "pick one of _yesmap_ _nomap_ _nomap_ _nomap_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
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
      "head": "_vampclicked_ task:",
      "do": [
        "toting _item_ and _vampire_ clicked ",
        "prompt 1011 yes _thankyou_ no _gimme_ "
      ]
    },
    {
      "head": "_thankyou_ task:",
      "do": [
        "get item _vampreward_ ",
        "get item _vampitem_ ",
        "say 1012 ",
        "make _vampitem_ permanent ",
        "make _vampreward_ permanent ",
        "change repute with _vampire_ by +10 ",
        "end quest"
      ]
    },
    {
      "head": "_gimme_ task:",
      "do": [
        "get item _item_ ",
        "say 1013 ",
        "change repute with _vampire_ by -5 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "daily from 05:50 to 17:30 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _vampires_ "
      ]
    },
    {
      "head": "_readmap_ task:",
      "do": [
        "reveal kykosCoven in province 11 at 484567 "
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
        "when _yesmap_ and _S.08_ ",
        "_map_ used do _readmap_ ",
        "give item _map_ to _vampires_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "injured _vampleader_ ",
        "_note_ used do _readnote_ ",
        "give item _note_ to _vampleader_ "
      ]
    },
    {
      "head": "_readnote_ task:",
      "do": [
        "add dialog for location _vamphouse_ ",
        "create npc at _vamphouse_ ",
        "place npc _vampire_ at _vamphouse_ "
      ]
    },
    {
      "head": "_conhouse_ task:",
      "do": [
        "when not _S.07_ and not _thankyou_ ",
        "create foe _vampires_ every 10 minutes 8 times with 25% success ",
        "create foe _vampleader_ every 20 minutes 1 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  %pcf, always a pleasure to see you,",
        "<ce>             my dear friend, especially when I need help.",
        "<ce>                    I need to get this _item_ to my",
        "<ce>                   contact in ___contact_, but I've",
        "<ce>             received word that a vampiric tribe does not",
        "<ce>              want my courier to get through. You're the",
        "<ce>               only person I can think of who might get",
        "<ce>                       it through. Will you try?"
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
        "<ce>                   Ah, marvelous. Here's the _item_.",
        "<ce>                    Now, _contact_ needs to have it",
        "<ce>                   in __contact_ in =queston_ days.",
        "<ce>                   Look for a =contact_.  You can't",
        "<ce>            miss %g2.  And don't get yourself killed in the",
        "<ce>                   process. Good luck and thank you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                 %pcf, you are wasting precious time.",
        "<ce>                    Get on the road to ___contact_",
        "<ce>                             immediately."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, good to see you %pcf. And the",
        "<ce>              _item_ too. Excellent. Those nightstalkers",
        "<ce>            were wise to try to keep this out of my hands.",
        "<ce>                Here's a little gold for your trouble.",
        "<ce>                        Take care of yourself."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "They're doing some research into some vampiric matters in __contact_, I hear.",
        "<--->",
        "_contact_, one of the greatest of the vampire hunters, has joined __contact_."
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
        "It seems safer to walk the streets in %reg, I've noticed.",
        "<--->",
        "Sure, vampire attacks are becoming rarer. But it's not time to get cocky yet."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I guess the bloodsuckers learned their lesson, eh, %pcf? What can I do for you?",
        "<--->",
        "I understand that the delivery went through. Of course, no surprise to me."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  The vampires proved too much, %pcf?",
        "<ce>              Don't feel bad -- they are a powerful lot.",
        "<ce>                   Now is not a good time to speak."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ wants",
        " me to deliver a particular _item_ to",
        " %g3 contact in ___contact_, a shaman",
        " named _contact_ at __contact_.",
        " The local vampires apparently do not want",
        " me to complete the delivery, but I need to",
        " get the _item_ to ___contact_ within =queston_",
        " days or my reward is forfeit."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                   So, you must be the doughty %pcn.",
        "<ce>                  Welcome to my humble abode.  When I",
        "<ce>                  heard that =vampleader_'s attack on",
        "<ce>                  you failed, I wondered if you might",
        "<ce>                look me up.  Let me introduce myself --",
        "<ce>                I am _vampire_ of ==vampire_, the most",
        "<ce>                 ancient and respected of the vampire",
        "<ce>                   bloodlines.  Now, I realize that",
        "<ce>                 you have agreed to deliver a certain",
        "<ce>                 _item_ to that notorious executioner",
        "<ce>                   _contact_.  ==vampire_ would very",
        "<ce>                 much prefer if you made that delivery",
        "<ce>             to me instead.  Purely a semantic difference,",
        "<ce>               don't you agree?  Especially since we are",
        "<ce>               willing to pay you _vampreward_ gold plus",
        "<ce>                a magical _vampitem_ as a bonus.  What",
        "<ce>                do you say to that most generous offer?"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>              Marvelous. The up and coming %ra adventurer",
        "<ce>            makes a wise change of allegiance. _questgiver_",
        "<ce>            won't be pleased, but %g had best learn to love",
        "<ce>           disappointment.  It has been a distinct pleasure",
        "<ce>           doing business with you.  Perhaps you and I will",
        "<ce>              meet again on a more...intimate...occasion."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>               Your loyalty to _questgiver_ is touching,",
        "<ce>                 but quite unfortunate for both of us.",
        "<ce>                You can let yourself out, %pcf.  Oh, by",
        "<ce>              the way, don't sleep too soundly at night.",
        "<ce>                 ==vampire_ always settle their debts."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "_contact_ has been leading the crusade to drive the vampires out of %reg.",
        "<--->",
        "<ce>Sometimes I wonder if all the people _contact_ has burned at the stake",
        "<ce> were really vampires.  It's hard to believe there are so many around."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                  The parchment shows the location of",
        "<ce>              Kykos Coven in Dak'fron, whatever that is.",
        "<ce>                 You quickly mark it down on your map."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "=vampleader_,",
        " ",
        " That thrice-damned _questgiver_ has finally",
        " acquired the _item_ %g has been looking for,",
        " and is sending it over to _contact_.",
        " You know as well as I that ==vampire_",
        " cannot allow it to arrive.  _questgiver_",
        " is expecting us to try to stop %g2, so %g is looking",
        " for a %ra named %pcn to act as courier.",
        " Do not underestimate this one -- %pcf has",
        " quite a reputation.  Bring the _item_ to me at",
        " once -- I will wait for you at _vamphouse_ in",
        " __vamphouse_.",
        " ",
        "                            Yours in Death,",
        " ",
        "                            _vampire_"
      ]
    }
  ],
  "order": [
    "cast:_reward_",
    "cast:_item_",
    "cast:_map_",
    "cast:_note_",
    "cast:_vampreward_",
    "cast:_vampitem_",
    "cast:_questgiver_",
    "cast:_contact_",
    "cast:_vampire_",
    "task:0",
    "cast:_vamphouse_",
    "cast:_queston_",
    "cast:_vampires_",
    "cast:_vampleader_",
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
    "task:15"
  ]
};
