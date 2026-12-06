// Translated from vendor/dfu-quests/Quests/C0C00Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0C00Y10",
  "title": "The Healing",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0C00Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "cure",
        "text": "Find a cure for _cousin_'s sickness. Ask around ___cousin_.",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_S.11_"
        }
      },
      {
        "id": "heal",
        "text": "Give the Hoar Frost Root to _cousin_ in ___cousin_",
        "open": {
          "task": "_S.11_"
        },
        "done": {
          "task": "_S.09_"
        }
      }
    ],
    "branches": [
      {
        "id": "root",
        "text": "There is one Hoar Frost Root, and it cures only once.",
        "choices": [
          {
            "id": "give",
            "text": "Give it to _cousin_",
            "sets": "_S.09_"
          },
          {
            "id": "self",
            "text": "Use it on yourself",
            "sets": "_S.08_"
          }
        ]
      }
    ],
    "success": "cured",
    "outcomes": [
      {
        "id": "sick",
        "text": "_cousin_ is cured. You caught the sickness at the bedside, and the one root went to _cousin_ all the same.",
        "on": {
          "all": [
            {
              "task": "_S.09_"
            },
            {
              "task": "_S.04_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "Generic_Temple": 2
        }
      },
      {
        "id": "cured",
        "text": "_cousin_ is cured, and __giver_ will think the better of you for it.",
        "on": {
          "task": "_S.09_"
        },
        "pay": "standard"
      },
      {
        "id": "selfish",
        "text": "You used the only root on yourself, and _cousin_ was left to the sickness.",
        "on": {
          "task": "_S.08_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "refused",
        "text": "You would not take on the healing.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The days ran out before _cousin_ was healed.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_talisman_": {
      "item": "root_tendrils"
    },
    "_giver_": {
      "person": "group Questor"
    },
    "_cousin_": {
      "person": "group Local_3.0 remote anyInfo 1012 rumors 1012"
    },
    "_healer_": {
      "person": "face 64 group Chemist remote"
    },
    "_questtime_": {
      "clock": "00:00 0 flag 1 range 3 5"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _questtime_ ",
        "prompt 1011 yes _S.01_ no _S.02_ ",
        "pick one of _S.06_ _S.07_ ",
        "_talisman_ used do _S.08_ "
      ]
    },
    {
      "head": "_questtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "log 1003 step 0 ",
        "say 1025 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "say 1005",
        "end quest"
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _cousin_ ",
        "say 1010 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "when _S.03_ and _S.06_ ",
        "make pc ill with Swamp_Rot "
      ]
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "take _talisman_ from pc saying 1019 ",
        "cure Swamp_Rot "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "toting _talisman_ and _cousin_ clicked ",
        "log 1018 step 2 ",
        "say 1016 ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "clicked npc _healer_ say 1013 ",
        "prompt 1014 yes _S.11_ no _no_ "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "clear _S.10_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "clicked _healer_ and at least 20 gold otherwise do _S.12_ ",
        "log 1017 step 1 ",
        "get item _talisman_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "say 1015 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   The best way to get in good with",
        "<ce>                   the temple is to heal someone. I",
        "<ce>                   know of a case that might do the",
        "<ce>                         trick for you, %pcn.",
        "<ce>                           Are you willing?",
        "                                     <--->",
        "<ce>                           I am _giver_. You",
        "<ce>                     aren't high in the hierarchy",
        "<ce>                             of __giver_.",
        "<ce>                       I might be able to speak",
        "<ce>                    favorably of you if you were to",
        "<ce>                  find a way to cure someone I know."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     If you aren't even willing or",
        "<ce>                    able to do a simple healing, I",
        "<ce>                     surely can't recommend you to",
        "<ce>                            temple leaders."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       _cousin_ in ___cousin_ is",
        "<ce>                  suffering from an unusual disease.",
        "<ce>                   I was about to dispatch a cleric",
        "<ce>                   to treat %g2. I will delay them a",
        "<ce>                   day or so. If you can find a cure",
        "<ce>                   it would increase your favor with",
        "<ce>                         __giver_. I can only",
        "<ce>                      give you =questtime_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "%qdt:",
        " I have been given the chance by",
        " _giver_ of __giver_",
        " in ___giver_ to heal",
        " _cousin_ of ___cousin_.",
        " If I do not have %g2 healed in =questtime_ days",
        " someone else will be sent to do the",
        " job instead."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                            _cousin_ looks",
        "<ce>                        much healthier to you.",
        "<ce>                        Obviously, %g is cured."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Poor _cousin_. How that =cousin_ suffers!"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_giver_ of __giver_ is plenty furious with that %ra."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That _cousin_ who was cured was _giver_ of __giver_'s cousin."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I have heard that _cousin_ was cured. %god bless thee, %pcf. What do you need?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "_cousin_ has died, and I blame thee, %pcf."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                  I'll be watching you. Remember, the",
        "<ce>                    patient's name is _cousin_ and",
        "<ce>                     %g is in ___cousin_. You have",
        "<ce>                  =questtime_ days to prove yourself."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                     I feel so weak. I don't know",
        "<ce>                 what is wrong with me. Have you come",
        "<ce>             to help me? Yes? Do you have the cure? If so,",
        "<ce>               please use it on me, so that I may heal."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                          Wilt thou do this?"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "I heard about %g3 disease. Some say that _healer_ of ___healer_ has a cure.",
        "<--->",
        "I did hear something of %g2. Something about a disease and someone named _healer_ in ___healer_ who had a cure."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                   Hello there. Yes, I have heard of",
        "<ce>                    _cousin_ of ___cousin_ and %g3",
        "<ce>                    problem. Caliron's Curse it is.",
        "<ce>                    Often mistaken for Gray Fever.",
        "<ce>                     Anyway, I do have a some Hoar",
        "<ce>                     Frost Root that will cure it.",
        "<ce>                   It can only be used once though.",
        "<ce>                   I'll sell it to you for 20 gold."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                Do you wish to buy the Hoar Frost Root?"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                   I'm sorry, you don't seem to have",
        "<ce>                  enough gold for the Hoar Frost Root."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>           Thank you, %pcn. I will use the Hoar Frost Root.",
        "<ce>                I really can't thank you enough. I hope",
        "<ce>              the rest of your travels are safe for you."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " I have bought some Hoar Frost Root",
        " from _healer_ of ___healer_",
        " that cures Caliron's Curse, the",
        " disease that is inflicting _cousin_."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "%qdt:",
        " I have given Hoar Frost Root to _cousin_",
        " and cured %g2 of the Caliron's Curse.",
        " Maybe now __giver_ will think",
        " more highly of me."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                 The Hoar Frost Root dissolves quickly",
        "<ce>                            as you use it."
      ]
    }
  ]
};
