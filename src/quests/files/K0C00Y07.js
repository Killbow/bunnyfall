// Translated from vendor/dfu-quests/Quests/K0C00Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y07",
  "title": "The Ransom",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "ransom",
        "text": "Take the ransom _gem_ to _kidnapper_ at __kidnapper_ in ___kidnapper_ within =2ransom_ days",
        "done": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "task": "_S.07_"
            },
            {
              "task": "_S.04_"
            }
          ]
        }
      },
      {
        "id": "thug",
        "text": "Kill _kidnapper_'s thug and find out where _victim_ is held",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.08_"
        }
      },
      {
        "id": "rescue",
        "text": "Rescue _victim_ from ___mondung_",
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.09_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in __qgiver_",
        "open": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "task": "_S.07_"
            },
            {
              "task": "_S.09_"
            }
          ]
        },
        "done": {
          "task": "_givereward_"
        }
      }
    ],
    "branches": [
      {
        "id": "ransom",
        "text": "_kidnapper_ waits for the ransom _gem_.",
        "choices": [
          {
            "id": "pay",
            "text": "Pay the ransom",
            "sets": "_S.03_"
          },
          {
            "id": "friend",
            "text": "Pay it as a friend of the Thieves Guild",
            "sets": "_S.07_"
          },
          {
            "id": "refuse",
            "text": "Refuse, and get _victim_ back without it",
            "sets": "_S.04_"
          }
        ]
      }
    ],
    "success": "paid",
    "outcomes": [
      {
        "id": "rescued",
        "text": "You brought _victim_ out of ___mondung_ yourself, and the ransom was never paid.",
        "on": {
          "task": "_reward_"
        },
        "pay": "greater",
        "standing": {
          "The_Merchants": 2
        }
      },
      {
        "id": "freed",
        "text": "_victim_ is home, though the _gem_ is gone.",
        "on": {
          "task": "_S.16_"
        },
        "pay": "standard"
      },
      {
        "id": "friend",
        "text": "You paid the ransom as a friend of the Thieves Guild, and _victim_ came home.",
        "on": {
          "all": [
            {
              "task": "_S.07_"
            },
            {
              "task": "_givereward_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "The_Thieves_Guild": 3
        }
      },
      {
        "id": "paid",
        "text": "You paid the ransom, and _victim_ came home.",
        "on": {
          "task": "_givereward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_victim_ never came home.",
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
    "_gem_": {
      "item": "gem"
    },
    "_gold_": {
      "item": "gold range 5 to 25"
    },
    "_map_": {
      "item": "letter used 1015"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_victim_": {
      "person": "face 1 group Group_7.0 local"
    },
    "_kidnapper_": {
      "person": "face 36 faction The_Thieves_Guild male remote"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_2ransom_": {
      "clock": "00:00 0 flag 17 range 1 2"
    },
    "_thug_": {
      "foe": "is Rogue"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2ransom_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _gem_ ",
        "_map_ used do _S.08_ ",
        "place npc _victim_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "have _gem_ set _S.20_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _2ransom_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _gem_ and _kidnapper_ clicked ",
        "repute with _kidnapper_ exceeds 10 do _S.05_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "say 1019 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "create foe _thug_ every 1 minutes 1 times with 100% success ",
        "get item _gem_ ",
        "give item _map_ to _thug_ ",
        "hide npc _kidnapper_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "prompt 1012 yes _S.07_ no _S.04_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.02_ and not _S.05_ ",
        "prompt 1011 yes _S.03_ no _S.04_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "get item _gem_ ",
        "say 1018 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "reveal _mondung_"
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "clicked npc _victim_ ",
        "hide npc _victim_ ",
        "say 1014 ",
        "add _victim_ face "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _S.11_ and _S.09_ ",
        "say 1099 ",
        "change repute with _qgiver_ by +15 ",
        "change repute with _kidnapper_ by -10 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "toting _gem_ and _qgiver_ clicked ",
        "clear _qgclicked_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.11_ and not _S.09_ and not _S.04_ ",
        "get item _gem_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.11_ and not _S.09_ and _S.04_ ",
        "say 1016 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ ",
        "have _gem_ set _S.15_ "
      ]
    },
    {
      "head": "variable _S.15_",
      "do": []
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _qgclicked_ and not _S.15_ and _S.09_ ",
        "say 1017 ",
        "change repute with _qgiver_ by +8 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _qgclicked_ and _S.07_ ",
        "when _qgclicked_ and _S.03_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when not _S.15_ or not _S.09_ or not _S.03_ or not _S.07_ ",
        "clear _qgclicked_ "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _queston_ and _S.09_ and not _qgclicked_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "make _gem_ permanent "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when _queston_ and not _S.09_ and not _S.07_ and not _S.17_ ",
        "say 1022 ",
        "change repute with _qgiver_ by -5 "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "when not _S.09_ and _S.11_ ",
        "get item _gem_ ",
        "clear _S.11_ "
      ]
    },
    {
      "head": "_givereward_ task:",
      "do": [
        "when _reward_ or _S.16_ or _S.17_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       My poor darling _victim_",
        "<ce>                has been kidnapped by the Thieves Guild.",
        "<ce>                           Could you help me?",
        "                                     <--->",
        "<ce>                    The Thieves Guild has taken my",
        "<ce>                       dearest _victim_ away from",
        "<ce>             me and now they're demanding a ransom. I need",
        "<ce>                 someone to bring my lover back to me,",
        "<ce>                       any way they can. Please,",
        "<ce>                           will you help me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        You have a cold heart,",
        "<ce>                          %pcf. I guess I will",
        "<ce>                    have to face these kidnappers on",
        "<ce>                                my own.",
        "                                     <--->",
        "<ce>                        Then I'll find someone",
        "<ce>                              else, %pcn."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   I can't pay you very much, %pcf.",
        "<ce>             I used most of my gold to buy this gem for the",
        "<ce>              ransom, but you can have the remainder of my",
        "<ce>              savings, _gold_ gold pieces, when my dearest",
        "<ce>                       _victim_ is back with me.",
        "<ce>                  The kidnappers want the _gem_ to be",
        "<ce>                      delivered to __kidnapper_ in",
        "<ce>                   ___kidnapper_ and I am to take no",
        "<ce>              longer than =2ransom_ days. At __kidnapper_,",
        "<ce>                    I am to look for a =kidnapper_,",
        "<ce>                       whose name's _kidnapper_.",
        "<ce>                     Nothing matters but _victim_'s",
        "<ce>           safety, but if you ensure that without paying the",
        "<ce>              ransom, I'll be very grateful. Like I said,",
        "<ce>                   it's all I have. Good luck and may",
        "<ce>                            %god Bless You.",
        "                                     <--->",
        "<ce>                     Thank %god. Here's the _gem_",
        "<ce>               the kidnappers want for ransom. If you can",
        "<ce>                     find a way to rescue _victim_",
        "<ce>               without paying the ransom, I would be very",
        "<ce>             grateful. After buying that gem, my savings is",
        "<ce>             almost entirely gone. You can, of course, have",
        "<ce>                     _gold_ gold, once _victim_ has",
        "<ce>            returned -- that will make my life savings gone",
        "<ce>             entirely, but it'll be worth it. If the ransom",
        "<ce>               must be paid, be sure to take no more than",
        "<ce>              =2ransom_ days to do it. The kidnappers have",
        "<ce>                     an agent in __kidnapper_ over",
        "<ce>                    in ___kidnapper_, a =kidnapper_",
        "<ce>                   named _kidnapper_. Once =2ransom_",
        "<ce>           days have passed, %g will send word to %g3 friends",
        "<ce>                   where-ever they're keeping _victim_",
        "<ce>              and they'll kill %g2. Please don't let that",
        "<ce>                       happen. Good luck, friend."
      ]
    },
    {
      "id": 1099,
      "lines": [
        "<ce>                          _victim_! Oh, thank",
        "<ce>                   %god you're alive. And, good %pcf,",
        "<ce>                 you didn't even use the ransom _gem_.",
        "<ce>                 I cannot thank you enough. Here is the",
        "<ce>                   _gold_ gold I promised, but it is",
        "<ce>                   hardly enough. You have my deepest",
        "<ce>                         gratitude, my friend."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Take it. It's yours my friend."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_qgiver_ can scarcely afford to pay _victim_'s ransom.",
        "<--->",
        "_victim_'s kidnapping has scared everyone in ___qgiver_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The thieves who kidnapped _victim_ will probably never come to justice."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_victim_ was rescued from the thieves by a wonderful %ra mercenary."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You rescued _victim_, %pcf. Of course, I'll help you any way I can."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                    Listen, I don't want to talk to",
        "<ce>                   you or anyone else right now. Why",
        "<ce>                         don't you get stuffed?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " __qgiver_, ___qgiver_",
        " has sent me with a _gem_ to",
        " ransom %g3 lover, _victim_",
        " from the Thieves Guild. The ransom",
        " must be paid in =2ransom_ days or they",
        " will kill _victim_.",
        " _kidnapper_ is the agent",
        " of the kidnappers who awaits me in",
        " __kidnapper_ in ___kidnapper_.",
        " Of course, _qgiver_",
        " wants me, if possible, to rescue %g3",
        " lover without paying the ransom."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         Do you give the _gem_",
        "<ce>                            to _kidnapper_?"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                   You're %pcf, aintcha? The Thieves",
        "<ce>                 Guild's fond of you, kid. Oh, %oth, I",
        "<ce>                    see. You're working for _qgiver_",
        "<ce>              to make sure %g pays us with no funny stuff,",
        "<ce>                                 right?"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                         _victim_ will pay for",
        "<ce>                      your stupidity! %oth, %g'll",
        "<ce>                   be dead before =queston_ days have",
        "<ce>                            passed! =thug_!",
        "<ce>                          Rip this %ra apart!",
        "                                     <--->",
        "<ce>                           =thug_! Kill this",
        "<ce>                     very stupid %ra while I do the",
        "<ce>                           same to _victim_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                          _qgiver_ sent you?",
        "<ce>                        %oth, thank %god! Quick,",
        "<ce>                         let's get out of here!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "=thug_,",
        " ",
        "      The Guild could use your muscle on a",
        " fairly routine kidnapping. The name of the",
        " victim is _victim_",
        " and after you've taken %g2 from %g3 home in",
        " __qgiver_ in ___qgiver_,",
        " go to ___mondung_.",
        "      Directions to ___mondung_",
        " follow. I hope this isn't too difficult a",
        " plan for you.",
        " ",
        "<ce>                              _kidnapper_"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                         %pcf, I sure hope you",
        "<ce>                  know what you're doing. I'm glad to",
        "<ce>                      have my _gem_ back, but not",
        "<ce>                      at the expense of _victim_.",
        "<ce>                    If %g gets killed, do not expect",
        "<ce>                             my gratitude."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                         _victim_! Thank %god",
        "<ce>                    you're all right! Thank you, my",
        "<ce>                   friend. I wish you didn't have to",
        "<ce>                         pay the ransom, %pcf,",
        "<ce>                    but it's most important that my",
        "<ce>                            dear _victim_ is",
        "<ce>                        back. Here is the _gold_",
        "<ce>                        gold pieces I promised."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                    No wonder the Guild likes you.",
        "<ce>                  I'll make sure they hear about this",
        "<ce>                         too, %pcf. Now, go on",
        "<ce>                          back to _qgiver_ and",
        "<ce>                         tell %g2 that _victim_",
        "<ce>                      will be there shortly. Nice",
        "<ce>                        doing business with you."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                        Ah, good. Let _qgiver_",
        "<ce>                         know that %g3 _victim_",
        "<ce>                       will be safe in ___qgiver_",
        "<ce>                        very shortly. Farewell."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                           Yes, _victim_ was",
        "<ce>                   delivered just before you arrived,",
        "<ce>                       %pcf. Thank you for facing",
        "<ce>                       that dreadful _kidnapper_",
        "<ce>                    for me. Here is the _gold_ gold",
        "<ce>                           pieces I promised."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                          _victim_ tells you",
        "<ce>                    %g can find %g3 way to %g3 lover",
        "<ce>                          _qgiver_ from here,",
        "<ce>                     thanks you, and sprints away."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                           By now, _victim_",
        "<ce>                            is surely dead."
      ]
    }
  ]
};
