// Translated from vendor/dfu-quests/Quests/K0C00Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y04",
  "title": "Two Cowards",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "reply",
        "text": "Take _qgiver_'s reply to _competitor_ in __competitor_",
        "done": {
          "task": "_S.02_"
        }
      },
      {
        "id": "duel",
        "text": "Fight the duel at _arena_ in __arena_ in _qgiver_'s name",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_S.01_"
        },
        "mark": "_arena_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in __qgiver_ for your reward",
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
        "text": "The duel is won in _qgiver_'s name, and honor is restored, after a fashion.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "told",
        "text": "_lover_ heard the whole sorry tale, paid you off, and left both cowards.",
        "on": {
          "task": "_S.03_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The duel was never fought.",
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
    "_gold_": {
      "item": "gold"
    },
    "_dueler_": {
      "item": "letter used 1011"
    },
    "_lovgold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_lover_": {
      "person": "group Group_7.0 local"
    },
    "_competitor_": {
      "person": "group Group_7.1 local"
    },
    "_arena_": {
      "place": "local house2"
    },
    "_loverhome_": {
      "place": "local house"
    },
    "_queston_": {
      "clock": "3.01:20 5.23:20"
    },
    "_duelist_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _dueler_ ",
        "place npc _lover_ at _loverhome_"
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
        "killed 1 _duelist_ ",
        "say 1014 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _dueler_ and _competitor_ clicked ",
        "pc at _arena_ set _S.04_ ",
        "log 1016 step 1 ",
        "say 1012 ",
        "place foe _duelist_ at _arena_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting _dueler_ and _lover_ clicked ",
        "get item _lovgold_ ",
        "say 1015 ",
        "make _lovgold_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "say 1013 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _qgclicked_ and _S.01_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "until _reward_ performed:",
      "do": [
        "clear _qgclicked_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 I'm in an embarrassing predicament, I",
        "<ce>                       fear. _lover_ and I have",
        "<ce>                had ... an understanding, but %g3 lover",
        "<ce>                 is being distressingly old-fashioned",
        "<ce>                 about it. I have been challenged to a",
        "<ce>                     duel. Luckily, _competitor_,",
        "<ce>                 that's my rival's name, doesn't know",
        "<ce>                 what I look like. You could stand in",
        "<ce>                 for me. For _gold_ gold pieces, would",
        "<ce>                      you? I'd be very grateful.",
        "                                     <--->",
        "<ce>                        This =competitor_ here",
        "<ce>                   in %cn has sent me a challenge. I",
        "<ce>                  guess the word has gone around that",
        "<ce>                 I have ruined the honor of %g3 lover,",
        "<ce>                        _lover_. Not that most",
        "<ce>                     of %reg hasn't been with old",
        "<ce>                       _lover_ first. Basically,",
        "<ce>                I need someone like you to impersonate",
        "<ce>                   me in the duel. Would _gold_ gold",
        "<ce>                     pieces interest you in this?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      No? That is too bad. Well,",
        "<ce>                     I probably should get someone",
        "<ce>                        who looks more like me,",
        "<ce>                                anyhow."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Good show, %pcf. Bring this",
        "<ce>                     reply to _competitor_. You'll",
        "<ce>                    find %g2 over in __competitor_.",
        "<ce>                   I'll expect you back in =queston_",
        "<ce>                      days, victorious, for your",
        "<ce>                        just reward. Good luck,",
        "<ce>                              my friend."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Honor is restored, eh, my fine",
        "<ce>                        %ra? Here's your _gold_",
        "<ce>                   gold pieces. And now, I should go",
        "<ce>                          visit dear _lover_",
        "<ce>                  and tell %g2 of the ordeal ... with",
        "<ce>                   certain alterations of the facts,",
        "<ce>                              of course."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_lover_, they say, has caused more deaths than any plague.",
        "<--->",
        "_lover_'s last lover died in %g3 arms, trying to satisfy %g3 ... appetite.",
        "<--->",
        "If _lover_ finds out they're fighting a duel over %g2 ... %oth, that'll be it."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_lover_ has left _competitor_ and _qgiver_ too.",
        "<--->",
        "It's all over between _lover_, _competitor_, and _qgiver_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_lover_ and _qgiver_ are together again. It's so romantic.",
        "<--->",
        "_qgiver_ killed a =competitor_, all for the love of _lover_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I'd be honored to help you, %pcf. And we all know about honor, don't we?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "You were supposed to impersonate me, idiot! Or don't you remember?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_",
        " of __qgiver_, ___qgiver_",
        " has been challenged to a duel and has",
        " sent me to impersonate %g2. I am to",
        " bring %g3 reply to _competitor_'s",
        " challenge and fight the duel. I can find this",
        " _competitor_ in __competitor_",
        " here in ___competitor_. After",
        " the duel, I am to return and collect my",
        " reward from _qgiver_ in",
        " __qgiver_. All for the",
        " love of _lover_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      I, _qgiver_ of ___qgiver_,",
        "<ce>                   do hereby answer your challenge.",
        "<ce>                                    ",
        "<ce>                  As is my right by the formal rules",
        "<ce>                   of combat, I will call the place",
        "<ce>                  where we shall meet. That place is",
        "<ce>                       here and the time is now.",
        "<ce>                                    ",
        "<ce>                   This contract is legally binding.",
        "<ce>                    To refuse to meet its challenge",
        "<ce>                     without formal apology is to",
        "<ce>                       sacrifice honor evermore.",
        "<ce>                                    ",
        "<ce>                        _qgiver_ of ___qgiver_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       You're, uh, _qgiver_? You",
        "<ce>                 must be looking for the other person",
        "<ce>                         named _competitor_, a",
        "<ce>                      real tough, uh, _duelist_.",
        "<ce>                      You'll find %g2 in _arena_.",
        "<ce>                        Good luck, _qgiver_. I",
        "<ce>                             hope you win!",
        "                                     <--->",
        "<ce>                        If you're _qgiver_ ...",
        "<ce>                       %oth, I'll meet you over",
        "<ce>                       in _arena_. Let me just,",
        "<ce>                       ah, get into my _duelist_",
        "<ce>                             clothes. Bye!"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                          You're in _arena_,",
        "<ce>                      where _competitor_ said %g",
        "<ce>                            would meet you."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                       In the guise of _qgiver_,",
        "<ce>                     you have slain a _duelist_ in",
        "<ce>                      the guise of _competitor_.",
        "<ce>                     You have merely to return to",
        "<ce>                      your employer and honor is",
        "<ce>                               restored."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                  This is preposterous! On one hand,",
        "<ce>                       _competitor_ is a perfect",
        "<ce>                      boor to challenge _qgiver_",
        "<ce>                to a duel. On the other, what a perfect",
        "<ce>                        coward _qgiver_ is for",
        "<ce>                  sending you in %g3 place. Thank you",
        "<ce>                  for bringing this to my attention.",
        "<ce>                  Neither shall have me, but you may",
        "<ce>                 have _lovgold_ gold pieces since that",
        "<ce>                       fool promised to pay you.",
        "                                     <--->",
        "<ce>                 This is too romantic! Just imagine --",
        "<ce>                       _competitor_ and _qgiver_",
        "<ce>               tearing each other to pieces over little",
        "<ce>                   me. %oth, as thoughtful a gesture",
        "<ce>                as that is, I cannot let it be. I will",
        "<ce>                       leave ___lover_ forever,",
        "<ce>                  but first, please accept _lovgold_",
        "<ce>                   gold pieces to replace that which",
        "<ce>                   _qgiver_ offered you. I can't let",
        "<ce>             you be poor just because no duel will occur.",
        "<ce>                         Fare thee well, %pcf.",
        "                                     <--->",
        "<ce>                Let me get this straight. That idiotic",
        "<ce>                      _competitor_ is jealous of",
        "<ce>                        me and _qgiver_ and has",
        "<ce>              challenged %g2 to a duel. And that infernal",
        "<ce>                     coward _qgiver_ has sent you",
        "<ce>               to pretend to be %g2 in this duel? Is it",
        "<ce>                any wonder that I don't love either of",
        "<ce>                 them? I'll take care of this. Here's",
        "<ce>                 _lovgold_ gold pieces instead of what",
        "<ce>                         _qgiver_ offered you.",
        "<ce>                        There will be no duel."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " _competitor_ ran off when I",
        " gave %g2 the reply to %g3 challenge.",
        " The duel is still to take place,",
        " in one form or the other,",
        " at _arena_ here in __arena_."
      ]
    }
  ]
};
