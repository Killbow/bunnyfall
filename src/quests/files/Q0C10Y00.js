// Translated from vendor/dfu-quests/Quests/Q0C10Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C10Y00",
  "title": "A Great Errand",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C10Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "first",
        "text": "Find the _item1_ in ___dungeon1_",
        "done": {
          "any": [
            {
              "task": "_batty_"
            },
            {
              "item": "_item1_"
            },
            {
              "task": "_pchasitem1_"
            }
          ]
        },
        "mark": "_dungeon1_"
      },
      {
        "id": "second",
        "text": "Find the _item2_ in ___dungeon2_",
        "done": {
          "any": [
            {
              "task": "_S.12_"
            },
            {
              "item": "_item2_"
            },
            {
              "task": "_pchasitem2_"
            }
          ]
        },
        "mark": "_dungeon2_"
      },
      {
        "id": "third",
        "text": "Find the _item3_ in ___dungeon3_",
        "done": {
          "any": [
            {
              "task": "_S.13_"
            },
            {
              "item": "_item3_"
            },
            {
              "task": "_pchasitem3_"
            }
          ]
        },
        "mark": "_dungeon3_"
      },
      {
        "id": "brew",
        "text": "Bring all three to _qgiver_ in ___qgiver_ before the brew cools",
        "done": {
          "task": "_S.15_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The weather-weaving brew is made, and ==qgiver_ paid in glittering stones.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The brew went cold without its three ingredients.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_item1_": {
      "item": "mythic"
    },
    "_item2_": {
      "item": "mineral"
    },
    "_item3_": {
      "item": "organs"
    },
    "_reward1_": {
      "item": "malachite"
    },
    "_reward2_": {
      "item": "turquoise"
    },
    "_reward3_": {
      "item": "jade"
    },
    "_qgiver_": {
      "person": "group Questor anyInfo 1011"
    },
    "_dungeon1_": {
      "place": "remote dungeon6"
    },
    "_dungeon2_": {
      "place": "remote dungeon12"
    },
    "_dungeon3_": {
      "place": "remote dungeon10"
    },
    "_queston_": {
      "clock": "6.22:40 10.10:00 flag 17 range 0 5"
    },
    "_F.00_": {
      "foe": "is Gargoyle"
    },
    "_wereboar_": {
      "foe": "is Wereboar"
    },
    "_spriggan_": {
      "foe": "is Spriggan"
    },
    "_mummy_": {
      "foe": "is Mummy"
    },
    "_zombie_": {
      "foe": "is Zombie"
    },
    "_skeleton_": {
      "foe": "is Skeletal_warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _item3_ at _dungeon3_ ",
        "place item _item2_ at _dungeon2_ ",
        "place item _item1_ at _dungeon1_ ",
        "start timer _queston_ ",
        "reveal _dungeon3_ ",
        "reveal _dungeon2_ ",
        "reveal _dungeon1_ ",
        "log 1015 step 0 ",
        "pc at _dungeon1_ set _S.10_ ",
        "pc at _dungeon2_ set _S.14_ "
      ]
    },
    {
      "head": "_pchasitem1_ task:",
      "do": [
        "toting _item1_ and _qgiver_ clicked",
        "say 1024"
      ]
    },
    {
      "head": "_pchasitem2_ task:",
      "do": [
        "toting _item2_ and _qgiver_ clicked ",
        "say 1025"
      ]
    },
    {
      "head": "_pchasitem3_ task:",
      "do": [
        "toting _item3_ and _qgiver_ clicked ",
        "say 1026"
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_a1_ task:",
      "do": [
        "create foe _zombie_ every 15 minutes 5 times with 5% success ",
        "place foe _zombie_ at _dungeon1_ "
      ]
    },
    {
      "head": "_a2_ task:",
      "do": [
        "create foe _mummy_ every 10 minutes 5 times with 5% success ",
        "place foe _mummy_ at _dungeon1_ "
      ]
    },
    {
      "head": "_a3_ task:",
      "do": [
        "create foe _skeleton_ every 12 minutes 5 times with 5% success ",
        "place foe _skeleton_ at _dungeon1_ "
      ]
    },
    {
      "head": "_a4_ task:",
      "do": [
        "create foe _F.00_ every 10 minutes 5 times with 5% success ",
        "place foe _F.00_ at _dungeon2_ "
      ]
    },
    {
      "head": "_a5_ task:",
      "do": [
        "create foe _spriggan_ every 15 minutes 5 times with 5% success ",
        "place foe _spriggan_ at _dungeon2_ "
      ]
    },
    {
      "head": "_a6_ task:",
      "do": [
        "create foe _wereboar_ every 12 minutes 5 times with 5% success ",
        "place foe _wereboar_ at _dungeon2_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "pick one of _a1_ _a2_ _a3_ _a1_ "
      ]
    },
    {
      "head": "_batty_ task:",
      "do": [
        "clicked item _item1_ say 1021 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "clicked item _item2_ say 1022"
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "clicked item _item3_ say 1023 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "pick one of _a4_ _a5_ _a6_ _a4_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _pchasitem1_ and _pchasitem2_ and _pchasitem3_ ",
        "give pc _reward1_",
        "give pc _reward2_",
        "give pc _reward3_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    If thou wisheth the help of the",
        "<ce>                         ==qgiver_, first thou",
        "<ce>                     must help us. Will thou bring",
        "<ce>                      us the three ingredients we",
        "<ce>                       need to complete our brew?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 Then get thee from our coven ground,",
        "<ce>                    for ill favor follows those who",
        "<ce>                      expect the world for aught."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   We witches need three ingredients",
        "<ce>                   we cannot find to make our brew of",
        "<ce>                   weather weaving.  First, a perfect",
        "<ce>                       _item1_ from ___dungeon1_.",
        "<ce>                    Second, search ___dungeon2_ for",
        "<ce>                  _item2_, which will make the clouds",
        "<ce>                  boil.  Lastly, the most efficacious",
        "<ce>                      _item3_ thou must bring from",
        "<ce>                     ___dungeon3_.  Bring us these",
        "<ce>                        things in =queston_ days",
        "<ce>                       before our stew doth cool."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       We need _item1_, _item2_,",
        "<ce>                           and _item3_, %pcn.",
        "<ce>                     We have not time for chatter."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Quick, sister, take this %ra's load.",
        "<ce>                           Mince the _item1_,",
        "<ce>                         peel the _item2_, and",
        "<ce>                          grind the _item3_ to",
        "<ce>                  bits. Here, we have three glittering",
        "<ce>                 baubles we have no use for. Take them,",
        "<ce>                   %pcn, as our way of thanking thee."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The weather has been predictable lately. The Witches must be sleeping.",
        "<--->",
        "One of those witches tried to come to town on business, but we chased her out."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Remember when the witches cursed our %t? Guess they're losing their spark.",
        "<--->",
        "It's said that the ==qgiver_ are losing their skills."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "You can almost feel the energy. Like the air is getting ready to explode.",
        "<--->",
        "Whoever says the ==qgiver_ are losing their skills is a doomed fool."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "For the _item1_, _item2_, and _item3_, I am at thy service, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  I asked thee for ingredients three,",
        "<ce>                     but thou didst fail ==qgiver_.",
        "<ce>                        Get thee from my sight."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "She's one of the ==qgiver_. Someone to be polite to.",
        "<--->",
        "She's a mighty prophetess, affiliated with the ==qgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " If I want to win the regard of _qgiver_,",
        " I must retrieve three items for %g2",
        " and bring them back to the",
        " ==qgiver_ in =queston_ days. The",
        " three items -- _item1_, _item2_,",
        " and _item3_ -- must be brought",
        " from ___dungeon1_, ___dungeon2_,",
        " and ___dungeon3_ respectively.",
        " I seem to have my work cut out for me."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      You have found the _item1_",
        "<ce>                        that _qgiver_ asked for."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                       This must be the _item2_",
        "<ce>                         that _qgiver_ wanted."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                      This looks like the _item3_",
        "<ce>                         that _qgiver_ needed."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>  You offer up the _item1_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>  You offer up the _item2_."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce>  You offer up the _item3_."
      ]
    }
  ]
};
