// Translated from vendor/dfu-quests/Quests/C0C00Y12.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0C00Y12",
  "title": "The Stolen Item",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0C00Y12.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Track down the thief _thief_ and take back the _religitem_. Ask around.",
        "done": {
          "task": "_S.03_"
        }
      },
      {
        "id": "return",
        "text": "Return the _religitem_ to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _religitem_ is back in __qgiver_, and the temple owes you its favor.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "__qgiver_ never got its _religitem_ back.",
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
    "_religitem_": {
      "item": "religious"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_thief_": {
      "person": "face 229 faction The_Thieves_Guild male remote anyInfo 1014 rumors 1013"
    },
    "_decoy_": {
      "person": "face 92 group Local_3.1 male remote"
    },
    "_thiefplace_": {
      "place": "remote house2"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_burglar_": {
      "foe": "is Burglar"
    },
    "_rogue_": {
      "foe": "is Rogue"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _decoy_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _thiefplace_ set _S.04_ ",
        "place npc _thief_ at _thiefplace_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "make _religitem_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _religitem_ and _qgiver_ clicked ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _rogue_ saying 1012 ",
        "injured _burglar_ saying 1012 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _thief_ ",
        "get item _religitem_ saying 1011",
        "hide npc _thief_ ",
        "say 1020"
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _S.04_ and _S.03_ ",
        "create foe _rogue_ every 5 minutes 2 times with 80% success ",
        "create foe _burglar_ every 5 minutes 2 times with 70% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Normally I would not give",
        "<ce>                         work to someone not a",
        "<ce>                          member of __qgiver_.",
        "<ce>                      However, we are short-handed",
        "<ce>                       right now. A brazen thief",
        "<ce>                          stole a _religitem_",
        "<ce>                       from the temple. A priest",
        "<ce>                    got a good look at the criminal.",
        "<ce>                    It was a common street thief, a",
        "<ce>                         =thief_ named _thief_",
        "<ce>                   who was in the temple on that day,",
        "<ce>                         pretending to worship.",
        "<ce>                  Track down this thief and return our",
        "<ce>                     stolen _religitem_, and I will",
        "<ce>                    speak well of you in the future."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      I give you a chance and you",
        "<ce>                      spit in my face. Don't come",
        "<ce>                       looking to me for favors."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        You need to get it back",
        "<ce>                       within =traveltime_ days.",
        "<ce>                       By then our knightly order",
        "<ce>                        will be able to dispatch",
        "<ce>                      a search party and you will",
        "<ce>                         have lost your chance."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       All praises to you, %pcn.",
        "<ce>                          The _religitem_ has",
        "<ce>                      been restored to the temple.",
        "<ce>                       You have earned the favor",
        "<ce>                                of %god."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>     _thief_ is holed up in _thiefplace_ in __thiefplace_.  A good",
        "<ce>                     place to hide from __qgiver_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "__qgiver_ will never get that _religitem_ back it seems."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_thief_ was brought to justice, and __qgiver_ got their _religitem_ back."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Don't think that I forgot who brought us our _religitem_ already, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Our _religitem_ is lost forever and you want to talk. Unbelievable."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_, of __qgiver_",
        " in ___qgiver_, has given me",
        " the chance to find the _religitem_",
        " which had been stolen by a",
        " =thief_ named _thief_.",
        " I have =traveltime_ days to get it back."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       %oth!  The temple hired a",
        "<ce>                       bounty hunter just to get",
        "<ce>                   back their worthless _religitem_?",
        "<ce>                       %oth, it sure ain't worth",
        "<ce>                      dying over.  Here, take it.",
        "<ce>                      Now, we'll see if you think",
        "<ce>                        it's worth dying over...",
        "<ce>                       Help!!  This %ra is making",
        "<ce>                           off with our loot!"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                      Intruder! Raise the alarm!",
        "<ce>                      There is an intruder in the",
        "<ce>                               building!"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>      _thief_... The name sounds familiar, but I can't place it.",
        "<ce>     I'm thinking maybe someone I ran into in __thiefplace_?  Sorry",
        "<ce>                        I can't be more helpful.",
        "                                     <--->",
        "<ce>          A =decoy_?  Sure, I know %g2.  Lives in ___decoy_.",
        "                                     <--->",
        "<ce>   If you're talking about a =thief_, %g sounds like a little weasel",
        "<ce>          from __thiefplace_ who tried to pick my pocket once."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>  Sure, I know that squirrelly little sneak.  Check out _thiefplace_",
        " in __thiefplace_.",
        "<ce>                                   ",
        "<ce> _thief_?  Yeah, %g's \"laying low\" over at _thiefplace_ in __thiefplace_.",
        "<ce> Not keeping too low a profile though, since you and I know where %g is!"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                  _thief_ tosses you the _religitem_,",
        "<ce>                    then vanishes into the shadows.",
        "<ce>                        Now to make your escape!"
      ]
    }
  ]
};
