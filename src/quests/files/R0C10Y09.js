// Translated from vendor/dfu-quests/Quests/R0C10Y09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y09",
  "title": "The Procurer",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find _spy_, hiding somewhere in __hidingplace_",
        "done": {
          "task": "_pchasitem_"
        }
      },
      {
        "id": "return",
        "text": "Bring the _item_ to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_pchasitem_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _item_ came back to _questgiver_ promptly, with a minimum of incident.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item_ never reached _questgiver_, and the reward was forfeit.",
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
      "item": "trinket"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_spy_": {
      "person": "face 1 group Local_3.0 remote anyInfo 1011"
    },
    "_hidingplace_": {
      "place": "remote random"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_F.00_": {
      "foe": "is Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1015 step 0 ",
        "pc at _hidingplace_ set _S.06_ ",
        "create npc at _hidingplace_ ",
        "place npc _spy_ at _hidingplace_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_pchasitem_ task:",
      "do": [
        "clicked npc _spy_ ",
        "get item _item_ ",
        "say 1010 "
      ]
    },
    {
      "head": "variable _npcclicked_",
      "do": []
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _item_ permanent ",
        "change repute with _questgiver_ by -10 ",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "create foe _F.00_ every 2 minutes 4 times with 30% success "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _F.00_ saying 1020 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              Yes, I do have something for an able-bodied",
        "<ce>               young %ra. It's nothing special -- just a",
        "<ce>            simple errand, but it'll mean an extra _reward_",
        "<ce>                        gold to you. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   %oth, I suppose you wanted me to",
        "<ce>             give you _reward_ gold for nothing. Or perhaps",
        "<ce>                  you were hoping for something really",
        "<ce>                   interesting? Well, you'll have to",
        "<ce>                          wait for that, %pcf."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               Good. I have a ... procurer in my employ.",
        "<ce>                      A distinctive-looking =spy_",
        "<ce>                      going by the name of _spy_.",
        "<ce>                     Well, _spy_'s found a special",
        "<ce>                       _item_ of interest to me,",
        "<ce>                 but the former owners have %g2 trapped",
        "<ce>               somewhere in __hidingplace_. My hands are",
        "<ce>                 tied officially, but you could kindly",
        "<ce>                   go to __hidingplace_, find _spy_,",
        "<ce>                       and bring me my _item_. Of",
        "<ce>               course, if you're not back in =1stparton_",
        "<ce>            days, your _reward_ gold reward will have to be",
        "<ce>                forfeit. I'm sure you understand. Well,",
        "<ce>                 you ought to be on your way. Goodbye."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                      %pcf, you're back, which is",
        "<ce>                    pleasant, but without my _item_,",
        "<ce>                    which is not so pleasant. Is the",
        "<ce>                    assignment too difficult for you",
        "<ce>                        to understand? Go get my",
        "<ce>                               _item_ and",
        "<ce>                             bring it here."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       Ah, marvelous. My _item_",
        "<ce>                   returned promptly with minimum of",
        "<ce>                   incident. Very good. Here is your",
        "<ce>                         _reward_ gold reward."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "They're scouring __hidingplace_, looking for a rare stolen _item_.",
        "<--->",
        "There was a rare _item_ stolen from a private collection recently."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "They recovered that jewelry, and the guilty party was summarily executed.",
        "<--->",
        "The jewelry that they were looking for turned up eventually."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They never did find that jewelry. The guards have given up.",
        "<--->",
        "<ce>            There was supposed to be some kind of rare gem",
        " hidden in that stolen jewelry."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, my young champion. Still in the mercenary business, I see. That's good.",
        "<--->",
        "What may I do for you, %pcf? I haven't forgotten what you did for me."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I don't see why I should do anything for someone who failed me, but go on.",
        "<--->",
        "<ce>                    Rather plucky of you to return",
        "<ce>                   after failing to get my property.",
        "<ce>                             I hate pluck."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>            _questgiver_ sent you?  %oth, when I heard you",
        "<ce>             coming, I was afraid they had finally tracked",
        "<ce>              me down.  I'm glad you found me first, %pcf!",
        "<ce>                       Here's the _item_. Take it",
        "<ce>                          back to _questgiver_",
        "<ce>                  right away -- %g needs it in just a",
        "<ce>                few days.  And be careful -- the former",
        "<ce>               owner's agents are turning __hidingplace_",
        "<ce>              upside down looking for this little beauty."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "I hear that =spy_ is over %di of here -- around _hidingplace_.",
        "<--->",
        "A nervous =spy_? I've seen %g2 near _hidingplace_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "_questgiver_ of",
        " __questgiver_, ___questgiver_,",
        " has sent me to get a special",
        " _item_ from someone by the name",
        " of _spy_, who's hiding out somewhere in",
        " __hidingplace_.  The real owners of the _item_",
        " may try to stop me, but I must have",
        " the _item_ in _questgiver_'s",
        " hands in =1stparton_ days, or I won't get my",
        " _reward_ gold piece reward."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>               Thanks for your help, %ra.  We knew you'd",
        "<ce>                lead us right to the _item_.  Now here's",
        "<ce>                         your payment -- death!"
      ]
    }
  ]
};
