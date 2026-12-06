// Translated from vendor/dfu-quests/Quests/R0C11Y03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C11Y03",
  "title": "The Heartless Daedra",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C11Y03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Bring the daedra's heart to _chemist_ at __chemist_ in ___chemist_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your reward",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "any": [
            {
              "task": "_pcgetsgold_"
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
        "id": "payment",
        "text": "_questgiver_ offers the gold you agreed, or the favor of the house at court.",
        "choices": [
          {
            "id": "keep",
            "text": "The gold, as agreed",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "The house's favor instead",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "gold",
        "text": "The heart reached _chemist_ fresh, and _questgiver_ paid the gold you agreed.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "favour",
        "text": "The heart reached _chemist_ fresh, and _questgiver_'s house owes you its favor.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "failed",
        "text": "The heart never reached _chemist_ in time, and _questgiver_ has forgotten you.",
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
      "item": "daedra_heart anyInfo 1013"
    },
    "_questgiver_": {
      "person": "face 112 group Questor anyInfo 1012"
    },
    "_chemist_": {
      "person": "group Chemist remote anyInfo 1011"
    },
    "_dummydaedra_": {
      "person": "face 102 factiontype Daedra female remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_daedra_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1015 step 0 ",
        "get item _item_"
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "change repute with _questgiver_ by -30 ",
        "end quest "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _S.06_ and _npcclicked_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _item_ and _chemist_ clicked ",
        "start timer _2ndparton_ ",
        "say 1010 ",
        "change repute with _dummydaedra_ by -20 "
      ]
    },
    {
      "head": "until _npcclicked_ performed:",
      "do": [
        "create foe _daedra_ every 5 minutes 10 times with 33% success "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _1stparton_ and not _npcclicked_ ",
        "make _item_ permanent ",
        "change repute with _questgiver_ by -30 ",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _daedra_ saying 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>             I have an acquaintance, an alchemist of some",
        "<ce>                    skill by the name of _chemist_.",
        "<ce>               In order to complete a project of mine, %g",
        "<ce>               needs a rather rare item -- the heart of a",
        "<ce>              daedra. I won't lie to you; the daedra want",
        "<ce>              this heart back, and you may encounter some",
        "<ce>               of them along the way. Are you willing to",
        "<ce>                risk this, in reward for a generous fee?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               I'm disappointed, but I can't say I don't",
        "<ce>               understand. Volunteering for an assignment",
        "<ce>              involving the daedra certainly requires more",
        "<ce>               bravery and valor than is commonly seen in",
        "<ce>                            %ra adventurers."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             You will? Then good luck to you. Here is the",
        "<ce>               daedra's heart. If it is not in my friend",
        "<ce>                 _chemist_'s hands in =1stparton_ days,",
        "<ce>                it will be too old to be used. After you",
        "<ce>               have delivered it, return for your reward.",
        "<ce>                 Good luck and godspeed to ___chemist_."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>             You don't think I know you haven't delivered",
        "<ce>                  the daedra's heart to my alchemist?",
        "<ce>               I hope you don't expect a reward for your",
        "<ce>            obvious failure. Without a fresh daedra's heart,",
        "<ce>            the project will be delayed once again. Blast it",
        "<ce>                           back to Oblivion!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Outstanding job, %pcf. I knew those",
        "<ce>           daedralings wouldn't slow you down. Your superior",
        "<ce>            skill has been duly noted. Thank you and here is",
        "<ce>                    the =reward_ gold we agreed on."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Dire portents have been read in the sky. The daedric stars glow bright.",
        "<--->",
        "The Cabal at the Mages Guild say the daedra are active tonight."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The daedra appear to be sated, from all astrological signs.",
        "<--->",
        "I could almost smell sulphur in the air, but it seems to be gone now."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Lot of activity at _chemist_'s shop. A big experiment in progress, they say.",
        "<--->",
        "_questgiver_ is very happy with a surprisingly reliable %ra mercenary."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "And what can I do for my brave young %ra?",
        "<--->",
        "Hail, hero. I hope you're not worried about those daedra holding a grudge."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  I was disappointed by your failure",
        "<ce>                 to deliver that daedra heart. I expect",
        "<ce>                 you thought I had forgotten about it.",
        "<ce>                  That's the only explanation for your",
        "<ce>                      decision to return to court."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>             Oh, marvelous. An outstanding aortas daedrae,",
        "<ce>               with minimal decomposition. Hurry back to",
        "<ce>                        _questgiver_ now, %pcf.",
        "<ce>                There's a lot on %g3 mind, and if you're",
        "<ce>                  not back in =2ndparton_ days, %g may",
        "<ce>                         forget you even left."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_chemist_? Resembles a sort of =chemist_? I think %g's %di of here.",
        "<--->",
        "There's an alchemist named _chemist_ who works for _questgiver_ %di of here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_questgiver_? Why, %g's a noble. Involved in some daedric activity lately.",
        "<--->",
        "_questgiver_'s a noble, %di of here.",
        "<--->",
        "Like so many other nobles, _questgiver_ has about a dozen projects brewing.",
        "<--->",
        "_questgiver_ has a lot of faith in alchemistry, like a lot of nobles do."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "A daedra's heart. It never spoils, but some recipes call for it to be fresh.",
        "<--->",
        "The heart of a daedra. Not the sort of thing daedra like in mortals' hands."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ___questgiver_ asked me",
        " to bring the heart of a daedra to",
        " %g3 alchemist in __chemist_ of",
        " ___chemist_. This alchemist",
        " is a =chemist_ named",
        " _chemist_, and if I can get",
        " to %g2 with all the daedra trying",
        " to stop me, and get there within",
        " =1stparton_ days, _questgiver_",
        " will give me my reward upon my",
        " return to __questgiver_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                       The daedra hisses, \"%pcn,",
        "<ce>                      you meddle in affairs beyond",
        "<ce>                      your ken.  Yes, your name is",
        "<ce>                   now known to us.  And we will not",
        "<ce>                      rest until the heart of our",
        "<ce>                     brother is back in our hands.",
        "<ce>                    Prepare to fulfill your destiny,",
        "<ce>                               mortal...\""
      ]
    }
  ]
};
