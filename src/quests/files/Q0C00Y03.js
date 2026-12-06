// Translated from vendor/dfu-quests/Quests/Q0C00Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C00Y03",
  "title": "Public Relation",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C00Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "escort",
        "text": "Lead _child_ home to _home_ in __home_. The coven's enemies will try to stop you.",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_home_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_ for your _gem_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_child_ is home, and the kindness of ==qgiver_ is on every tongue.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_child_ never reached home with you, and ==qgiver_ are blamed for it.",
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
    "_gem_": {
      "item": "gem"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_child_": {
      "person": "face 105 faction Children"
    },
    "_daedra_": {
      "person": "face 69 factiontype Daedra male remote"
    },
    "_home_": {
      "place": "remote house2"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_warrior_": {
      "foe": "is Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "create foe _warrior_ every 15 minutes 40 times with 100% success msg 1012 ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "pc at _home_ set _S.01_ ",
        "add _child_ face "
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
        "say 1011 ",
        "drop _child_ face",
        "start task _S.07_"
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _S.03_ and _S.07_ ",
        "give pc _gem_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "when _S.03_ and not _S.07_ ",
        "clear _S.03_ _S.04_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _queston_ and not _S.07_ ",
        "say 1013 "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "variable _S.07_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        The ==qgiver_ actually",
        "<ce>                   could use thy assistance in a most",
        "<ce>                  absurd and yet serious matter. Thou",
        "<ce>                 hast no illusions that the witches of",
        "<ce>                        %reg are despised. None",
        "<ce>                  trust us for long, for our power and",
        "<ce>                 solitude make us a difficult force to",
        "<ce>                 manipulate. We have discovered a trap",
        "<ce>                  that will soon be sprung on us, and",
        "<ce>                  we need someone like thee to disable",
        "<ce>                   it. Art thou interested in such a",
        "<ce>                    quest, in exchange for a _gem_?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         Wilt thou not? %oth,",
        "<ce>                        the ==qgiver_ is used to",
        "<ce>                      the cowardice of our allies."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Thou wilt? Take then this child,",
        "<ce>                        _child_ %g says %g3 name",
        "<ce>                is. We found %g2 some days ago abandoned",
        "<ce>               by %g3 people. Clearly, %g has been placed",
        "<ce>               here so our enemies can prove that we are",
        "<ce>               involved in -- what do you suppose? Human",
        "<ce>                sacrifice? The corruption of innocents?",
        "<ce>              Nothing so mundane as kidnapping I'd wager.",
        "<ce>                       _child_ tells us that %g3",
        "<ce>                   parents live at _home_ in __home_.",
        "<ce>               Lead the child back, but beware. Our fine",
        "<ce>                 enemies would rather murder the two of",
        "<ce>                ye than allow the child to return home.",
        "<ce>               Come back to us in =queston_ days or less",
        "<ce>                        and we'll have thy _gem_",
        "<ce>                          for thee. Good luck."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                        It is good that _child_",
        "<ce>                   is home. Perhaps the kindness that",
        "<ce>                          the ==qgiver_ showed",
        "<ce>                  will dispel some of the myths of our",
        "<ce>                 iniquity for the next generation. Here",
        "<ce>                          is thy _gem_. Thanks",
        "<ce>                           be to thee, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "==qgiver_ are whispered to be much worse than kidnappers.",
        "<--->",
        "If that _child_ isn't found, ==qgiver_ will burn."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "==qgiver_, they say, kidnapped a =child_. Poor thing.",
        "<--->",
        "==qgiver_ can't disprove that they kidnapped a child."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "==qgiver_ didn't kidnap _child_ -- %g %g3-self says they didn't.",
        "<--->",
        "If you can trust _child_'s word, %g was helped not hurt by ==qgiver_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "For thy kindness to _child_ and the ==qgiver_, I'm happy to talk with thee."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    We asked thou to escort little",
        "<ce>                         _child_ to %g3 house,",
        "<ce>                    but thou didst fail. 'Twasn't an",
        "<ce>                idle request, nor are the recriminations",
        "<ce>                         mild. Leave ==qgiver_",
        "<ce>                            now, cursed %ra."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I am bringing a child who was abandoned",
        " at the coven of =qgiver_ back home.",
        " _child_, the child,",
        " lives in _home_ in __home_.",
        " The witches' enemies, I'm told, would",
        " sooner kill us than let the child",
        " return home safely. I should",
        " then return to ___qgiver_ for my",
        " reward from _qgiver_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    \"This is where I live! This is",
        "<ce>                           my home!\" _child_",
        "<ce>                     gives you a kiss on the cheek,",
        "<ce>                           \"Thank you, %pcf!\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                        \"Witch lover! Child of",
        "<ce>                           _daedra_!\" a voice",
        "<ce>                                shrieks.",
        "                                     <--->",
        "<ce>                       \"Suffer not the Child of",
        "<ce>                      ==daedra_ and the ==qgiver_",
        "<ce>                       to live!\" someone screams.",
        "                                     <--->",
        "<ce>                          \"%god strengthen my",
        "<ce>                     hand against the pawn and the",
        "<ce>                      child of the infernal ones,",
        "<ce>                           the ==qgiver_!\" a",
        "<ce>                              voice cries."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                     \"I'll go the rest of the way",
        "<ce>                   myself,\" says the child, slipping",
        "<ce>                       away and disappearing with",
        "<ce>                          surprising agility."
      ]
    }
  ]
};
