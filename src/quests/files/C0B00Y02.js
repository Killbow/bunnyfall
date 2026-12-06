// Translated from vendor/dfu-quests/Quests/C0B00Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B00Y02",
  "title": "The Possessed Child",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B00Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "guardian",
        "text": "Talk to _child_'s guardian, _guardian_, at _tavern_",
        "done": {
          "any": [
            {
              "task": "_realtalk_"
            },
            {
              "task": "_shamtalk_"
            }
          ]
        },
        "mark": "_tavern_"
      },
      {
        "id": "relic",
        "text": "See _child_ at _house_, and get the _item_ from the exorcist _priest_ in _house3_ of __house3_",
        "open": {
          "any": [
            {
              "task": "_realtalk_"
            },
            {
              "task": "_shamtalk_"
            }
          ]
        },
        "done": {
          "task": "_givenitem_"
        },
        "mark": "_house3_"
      },
      {
        "id": "exorcise",
        "text": "Bring the _item_ to _child_ at _house_",
        "open": {
          "task": "_givenitem_"
        },
        "done": {
          "any": [
            {
              "task": "_exorcise_"
            },
            {
              "task": "_revealsham_"
            }
          ]
        },
        "mark": "_house_"
      },
      {
        "id": "daedroth",
        "text": "Slay the Daedroth the exorcism drove out into _house_",
        "optional": true,
        "open": {
          "task": "_exorcise_"
        },
        "done": {
          "foeDead": "_daedra_"
        },
        "mark": "_house_"
      },
      {
        "id": "trail",
        "text": "Find _guardian_ and take back the _item_. Someone at _tavern_ may know where to look.",
        "open": {
          "task": "_revealsham_"
        },
        "done": {
          "task": "_rescueitem_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_, or to _priest_ in __house3_",
        "open": {
          "any": [
            {
              "task": "_exorcise_"
            },
            {
              "task": "_rescueitem_"
            }
          ]
        },
        "done": {
          "task": "_victory_"
        }
      }
    ],
    "branches": [
      {
        "id": "knight",
        "text": "Cornered at _house2_, _guardian_ hands back the _item_ and begs you to keep the scam quiet.",
        "choices": [
          {
            "id": "spare",
            "text": "Let _guardian_ go",
            "sets": "_qlspare_"
          },
          {
            "id": "expose",
            "text": "See that __qgiver_ learns _guardian_'s name",
            "sets": "_qlexpose_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "slain",
        "text": "_child_ is free, and the Daedroth driven out of the child lies dead in _house_.",
        "on": {
          "all": [
            {
              "task": "_victory_"
            },
            {
              "task": "_exorcise_"
            },
            {
              "foeDead": "_daedra_"
            }
          ]
        },
        "pay": "greater"
      },
      {
        "id": "exorcised",
        "text": "_child_ is free, though the Daedroth driven out was left loose in _house_.",
        "on": {
          "all": [
            {
              "task": "_victory_"
            },
            {
              "task": "_exorcise_"
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "exposed",
        "text": "The _item_ is back, and __qgiver_ knows the name of the knight who stole it.",
        "on": {
          "all": [
            {
              "task": "_victory_"
            },
            {
              "task": "_qlexpose_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "Generic_Temple": 3
        }
      },
      {
        "id": "spared",
        "text": "The _item_ is back. _guardian_ got away with the scam, and with your silence.",
        "on": {
          "all": [
            {
              "task": "_victory_"
            },
            {
              "task": "_qlspare_"
            }
          ]
        },
        "pay": "standard"
      },
      {
        "id": "done",
        "text": "The affair of the possessed child is settled.",
        "on": {
          "task": "_victory_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The days ran out, and no one will ever know if _child_ was truly possessed.",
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
    "_item_": {
      "item": "religious"
    },
    "_reward_": {
      "item": "religious"
    },
    "_gold_": {
      "item": "gold range 50 to 50"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_child_": {
      "person": "face 1 faction Children local"
    },
    "_guardian_": {
      "person": "face 1 factiontype Knightly_Guard local"
    },
    "_priest_": {
      "person": "face 104 factiontype Temple remote"
    },
    "_hooker_": {
      "person": "face 1 faction The_Prostitutes local"
    },
    "_house_": {
      "place": "local house2"
    },
    "_house2_": {
      "place": "local house2"
    },
    "_house3_": {
      "place": "remote random"
    },
    "_tavern_": {
      "place": "local tavern"
    },
    "_queston_": {
      "clock": "5.00:00 10.00:00 flag 17 range 1 4"
    },
    "_daedra_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _house2_ person _hooker_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "pick one of _sham_ _real_",
        "place npc _child_ at _house_ ",
        "place npc _guardian_ at _tavern_ ",
        "place npc _priest_ at _house3_",
        "have _item_ set _haverelic_  "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_talkguardian_ task:",
      "do": [
        "clicked npc _guardian_ "
      ]
    },
    {
      "head": "variable _real_",
      "do": []
    },
    {
      "head": "variable _sham_",
      "do": []
    },
    {
      "head": "_realtalk_ task:",
      "do": [
        "when _talkguardian_ and _real_ ",
        "log 1013 step 1 ",
        "say 1011 "
      ]
    },
    {
      "head": "_shamtalk_ task:",
      "do": [
        "when _talkguardian_ and _sham_ and not _revealsham_",
        "log 1014 step 2 ",
        "say 1012 "
      ]
    },
    {
      "head": "_clickchild_ task:",
      "do": [
        "clicked npc _child_ "
      ]
    },
    {
      "head": "_exorcise_ task:",
      "do": [
        "when _haverelic_ and _real_ and _clickchild_",
        "take _item_ from pc ",
        "hide npc _child_ ",
        "say 1015 ",
        "place foe _daedra_ at _house_ ",
        "clear _talkguardian_"
      ]
    },
    {
      "head": "_revealsham_ task:",
      "do": [
        "when _haverelic_ and _sham_ and _clickchild_ ",
        "take _item_ from pc",
        "hide npc _child_ ",
        "say 1016 ",
        "place npc _guardian_ at _house2_ ",
        "place npc _hooker_ at _tavern_ ",
        "clear _talkguardian_"
      ]
    },
    {
      "head": "variable _haverelic_",
      "do": []
    },
    {
      "head": "_firstclickchild_ task:",
      "do": [
        "when _clickchild_ and not _haverelic_ ",
        "log 1020 step 3 ",
        "say 1017 "
      ]
    },
    {
      "head": "_clickpriest_ task:",
      "do": [
        "clicked npc _priest_ "
      ]
    },
    {
      "head": "_rebuff_ task:",
      "do": [
        "when _clickpriest_ and not _firstclickchild_ and not _rescueitem_ and not _exorcise_ and not _givenitem_",
        "say 1018 ",
        "clear _clickpriest_"
      ]
    },
    {
      "head": "_priestgivesitem_ task:",
      "do": [
        "when _clickpriest_ and _firstclickchild_ and not _exorcise_ and not _rescueitem_",
        "say 1019 ",
        "start task _givenitem_",
        "get item _item_ ",
        "clear _clickpriest_",
        "clear _clickchild_"
      ]
    },
    {
      "head": "variable _givenitem_",
      "do": []
    },
    {
      "head": "_thanks_ task:",
      "do": [
        "when _talkguardian_ and _exorcise_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_hookerconfess_ task:",
      "do": [
        "add dialog for location _house2_ ",
        "log 1026 step 6 ",
        "say 1024 "
      ]
    },
    {
      "head": "_toopoor_ task:",
      "do": [
        "say 1022 "
      ]
    },
    {
      "head": "_bribe_ task:",
      "do": [
        "clicked _hooker_ and at least 50 gold otherwise do _toopoor_ ",
        "prompt 1023 yes _hookerconfess_ no _refuseconfess_ "
      ]
    },
    {
      "head": "_refuseconfess_ task:",
      "do": [
        "get item _gold_ ",
        "make _gold_ permanent "
      ]
    },
    {
      "head": "_rescueitem_ task:",
      "do": [
        "when _talkguardian_ and _revealsham_ ",
        "get item _item_ ",
        "hide npc _guardian_ ",
        "say 1025 "
      ]
    },
    {
      "head": "_victory_ task:",
      "do": [
        "when _qgclicked_ and _rescueitem_",
        "when _qgclicked_ and _exorcise_ ",
        "when _clickpriest_ and _rescueitem_",
        "when _clickpriest_ and _exorcise_",
        "give pc _reward_ ",
        "end quest"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _rescueitem_ and not _exorcise_",
        "clear _qgclicked_ _clearclick_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 Would you be willing to assist in an",
        "<ce>                            exorcism, %pct?",
        "                                     <--->",
        "<ce>                      _guardian_, a local knight,",
        "<ce>                          has entreated us to",
        "<ce>                  help %g3 ward, who has been showing",
        "<ce>                signs of daedric possession. Would you",
        "<ce>                be willing to assist with the exorcism,",
        "<ce>                if that's what the situation requires?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   That's unfortunate. I hope we can",
        "<ce>                        find someone else then."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Would you? %oth, you have a",
        "<ce>                      heart as big as %reg, %pct.",
        "<ce>                     The child's name is _child_,",
        "<ce>                          %g's a =child_ over",
        "<ce>                     at _house_ here in __house_,",
        "<ce>               but the person you'll want to speak with",
        "<ce>                      is %g3 guardian, _guardian_",
        "<ce>                         over in _tavern_. If",
        "<ce>                 based on what %g has to say, you feel",
        "<ce>                 that an exorcism is in order, go see",
        "<ce>                         _priest_ in _house3_",
        "<ce>                       of __house3_. I'll expect",
        "<ce>                  this whole unfortunate affair to be",
        "<ce>                 resolved in =queston_ days and to see",
        "<ce>                       you here then. Good luck,",
        "<ce>                           %god be with you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Thank %god that situation's",
        "<ce>                  resolved. You can never really tell",
        "<ce>                  from the start whether an exorcism",
        "<ce>       is really merited or not. You've done well, %pcf. Accept",
        "<ce>                       this _reward_ as a small",
        "<ce>                 token of our thanks for your efforts."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Poor little _child_. And poor _guardian_ having to watch %g3 ward suffer so.",
        "<--->",
        "The heart of ___house_ has really gone out to _child_ and %g3 terrible crisis."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_child_ and _guardian_ left ___guardian_.",
        "<--->",
        "We'll never know if _child_ was really possessed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Everyone's thanking %god for the %ra who saved little _child_'s life.",
        "<--->",
        "Everything turned out all right for little _child_, so maybe %god does care."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You helped __qgiver_ in that exorcism. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You left that child to suffer. I have nothing to say to you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_",
        " wants me to see if a =child_ named",
        " _child_ in _house_",
        " is a victim of possession, and, if so,",
        " to cure %g2. I am to talk first with %g3",
        " guardian, _guardian_ of _tavern_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                  You've come from __qgiver_? Please",
        "<ce>                 tell me you can help little _child_,",
        "<ce>                  I can't stand to see %g2 suffer so.",
        "<ce>               I don't know what to do with %g2. Please,",
        "<ce>                take a look at %g2 and then see if you",
        "<ce>                      can persuade that _priest_",
        "<ce>                      to help. _child_ has always",
        "<ce>                      been such a sweet =child_,",
        "<ce>                but now ... If you want to see %g2, %g",
        "<ce>                        is at _house_. I don't",
        "<ce>                       know what else I can do."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                     You're from __qgiver_? Thank",
        "<ce>                    %god you're here. They say you",
        "<ce>                         can get to _priest_,",
        "<ce>                       the exorcist in _house3_",
        "<ce>                    and %g has some special _item_",
        "<ce>                  for possessions like this. I can't",
        "<ce>                         convince _priest_ to",
        "<ce>                     get me the _item_ myself, but",
        "<ce>                  someone like you with the authority",
        "<ce>                       of __qgiver_ could. Go to",
        "<ce>                     __house3_ and talk to %g2. I",
        "<ce>                      know you can convince %g2."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " _guardian_,",
        " the guardian of _child_,",
        " asked me to look at the child and",
        " then see if _priest_",
        " of _house3_, __house3_",
        " needs to perform an exorcism or",
        " not. _child_ is in",
        " _house_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " _guardian_,",
        " the guardian of _child_",
        " asked me to go to _house3_",
        " in __house3_ to ask",
        " _priest_ for some special",
        " _item_ to exorcise the daedric",
        " spirit from the child."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                      \"=daedra_ ... oh, %oth ...",
        "<ce>                       =daedra_ is out of me ...",
        "<ce>                       but ... it's still here.\"",
        "<ce>                          _child_ runs away.",
        "<ce>                  And you can, indeed, feel an alien",
        "<ce>                         presence in _house_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                          Oh, %oth, %oth ...",
        "<ce>                      I feel ... so much better.",
        "<ce>                          _guardian_ told me",
        "<ce>                         that the _item_ would",
        "<ce>                          help us, and %g was",
        "<ce>                       right. Oh thank you, kind",
        "<ce>                            %pct. I'll keep",
        "<ce>                      this _item_ for protection.",
        "<ce>                               Goodbye!"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                  Gruh, you colly-eyed mortal greel,",
        "<ce>                    I would open all your veins and",
        "<ce>                  swim in your blood, steaming. They",
        "<ce>                         call me =daedra_, the",
        "<ce>                       licker of cat droppings!",
        "                                     <--->",
        "<ce>                         Poor little _child_,",
        "<ce>                   %g's rotting in Oblivion, and no",
        "<ce>                  one will help %g2, but kind, kind,",
        "<ce>                     kind, kind, kind, kind, kind,",
        "<ce>                     kind, kind, kind, kind, kind,",
        "<ce>                         kind, kind =daedra_.",
        "                                     <--->",
        "<ce>                  There once was a girl named Vivian,",
        "<ce>                     Who met =daedra_ of Oblivion,",
        "<ce>                         They decided to mate,",
        "<ce>                          and later they ate",
        "<ce>                    _child_, their child, yum, yum."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                        I'm sorry, %pcf, but I",
        "<ce>                       can't give _item_ to just",
        "<ce>                anyone who suspects they know a victim",
        "<ce>                 of possession. It's far too rare and",
        "<ce>                 expensive. You're going to have to at",
        "<ce>                 least see the child before I agree to",
        "<ce>                       parting with the _item_."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                         =daedra_? _child_ did",
        "<ce>                      mention the name =daedra_?",
        "<ce>                Well, if this possession is a sham, it",
        "<ce>                  is at least a well-researched one.",
        "<ce>                       Here then is the _item_.",
        "<ce>                  Just hold it with you when you next",
        "<ce>                 speak with the child. But beware, the",
        "<ce>                       daedra _child_ mentioned",
        "<ce>                  is a Daedroth of great power. When",
        "<ce>                   the exorcism is complete, it will",
        "<ce>                    leave %g2 and appear elsewhere",
        "<ce>                      in _house_. Be ready for a",
        "<ce>                    battle when it does. Good luck,",
        "<ce>                        %pcf. %god be with you."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I don't know who =daedra_ is, but that was the name",
        " _child_ spoke",
        " when I saw %g2. That =child_",
        " is possessed, mad, or the best",
        " actor in ___house_. It may be",
        " a good time to see the exorcist",
        " in __house3_, _priest_",
        " in _house3_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                       Good %pcf, I cannot thank",
        "<ce>                   you enough for what you have done",
        "<ce>                           for _child_. Now",
        "<ce>                      %g's a happy, normal child",
        "<ce>                       again. I've told _qgiver_",
        "<ce>                       at your __qgiver_ as such",
        "<ce>                    and %g's eager to congratulate",
        "<ce>                      you. Once again, thank you."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                       I can tell you where that",
        "<ce>                        =guardian_, _guardian_",
        "<ce>                  slipped off to, sure. But until you",
        "<ce>                    got fifty gold to spare for the",
        "<ce>                      info, I don't know nothing."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                        Good day to thee, %pct.",
        "<ce>                   You're probably looking for that",
        "<ce>                        =guardian_, _guardian_,",
        "<ce>                     who slipped out of here after",
        "<ce>                   boasting about stealing some kind",
        "<ce>                       of _item_ from __qgiver_.",
        "<ce>                   If you have fifty gold pieces to",
        "<ce>                    spare a friend, I could let you",
        "<ce>                         know where _guardian_",
        "<ce>                        went. What do you say?"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>                     Nice doing business with you,",
        "<ce>                           %pcf. You'll find",
        "<ce>                         that =guardian_ over",
        "<ce>                             in _house2_."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                      \"Don't hurt me!\" _guardian_",
        "<ce>                         hands you the _item_",
        "<ce>                              and flees."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "%qdt:",
        " _hooker_, a =hooker_ over at",
        " _tavern_ told me (for fifty gold",
        " pieces) that that _guardian_ ran to",
        " _house2_ after _child_",
        " stole the _item_ from me. The possession was obviously",
        " a scam, and _priest_ and",
        " _qgiver_ will want the _item_ back."
      ]
    }
  ]
};
