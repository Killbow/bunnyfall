// Translated from vendor/dfu-quests/Quests/A0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y00",
  "title": "The Postman",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "take",
        "text": "Steal the courier's letter from _inn_ in __inn_, and touch nothing else of his",
        "done": {
          "any": [
            {
              "item": "_letter3a_"
            },
            {
              "item": "_letter4a_"
            },
            {
              "item": "_letter5_"
            },
            {
              "item": "_letter6_"
            }
          ]
        },
        "mark": "_inn_"
      },
      {
        "id": "plant",
        "text": "Leave the false letter at _inn_ in its place",
        "done": {
          "task": "_S.03_"
        },
        "mark": "_inn_"
      },
      {
        "id": "report",
        "text": "Bring the courier's letter to _qgiver_ in ___qgiver_",
        "open": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "item": "_letter3a_"
            },
            {
              "item": "_letter4a_"
            },
            {
              "item": "_letter5_"
            },
            {
              "item": "_letter6_"
            }
          ]
        },
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The letters were switched, and the courier never knew.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "caught",
        "text": "You disturbed the courier's things and were caught. _qgiver_ never met you.",
        "on": {
          "task": "_badend_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The courier rode on with the true letter.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_letter3a_": {
      "item": "letter used 1012"
    },
    "_falseletter1_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold"
    },
    "_treasure_": {
      "item": "trinket"
    },
    "_falseletter2_": {
      "item": "letter used 1016"
    },
    "_falseletter3_": {
      "item": "letter used 1017"
    },
    "_falseletter4_": {
      "item": "letter used 1018"
    },
    "_letter4a_": {
      "item": "letter used 1019"
    },
    "_letter5_": {
      "item": "letter used 1020"
    },
    "_letter6_": {
      "item": "letter used 1021"
    },
    "_qgiver_": {
      "person": "face 1 group Questor anyInfo 1030 rumors 1031"
    },
    "_npc1_": {
      "person": "face 4 group Local_4.0 male remote"
    },
    "_npc2_": {
      "person": "face 4 group Local_3.0 male remote"
    },
    "_npc3_": {
      "person": "face 2 group Group_6.0 female remote"
    },
    "_inn_": {
      "place": "remote tavern"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_ranger_": {
      "foe": "is Ranger"
    },
    "_spellsword_": {
      "foe": "is Spellsword"
    },
    "_knight_": {
      "foe": "is Knight"
    },
    "_monk_": {
      "foe": "is Monk"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _treasure_ at _inn_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pick one of _letter1_ _letter2_ _letter3_ _letter4_ ",
        "pc at _inn_ set _S.00_ saying 1013 "
      ]
    },
    {
      "head": "variable _S.00_",
      "do": []
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _S.02_ and _S.03_ and not _traveltime_ and not _S.04_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_badend_ task:",
      "do": [
        "when _S.02_ and _S.04_",
        "say 1022",
        "end quest"
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _letter6_ and _qgiver_ clicked ",
        "toting _letter4a_ and _qgiver_ clicked ",
        "toting _letter3a_ and _qgiver_ clicked ",
        "toting _letter5_ and _qgiver_ clicked "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "dropped _falseletter3_ at _inn_ saying 1015 ",
        "dropped _falseletter1_ at _inn_ saying 1015 ",
        "dropped _falseletter4_ at _inn_ saying 1015 ",
        "dropped _falseletter2_ at _inn_ saying 1015 ",
        "clear _S.15_"
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked item _treasure_ ",
        "pick one of _S.11_ _S.12_ _S.13_ _S.14_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "injured _spellsword_ ",
        "injured _knight_ ",
        "injured _monk_ ",
        "injured _ranger_ ",
        "say 1014 "
      ]
    },
    {
      "head": "_letter1_ task:",
      "do": [
        "place item _letter3a_ at _inn_ ",
        "get item _falseletter1_ "
      ]
    },
    {
      "head": "_letter2_ task:",
      "do": [
        "place item _letter4a_ at _inn_ ",
        "get item _falseletter2_ "
      ]
    },
    {
      "head": "_letter3_ task:",
      "do": [
        "place item _letter5_ at _inn_ ",
        "get item _falseletter3_ "
      ]
    },
    {
      "head": "_letter4_ task:",
      "do": [
        "place item _letter6_ at _inn_ ",
        "get item _falseletter4_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "create foe _knight_ every 1 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "create foe _monk_ every 1 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "create foe _spellsword_ every 1 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "create foe _ranger_ every 1 minutes 1 times with 100% success "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "clicked item _falseletter4_ ",
        "clicked item _falseletter1_ ",
        "clicked item _falseletter2_ ",
        "clicked item _falseletter3_ ",
        "clear _S.03_"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_",
        "say 1003",
        "clear _clearclick_ _qgclicked_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 My name is _qgiver_. I have a mission",
        "<ce>         that requires the utmost stealth and secrecy. The risk",
        "<ce>         is minimal, and I will pay you _gold_ gold pieces. It",
        "<ce>        will only take =traveltime_ days of your time. I cannot",
        "<ce>             tell you more unless you accept this mission.",
        "                                     <--->",
        "<ce>            Hullo there, young %ra. How would you like to make",
        "<ce>          _gold_ gold pieces just by performing what I'm told",
        "<ce>          is called in mercenary circles \"the old switcheroo\"?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>           I understand. I am glad that I did not reveal any",
        "<ce>               details to you. Now you cannot betray me.",
        "                                     <--->",
        "<ce>           Very well, but lack of ambition may well be your",
        "<ce>                       downfall, my young friend."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        Go to _inn_ in __inn_.",
        "<ce>            Lodged there is a courier bearing a letter. Take",
        "<ce>            it and leave this false one in its place. Do not",
        "<ce>             disturb any of his belongings. If he finds out",
        "<ce>              that the letter has been switched, all of my",
        "<ce>             plans will be ruined. If you are caught, don't",
        "<ce>                       bother trying to find me."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>             Don't you have a letter to 'deliver' for me?",
        "                                     <--->",
        "<ce>         Come back when you have completed your mission, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>               Ah! Well done, %pcf. Here is your reward.",
        "<ce>            Never mention this affair to anyone. I will deny",
        "<ce>                           ever meeting you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                The harvest looks to be good this year."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>               _qgiver_ has fallen on hard times lately."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>            _qgiver_ has run into a string of luck lately."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>           Shhh. I certainly do remember that little letter",
        "<ce>             switching mission you ran for me, but I would",
        "<ce>                 rather that nobody else knew about it."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>              It's you! All I asked was that you switch a",
        "<ce>             simple letter, and you could not even do that!",
        "<ce>                           Leave my presence."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I met secretly with _qgiver_ in",
        " ___qgiver_ who gave me a",
        " falsified letter. I am to sneak into the",
        " _inn_ in __inn_ and",
        " replace the true letter. I have =traveltime_ days",
        " to complete this quest. If I am caught,",
        " I am on my own."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_npc1_,",
        "    You are a most spiteful man. How could I ever",
        " have thought that I loved you? Since you caught me",
        " on the balcony in the arms of _npc2_,",
        " I can now reveal that we are indeed lovers. %G is",
        " able to give me everything that you cannot. You made",
        " me feel unclean with your disgusting gifts of gold.",
        " Do not ever darken my doorway again.",
        " ",
        "                       _npc3_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "My dearest _npc1_,",
        "    I know you are angry and hurt. I would do",
        " anything to regain your love. What you saw on the",
        " balcony was not of my desire. I had too much to drink",
        " that night and _npc2_ took advantage of",
        " the moment to steal a kiss. %G has been flogged and",
        " is no longer in my service. Please forgive me.",
        " I love only you.",
        " ",
        "                       _npc3_"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>          This tavern looks like any other. However, for you",
        "<ce>             it a place where stealth counts for more than",
        "<ce>            strength. Now to find out where the courier has",
        "<ce>                           left that letter."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>       Thief! I'll teach you to steal from an honest messenger!"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>            As the letter full of lies leaves your fingers,",
        "<ce>                 you know that your quest is half done."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "Baron _npc1_,",
        "    Count _npc2_ will have %g3 forces",
        " waiting to ambush you in the pass. Do not",
        " fall for his trap.",
        "                     _npc3_"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "_npc1_,",
        "    Your offer is ludicrous!",
        " I can buy at half that price",
        " from any other merchant in",
        " ___npc1_, and I will.",
        "                  _npc2_"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "Honorable _npc1_,",
        "    I have decided to cast my",
        " vote for you when the guild",
        " ballots for treasurer. Of",
        " course, I expect to be treated",
        " well in the near future.",
        "                   _npc2_"
      ]
    },
    {
      "id": 1019,
      "lines": [
        "Baron _npc1_,",
        "    Count _npc2_ will be",
        " waiting for you in the pass.",
        " %G3 truce agreement is an",
        " honorable and fair one.",
        "                  _npc3_"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "_npc1_,",
        "    Your price is a fair one.",
        " This letter is my bond of",
        " payment for the goods. Present",
        " it to my factor when you",
        " deliver them.",
        "                  _npc2_"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Honorable _npc1_,",
        "    I have decided to cast my",
        " vote for _npc3_ at the",
        " next guild meeting. %G has",
        " shown %g3 faithfulness to",
        " the guild many times.",
        "                  _npc2_"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>  You were caught and you know it.",
        "<ce>  Get out of my sight, %ra."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                      _qgiver_ is a real weasel."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                      _qgiver_ seems nice enough,",
        "<ce>                  but I wouldn't play cards with %g2."
      ]
    }
  ]
};
