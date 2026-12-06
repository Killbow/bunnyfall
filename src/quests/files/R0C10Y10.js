// Translated from vendor/dfu-quests/Quests/R0C10Y10.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y10",
  "title": "Weapon Supply",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y10.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _weapon_ to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_contact_ has the _weapon_, and _questgiver_'s agent is armed.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _weapon_ never reached _contact_ in time.",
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
    "_weapon_": {
      "item": "weapon"
    },
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_contact_": {
      "person": "group Local_3.0 remote"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _weapon_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _weapon_ and _contact_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _pchasitem_",
      "do": []
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    },
    {
      "head": "_queston_ task:",
      "do": [
        "make _weapon_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               If you are interested in earning _reward_",
        "<ce>                    gold for doing nothing more than",
        "<ce>                    delivering a little parcel to an",
        "<ce>                      agent of mine, speak up now.",
        "                                     <--->",
        "<ce>                I could use the services of someone of",
        "<ce>               moderate talent, above-average discretion,",
        "<ce>                 and willingness to assume the position",
        "<ce>                  of a lowly courier for _reward_ gold",
        "<ce>                      pieces. Are you that person?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 Really? Too busy, perhaps? Your loss."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    Excellent. Here's the _weapon_.",
        "<ce>                    Now, _contact_ needs to have it",
        "<ce>                      in ___contact_ in =queston_",
        "<ce>            days. That ought to be just enough time, I hope.",
        "<ce>                    You will recognize _contact_ --",
        "<ce>                       just look for a =contact_.",
        "<ce>                        Good luck and thank you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>             Couldn't accomplish a simple little delivery,",
        "<ce>                %pcf? I certainly hope you weren't still",
        "<ce>                          expecting a reward."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Ah, good to see you %pcf. And the",
        "<ce>                  _weapon_, too. Excellent. Here's the",
        "<ce>                _reward_ gold pieces I believe you were",
        "<ce>                       promised by _questgiver_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_questgiver_ is still in the smuggling business, I hear.",
        "<--->",
        "There's been an extraordinary increase in smuggling lately."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Someone found a very lovely _weapon_ around here recently.",
        "<--->",
        "I hear _questgiver_ is mad as hell at some %ra adventurer."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Someone named _contact_ has been waving around some _weapon_.",
        "<--->",
        "The smuggling of religious artifacts is apparently the big new crime."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Oh, it's my old courier. How charming. How may I help you?",
        "<--->",
        "You look familiar. You made a little delivery for me recently, didn't you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     You look almost exactly like",
        "<ce>                      a %ra who failed a delivery",
        "<ce>                     for me. Curious. Go away now."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " __questgiver_, ___questgiver_",
        " has sent me to deliver a _weapon_",
        " to an ally named _contact_.",
        " I need to have the _weapon_ in",
        " _contact_'s hands in =queston_",
        " days. The =contact_",
        " can apparently be found in a place called",
        " __contact_ in ___contact_."
      ]
    }
  ]
};
