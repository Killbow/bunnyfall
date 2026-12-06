// Translated from vendor/dfu-quests/Quests/K0C01Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C01Y10",
  "title": "Background Information",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C01Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find the Bothdorjii Scroll in ___mondung_. A daedra guards it.",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "atronach",
        "text": "Destroy the fire atronach the scroll called forth",
        "optional": true,
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "foeDead": "_F.01_"
        }
      },
      {
        "id": "bring",
        "text": "Bring the scroll to _qgiver_ in __qgiver_ within =queston_ days",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "any": [
            {
              "task": "_S.04_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "scroll",
        "text": "_qgiver_ will trade the truth about your shipwreck for a scroll that wakes the Princes' servants.",
        "choices": [
          {
            "id": "keep",
            "text": "Hand over the scroll and hear the truth about the storm",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Burn it, for words that wake the Princes are better unread",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "told",
        "text": "_qgiver_ has the Bothdorjii Scroll, and you know who sent the storm.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "burned",
        "text": "The Bothdorjii Scroll is ash, and the truth about the storm went unspoken.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "none",
        "standing": {
          "Generic_Temple": 3,
          "The_Merchants": -2
        },
        "failure": true
      },
      {
        "id": "failed",
        "text": "The scroll never reached _qgiver_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Merchants"
  },
  "cast": {
    "_bothdorjii_": {
      "item": "letter used 1011"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guardian_": {
      "foe": "is Daedroth"
    },
    "_F.01_": {
      "foe": "is Fire_atronach"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _bothdorjii_ at _mondung_ ",
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "place foe _guardian_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked item _bothdorjii_ ",
        "_bothdorjii_ used do _S.02_ ",
        "say 1012 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "say 1015",
        "create foe _F.01_ every 1 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _queston_ and _S.01_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "toting _bothdorjii_ and _qgiver_ clicked ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "injured _F.01_ ",
        "say 1014 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                           You're %pcn, yes?",
        "<ce>                     The one who was shipwrecked?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      That's funny. You look just",
        "<ce>                         like %pcn. Oh, well."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             I thought so. That storm that destroyed your",
        "<ce>            boat was no natural winter squall, but I guess",
        "<ce>             you suspected as much. I will gladly tell you",
        "<ce>               what I know about it, if you will find a",
        "<ce>              particular rare scroll for me. This is not",
        "<ce>             the type of job I could give to the Fighters",
        "<ce>              Guild, for the scroll is protected by some",
        "<ce>               powerful daedric spirits and has the power",
        "<ce>                 to summon creatures from the plane of",
        "<ce>                     Oblivion. Go to ___mondung_,",
        "<ce>               find the scroll, and bring it back to me",
        "<ce>                before =queston_ days have passed and I",
        "<ce>                  will tell you what I know about the",
        "<ce>                  tempest that nearly destroyed you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 Ah, the Bothdorjii Scroll. Very good.",
        "<ce>                 Now, let me tell you about the storm.",
        "<ce>                 You sailed an unmarked ship from the",
        "<ce>                Imperial City, but your identity, your",
        "<ce>                 mission, and your patron are known to",
        "<ce>                   the perceptive. An unknown agent",
        "<ce>                    convinced the Mad Witch of the",
        "<ce>                Wrothgarian Mountains, the grandmother",
        "<ce>                of the present king of Daggerfall, that",
        "<ce>                 your ship carried the murderer of her",
        "<ce>                 son, the late King Lysandus. That is",
        "<ce>                       all that I can tell you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The daedric stars burned bright and cold last evening.",
        "<--->",
        "Dire portents of daedra in Mundus have I seen."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You brought me the Bothdorjii Scroll, %pcf. How could I forget you for that?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   I don't see why I should talk to",
        "<ce>                         you at all, %pcf. You",
        "<ce>                 didn't bring me the Bothdorjii Scroll."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_",
        " of __qgiver_, ___qgiver_,",
        " has offered to tell me the truth about",
        " the storm that shipwrecked me when I",
        " first came to the Iliac Bay. In return,",
        " %g wants me to find a scroll hidden in",
        " ___mondung_ and bring it",
        " back in =queston_ days or less. The scroll is",
        " most likely guarded by a daedra of",
        " some kind."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         The Bothdorjii Scroll",
        "<ce>                                    ",
        " Breathe candent smoke on the veil of Oblivion",
        " And force the line dispelled",
        " Awaken the sleepless, unquiet Princes",
        " And bid Their standing servants rise",
        " It is the night when frost will burn",
        " When flame will freeze the lamplit lake",
        " When clouds of bats devour clouds of birds",
        " When boils and sores afflict the rich",
        " When a boy with wings doth curse the land",
        " If knowing lies fester on my tongue",
        " And such whens are but whispers in the night",
        " These words form a sentence of death",
        " But if the Day of Oblivion is indeed at hand",
        " Servants of the Dark, obey me"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       You have found the scroll",
        "<ce>                            _qgiver_ wants."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                   You smell a brief puff of rancid",
        "<ce>                   smoke and realize that the scroll",
        "<ce>                         that _qgiver_ wanted",
        "<ce>                           has disappeared."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                        You summoned me, %pcf.",
        "<ce>                    And now you reject my embrace?"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                A burst of fire flies from the scroll,",
        "<ce>                     creating a burning creature."
      ]
    }
  ]
};
