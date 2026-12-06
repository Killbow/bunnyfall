// Translated from vendor/dfu-quests/Quests/P0B10L08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B10L08",
  "title": "A Test of Determination",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B10L08.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _vamp_'s summons at __vamp_ in ___vamp_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        }
      },
      {
        "id": "answer",
        "text": "Answer the insult of _daedra_ in ___mondung_",
        "open": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_success_"
        },
        "fail": {
          "task": "_failure_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _vamp_ at __vamp_",
        "open": {
          "any": [
            {
              "task": "_success_"
            },
            {
              "task": "_failure_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_reward_"
            },
            {
              "task": "_qlaltpath_"
            },
            {
              "task": "_badpcn_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "challenge",
        "text": "_daedra_ bids you acknowledge the Coven of ==daedra_ as supreme in %reg.",
        "choices": [
          {
            "id": "yield",
            "text": "Acknowledge it",
            "sets": "_failure_"
          },
          {
            "id": "defy",
            "text": "Refuse, and fight",
            "sets": "_challenge_"
          }
        ]
      },
      {
        "id": "peace",
        "text": "_vamp_ asks whether the Coven of ==daedra_ is broken, or only bowed.",
        "choices": [
          {
            "id": "broken",
            "text": "Broken, and %reg belongs to %vam",
            "sets": "_qlkeep_"
          },
          {
            "id": "bowed",
            "text": "Only bowed, and give your reward to the Prince's coven for a lasting peace",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "triumph",
        "text": "The Coven of ==daedra_ is beaten, and your bloodfather's _gem_ marks your place in %vam.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "truce",
        "text": "The Coven of ==daedra_ was beaten, and your reward went to it as the price of a lasting peace.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser"
      },
      {
        "id": "yielded",
        "text": "You bowed to the Coven of ==daedra_, and %vam will remember the shame.",
        "on": {
          "task": "_failure_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The challenge of the Coven of ==daedra_ went unanswered.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1010"
    },
    "_letter2_": {
      "item": "letter used 1013"
    },
    "_gem_": {
      "item": "gem"
    },
    "_vamp_": {
      "person": "factiontype Vampire_Clan local"
    },
    "_daedra_": {
      "person": "face 1 factiontype Daedra remote"
    },
    "_mondung_": {
      "place": "remote dungeon7"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_daedroth_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _vamp_ ",
        "start timer _queston_ ",
        "_letter_ used do _readletter_ ",
        "give pc _letter_ notify 1021 "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vamp_ ",
        "reveal _mondung_ ",
        "log 1012 step 1 ",
        "get item _letter2_ ",
        "say 1011 ",
        "place npc _daedra_ at _mondung_ "
      ]
    },
    {
      "head": "_failure_ task:",
      "do": [
        "say 1016 ",
        "change repute with _vamp_ by -5 ",
        "change repute with _daedra_ by -10 ",
        "destroy _daedra_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "killed 1 _daedroth_ ",
        "say 1018 ",
        "change repute with _daedra_ by +10 "
      ]
    },
    {
      "head": "_nononono_ task:",
      "do": [
        "when _vampclicked_ and not _failure_ and not _success_ ",
        "clear _vampclicked_ "
      ]
    },
    {
      "head": "_daedclicked_ task:",
      "do": [
        "clicked npc _daedra_ ",
        "prompt 1015 yes _failure_ no _challenge_ "
      ]
    },
    {
      "head": "_challenge_ task:",
      "do": [
        "create foe _daedroth_ every 1 minutes 1 times with 100% success ",
        "hide npc _daedra_ ",
        "say 1017 "
      ]
    },
    {
      "head": "_badpcn_ task:",
      "do": [
        "when _vampclicked_ and _failure_ ",
        "say 1019 ",
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _vampclicked_ and _success_ ",
        "give pc _gem_ ",
        "make _gem_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _vamp_ ",
        "log 1014 step 0 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error: Questtext 1000 Called."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 Called."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 Called."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "Error: Questtext 1003 Called."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         You have honored %vam",
        "<ce>                      this night, %pcf. ==daedra_",
        "<ce>                  has respect for us and for you that",
        "<ce>                no other vampire tribe has ever earned.",
        "<ce>                  Your bloodfather told me to give you",
        "<ce>                this _gem_ as a symbol of the permanence",
        "<ce>                         of your place in %vam."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Strange things are afoot in ___mondung_. Even stranger than usual, I should say."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Things have quieted down around ___mondung_. But the daedra stars burn at night."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "___mondung_ has quieted. Even the daedra stars glowed softer last night."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "                    __vamp_",
        "                     ___vamp_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "      %vam have need",
        " of you. Come immediately.",
        " ",
        " ",
        " ",
        "                    Yours in Death,",
        " ",
        "                    _vamp_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                   Ah, %pcf, you received my letter.",
        "<ce>              The ancient of our tribe, your bloodfather,",
        "<ce>              has asked that you investigate a matter that",
        "<ce>               disturbs him greatly. Here is a copy of a",
        "<ce>               letter he found wrapped around a knife in",
        "<ce>                his sanctuary. Obviously whoever sent it",
        "<ce>                 is of no mean power and wants to test",
        "<ce>                      the strength of %vam. Go to",
        "<ce>               the dungeon mentioned in the letter, this",
        "<ce>                    ___mondung_, find this _daedra_",
        "<ce>                 who wrote the letter and show %g2 that",
        "<ce>                  %vam are no cluster of mollycoddles",
        "<ce>                to be idly threatened or ridiculed. The",
        "<ce>                      pride of %vam goes with you,",
        "<ce>                    %pcf. I will expect you back in",
        "<ce>                    =queston_ days with this matter",
        "<ce>                     settled. Do not fail us, %pcf."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _vamp_ of ___vamp_",
        " has given me a letter, written",
        " by a _daedra_ of",
        " ___mondung_, insulting",
        " our tribe, %vam. I am",
        " to go to ___mondung_ and",
        " make this _daedra_ eat",
        " %g3 words. I have =queston_ days to",
        " do this and return to",
        " __vamp_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Blood Sponge,",
        " ",
        "      My coven tells me that your monsters,",
        " your weird little pack of blood-snorting",
        " bugaboos, have a monopoly on the terror",
        " business in %reg, and that my",
        " own children are afraid to expand their",
        " dominion because of the raw power of %vam.",
        " The cowards have been appropriately punished",
        " and now my coven moves forward.",
        "       If the complacent vultures who call",
        " themselves %vam truly have an ounce",
        " of the potency my coven once believed, answer",
        " my challenge. Otherwise, be prepared for there",
        " to be a little less room in %reg for %vam",
        " and your petty criminalities.",
        "       I am _daedra_ of The Coven of",
        " ==daedra_. Consider the gauntlet dropped.",
        " I await your response in ___mondung_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " I have received a letter from",
        " _vamp_ of %vam, asking for my",
        " immediate presence in a place",
        " called __vamp_ in ___vamp_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                        Welcome to ___mondung_,",
        "<ce>                      %pcn. I take it you are here",
        "<ce>                           on behalf of %vam",
        "<ce>                    to acknowledge that The Coven of",
        "<ce>                     ==daedra_, Prince of Oblivion",
        "<ce>                     is henceforth supreme in %reg?"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                        Cowardly bloodsucker. I",
        "<ce>                      expected no more, yet I had",
        "<ce>                       hoped. Go back to _vamp_,",
        "<ce>                                 child."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                       You dare to challenge the",
        "<ce>                        supremacy of ==daedra_,",
        "<ce>                     to my very face, undead worm?",
        "<ce>                     =daedroth_ will enjoy crushing",
        "<ce>                    your impudent bones!  Show me a",
        "<ce>                      member of %vam who can fight",
        "<ce>                            as well as brag!"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                          You hear ==daedra_",
        "<ce>                     speaking to you in your head:",
        "<ce>                      \"You have proven to me that",
        "<ce>                           %vam are worthy of",
        "<ce>                         respect. You may tell",
        "<ce>                            _vamp_ that %reg",
        "<ce>                    is yours. You are an interesting",
        "<ce>                            specimen, %pcn.",
        "<ce>                   I am certain we will meet again.\""
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                         You have failed %vam,",
        "<ce>                      %pcf. The Coven of ==daedra_",
        "<ce>                     challenged us, and you were an",
        "<ce>                 embarrassment. It is a night of shame."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                    A terribly pale, wild-eyed boy",
        "<ce>                   hands you a letter and disappears",
        "<ce>                           into the darkness."
      ]
    }
  ]
};
