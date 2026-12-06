// Translated from vendor/dfu-quests/Quests/K0C00Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y02",
  "title": "Counterfeit Gold",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "one",
        "text": "Return at least one of the four false gold bars to _qgiver_ in ___qgiver_ within =2mondung_ days",
        "done": {
          "task": "_mggold_"
        }
      },
      {
        "id": "bank",
        "text": "Recover the bar from the bank, _depository_ in __depository_",
        "optional": true,
        "done": {
          "task": "_S.04_"
        },
        "mark": "_depository_"
      },
      {
        "id": "mansion",
        "text": "Recover the bar from _mansion_ in __mansion_",
        "optional": true,
        "done": {
          "task": "_S.05_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "stronghold",
        "text": "Recover the bar from the stronghold, ___mondung_",
        "optional": true,
        "done": {
          "task": "_S.06_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "palace",
        "text": "Recover the bar from the palace in __palace_",
        "optional": true,
        "done": {
          "task": "_S.07_"
        },
        "mark": "_palace_"
      }
    ],
    "outcomes": [
      {
        "id": "all",
        "text": "All four false bars are back with _qgiver_, and not one ally is the wiser.",
        "on": {
          "task": "_S.14_"
        },
        "pay": "greater"
      },
      {
        "id": "done",
        "text": "_qgiver_ won back some of the false gold before the allies found it out.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "None of the false gold came back, and _qgiver_'s allies learned the truth.",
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
    "_goldBrick1_": {
      "item": "gold_bar"
    },
    "_goldBrick2_": {
      "item": "gold_bar"
    },
    "_goldBrick3_": {
      "item": "gold_bar"
    },
    "_goldBrick4_": {
      "item": "gold_bar"
    },
    "_reward1_": {
      "item": "gold"
    },
    "_reward2_": {
      "item": "gold"
    },
    "_reward3_": {
      "item": "gold"
    },
    "_I.07_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_depository_": {
      "place": "remote bank"
    },
    "_mondung_": {
      "place": "remote dungeon2"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_mansion_": {
      "place": "remote house1"
    },
    "_2mondung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is 2 Knight"
    },
    "_F.01_": {
      "foe": "is 2 Battle_mage"
    },
    "_F.02_": {
      "foe": "is 2 Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _goldBrick1_ at _depository_ ",
        "place item _goldBrick2_ at _mansion_ ",
        "place item _goldBrick3_ at _mondung_ ",
        "place item _goldBrick4_ at _palace_ ",
        "start timer _2mondung_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "pc at _depository_ set _letter2_ ",
        "pc at _mansion_ set _S.10_ ",
        "pc at _palace_ set _S.08_ "
      ]
    },
    {
      "head": "variable _S.00_",
      "do": []
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "variable _2mondung_",
      "do": []
    },
    {
      "head": "variable _2palace_",
      "do": []
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "toting _goldBrick1_ and _qgiver_ clicked ",
        "get item _reward1_ ",
        "say 1015 ",
        "make _reward1_ permanent "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting _goldBrick2_ and _qgiver_ clicked ",
        "get item _reward2_ ",
        "say 1015 ",
        "make _reward2_ permanent "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting _goldBrick3_ and _qgiver_ clicked ",
        "get item _reward3_ ",
        "say 1015 ",
        "make _reward3_ permanent "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting _goldBrick4_ and _qgiver_ clicked ",
        "get item _I.07_ ",
        "say 1015 ",
        "make _I.07_ permanent "
      ]
    },
    {
      "head": "_qgclick2_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclick2_ and not _S.04_ and not _S.05_ and not _S.06_ and not _S.07_",
        "say 1003",
        "clear _clearclick_ _qgclick2_"
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "create foe _F.00_ every 10 minutes 10 times with 20% success "
      ]
    },
    {
      "head": "_letter2_ task:",
      "do": [
        "create foe _F.01_ every 10 minutes 10 times with 20% success "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "create foe _F.02_ every 10 minutes 10 times with 20% success "
      ]
    },
    {
      "head": "variable _S.11_",
      "do": []
    },
    {
      "head": "_mggold_ task:",
      "do": [
        "when _S.04_ or _S.05_ or _S.06_ or _S.07_ "
      ]
    },
    {
      "head": "_lesser_ task:",
      "do": [
        "when _S.04_ and _S.05_ and _S.06_ and _S.07_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _lesser_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _2mondung_ and _mggold_ ",
        "give pc nothing ",
        "make _goldBrick1_ permanent ",
        "make _goldBrick2_ permanent ",
        "make _goldBrick3_ permanent ",
        "make _goldBrick4_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _2mondung_ and not _mggold_ ",
        "make _goldBrick1_ permanent ",
        "make _goldBrick2_ permanent ",
        "make _goldBrick3_ permanent ",
        "make _goldBrick4_ permanent ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 %pcf, I may be in very great trouble",
        "<ce>             indeed. It would appear that one of my former",
        "<ce>             associates, in an effort to make my life more",
        "<ce>               hellish, has passed some counterfeit gold",
        "<ce>               bricks to me. Innocently I passed them on",
        "<ce>              to four of my most valued allies in return",
        "<ce>                for services rendered. I obviously must",
        "<ce>              retrieve those bricks before they discover",
        "<ce>               that the gold is foscarium, which may be",
        "<ce>             in =2mondung_ days or less. I am paying about",
        "<ce>           _reward1_ gold pieces for each bar of false gold",
        "<ce>                that you can retrieve. Sound agreeable?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               No? Really? Very well. Someone else will",
        "<ce>                be more agreeable, I'm certain of that."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                %oth, that's good. Now, one of the bars",
        "<ce>                  is in a bank called _depository_ in",
        "<ce>                 __depository_; one is in a stronghold",
        "<ce>                          called ___mondung_;",
        "<ce>                   one is in __palace_ at the palace",
        "<ce>                         there; the last is in",
        "<ce>                       _mansion_ in __mansion_.",
        "<ce>            Now, recall that you only have =2mondung_ days",
        "<ce>               for this, and I'd rather have one in that",
        "<ce>                 time than all four. Good luck, %pcf.",
        "<ce>                       %god bless your journey."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     %god, would you please hurry?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  It seems, that you have taken care",
        "<ce>                    of _qgiver_'s problems by now."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Some chap just asked directions to _depository_. He didn't look like a banker.",
        "<--->",
        "<ce>             They're apparently recruiting at ___mondung_.",
        " At least, it's pretty active there.",
        "                                     <--->",
        "_palace_ is improving its security, due to rumors about thieves in the area.",
        "<--->",
        "The maid at _mansion_ said she saw some undesirables watching the place."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "%t %rn seems to think that the head of the smuggling operation is _qgiver_.",
        "<--->",
        "_qgiver_ has apparently been smuggling foscarium, pretending it's gold.",
        "<--->",
        "_palace_ has cut off relations with _qgiver_ completely, from what I hear.",
        "<--->",
        "___mondung_ is working toward breaking up every aspect of _qgiver_'s business."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_qgiver_ has kindly replaced all the gold %g3 clumsy allies lost to theft.",
        "<--->",
        "_qgiver_'s popularity with the top business leaders in %reg continues to rise."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hail and hello, you bearer of false gold."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I trusted you with my financial future once, remember, %pcf?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_ has",
        " asked me to retrieve at least one of",
        " the four bars of false gold %g gave",
        " to %g3 allies before they discover the",
        " truth about the gold -- in =2mondung_ days",
        " or less. One bar of gold is in each",
        " of the following places:",
        " _palace_ in __palace_,",
        " ___mondung_,",
        " _mansion_ in __mansion_,",
        " and _depository_ in __depository_.",
        " I will be given about _reward1_ gold pieces",
        " for each bar of gold I can get for him."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                       %oth, well done, %pcf. I",
        "<ce>                 was afraid I hadn't given you enough",
        "<ce>                time. Here's your real gold in exchange",
        "<ce>                         for that false gold."
      ]
    }
  ]
};
