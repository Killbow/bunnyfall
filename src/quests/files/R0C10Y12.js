// Translated from vendor/dfu-quests/Quests/R0C10Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y12",
  "title": "Smuggled Goods",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Carry the stolen _item_ to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The stolen _item_ is in _contact_'s hands, and your discretion has been noted.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item_ never reached ___contact_, and _contact_ will come looking for you.",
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
      "item": "drug"
    },
    "_questgiver_": {
      "person": "group Questor anyInfo 1011"
    },
    "_contact_": {
      "person": "group Local_3.0 remote anyInfo 1012"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1015 step 0 ",
        "get item _item_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _contact_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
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
      "head": "variable _npcclicked_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  Yes, this is a potentially awkward",
        "<ce>                  situation I'm in. Not the worst, but",
        "<ce>                  awkward indeed. I'm in possession of",
        "<ce>                   a certain ... item that is not, to",
        "<ce>                  be blunt, legally mine. If you would",
        "<ce>                     carry it to a contact of mine in",
        "<ce>                        ___contact_, you will be",
        "<ce>                handsomely rewarded. Does _reward_ gold",
        "<ce>                       pieces sound fair to you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     You abandon me in my hour of",
        "<ce>                           need, young %ra. I",
        "<ce>                         am sorely displeased."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  You will help me? %god be praised.",
        "<ce>                      Now, hurry, take this _item_",
        "<ce>                          and go to __contact_",
        "<ce>                          in ___contact_. Look",
        "<ce>                            for a =contact_",
        "<ce>                            named _contact_.",
        "<ce>                  Don't think about taking the _item_",
        "<ce>                      elsewhere. If you're not in",
        "<ce>                        __contact_ in =queston_",
        "<ce>                       days, _contact_ will come",
        "<ce>                      looking for you. Now, hurry,",
        "<ce>                        time is of the essence."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                        Why are you still here?",
        "<ce>                       My instructions were quite",
        "<ce>                       clear, now carry them out."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                          Good day, %pcf. I'm",
        "<ce>                          _contact_. Thank you",
        "<ce>                  for your discretion in this matter.",
        "<ce>                    You will find that discretion is",
        "<ce>                    a valuable quality. Here is your",
        "<ce>                           payment. Good day."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Those guards are even searching _questgiver_'s house for that _item_ shipment.",
        "<--->",
        "It's a complete mystery where that _item_ disappeared to. Everyone's curious."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "What an embarrassment for _questgiver_. The stolen _item_ was traced to %g2.",
        "<--->",
        "I hear _questgiver_ tried to smuggle the _item_ to ___contact_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The guards have given up their search for that stolen _item_.",
        "<--->",
        "Imagine them suspecting that _questgiver_ had something to do with that _item_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Lovely to see you again, %pcf. I understand that your mission was accomplished.",
        "<--->",
        "I'm glad you returned, %pcf. You helped me out of a potential embarrassment."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  My contact says you never arrived.",
        "<ce>                  That was very unprofessional, %pcf.",
        "<ce>                    Now leave me. I have work to do."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_questgiver_ is a rather small-time ruler, but a big-time _item_ smuggler.",
        "<--->",
        "_questgiver_'s in over %g3 head in this _item_-smuggling business."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Supposedly _contact_ is a fence for stolen merchandise.",
        "<--->",
        "_contact_, eh? A mysterious =contact_ who operates out of __contact_, %di of here."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "I have accepted a",
        " mission from _questgiver_ of",
        " ___questgiver_ to bring a stolen",
        " _item_ to _contact_,",
        " at __contact_ in ___contact_.",
        " I have =queston_ days to get",
        " the _item_ to ___contact_."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "Who is calling 1023?"
      ]
    }
  ]
};
