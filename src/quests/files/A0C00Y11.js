// Translated from vendor/dfu-quests/Quests/A0C00Y11.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C00Y11",
  "title": "The Cure",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C00Y11.txt",
  "sheet": {
    "objectives": [
      {
        "id": "cousin",
        "text": "Visit _giver_'s sick cousin, _cousin_, in ___cousin_",
        "done": {
          "task": "_S.01_"
        }
      },
      {
        "id": "healer",
        "text": "Buy the cure from _healer_ in ___healer_ for 20 gold",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_S.09_"
        }
      },
      {
        "id": "cure",
        "text": "Bring the Talisman to _cousin_ in ___cousin_ before it is too late. It cures only once.",
        "open": {
          "task": "_S.09_"
        },
        "done": {
          "task": "_S.07_"
        }
      }
    ],
    "success": "cured",
    "outcomes": [
      {
        "id": "cured",
        "text": "_cousin_ is cured of Wizard Bane, and _giver_ will never forget it.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_cousin_ died of Wizard Bane.",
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
    "_gold1_": {
      "item": "gold range 5 to 25"
    },
    "_gold2_": {
      "item": "gold range 10 to 50"
    },
    "_giver_": {
      "person": "group Questor"
    },
    "_cousin_": {
      "person": "group Resident4 remote anyInfo 1012 rumors 1012"
    },
    "_healer_": {
      "person": "face 64 group Chemist remote anyInfo 1040 rumors 1041"
    },
    "_questtime_": {
      "clock": "00:00 0 flag 1 range 3 5"
    }
  },
  "stages": [
    {
      "head": "Item talisman talisman",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for person _healer_ item talisman ",
        "start timer _questtime_ ",
        "log 1010 step 0 ",
        "get item _gold1_ ",
        "pick one of _S.04_ _S.05_ ",
        "make _gold1_ permanent ",
        "talisman used do _S.06_ ",
        "create npc _healer_ ",
        "create npc _cousin_ "
      ]
    },
    {
      "head": "_questtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _cousin_ say 1030 ",
        "log 1011 step 1 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _S.01_ and _S.04_ ",
        "make pc ill with Wizard_Fever "
      ]
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "take talisman from pc saying 1019 ",
        "cure Wizard_Fever "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting talisman and _cousin_ clicked ",
        "give pc _gold2_",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _healer_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "clicked _healer_ and at least 20 gold otherwise do _S.10_ ",
        "log 1017 step 2 ",
        "get item talisman ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "say 1015 ",
        "clear _S.08_ _S.09_ _S.10_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  Excuse me, are you a doctor or have",
        "<ce>               you any healing abilities? I really need",
        "<ce>                    someone that can heal my cousin.",
        "                                     <--->",
        "<ce>                 My cousin is dying! Can you help me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Damn. I could have used some help.",
        "                                     <--->",
        "<ce>                     Just my luck. Thanks anyway.",
        "                                     <--->",
        "<ce>                     I'm sorry to bother you then."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                         Thank you, thank you!",
        "<ce>                          My name is _giver_.",
        "<ce>                I recently received word that my cousin",
        "<ce>                         _cousin_ of ___cousin_",
        "<ce>                is deathly ill and will probably die in",
        "<ce>                =questtime_ days! Whatever you can do to",
        "<ce>                 cure %g2 will be greatly appreciated.",
        "<ce>                  Here is _gold1_ gold. I will pay you",
        "<ce>                 _gold2_ gold more if you can heal %g2."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Oh, you've brought me the healing",
        "<ce>                      Talisman! Thank you, %pcn.",
        "<ce>                  Here is the rest of the gold that my",
        "<ce>               cousin promised you. I really can't thank",
        "<ce>              you enough. I hope the rest of your travels",
        "<ce>                           are safe for you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                     It's too bad about _giver_'s",
        "<ce>                  cousin. I hear it's a fatal ailment."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                        _cousin_ of ___cousin_",
        "<ce>                 died of Wizard Bane. I hear the plague",
        "<ce>                       might break out there now.",
        "                                     <--->",
        "<ce>                      _giver_ is overwrought with",
        "<ce>                    grief. %G3 cousin in ___cousin_",
        "<ce>                             died recently."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                 Did you hear? There's been a miracle",
        "<ce>                          cure in ___cousin_!",
        "                                     <--->",
        "<ce>                      _giver_ has donated a large",
        "<ce>                       sum of gold to the temple.",
        "<ce>               I hear %g3 cousin was cured miraculously.",
        "                                     <--->",
        "<ce>                  Aren't you the %ra that cured that",
        "<ce>                       poor person in ___cousin_?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  Bless you, %pcf. I will never forget",
        "<ce>                    what you did for _cousin_ and I.",
        "<ce>                    %G has fully recovered from the",
        "<ce>                              Wizard Bane."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   %pcn! You foul the very air with",
        "<ce>                  your breath. My cousin died because",
        "<ce>                         of you. Out! Out! Out!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _giver_ of ___giver_ has",
        " paid me to heal %g3 cousin,",
        " _cousin_ of ___cousin_.",
        " %G will most likely die in =questtime_ days.",
        " I will receive another _gold2_ gold when I",
        " have saved %g2."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have seen _cousin_. %G3 condition",
        " is even worse than _giver_ said.",
        " _cousin_ says that _healer_ in",
        " ___healer_ might have a cure."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>               I heard about %g3 disease. So far none of",
        "<ce>                  the local healers has found a cure.",
        "                                     <--->",
        "<ce>                I did hear something of %g2. Something",
        "<ce>             about a mysterious, fatal illness. Very sad.",
        "                                     <--->",
        "<ce>              Yes, I know the story. Sounds like Wizard",
        "<ce>                              Bane to me.",
        "                                     <--->",
        "<ce>                No one knows what's wrong with %g2, but",
        "<ce>                   they say %g has only days to live.",
        "                                     <--->",
        "<ce>             A most unfortunate case.  No one knows what's",
        "<ce>             wrong with %g2. You might try a healer named",
        "<ce>                    _healer_, who is said to have an",
        "<ce>              encyclopedic knowledge of obscure diseases.",
        "                                     <--->",
        "<ce>               Oh, yes, the one with the wasting fever."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                   Hello there. Yes, I have heard of",
        "<ce>                     _cousin_ of ___cousin_ and %g3",
        "<ce>               problem. Wizard Bane, it is. I should know.",
        "<ce>             Anyway, I do have a special Talisman that will",
        "<ce>               cure it. It can only be used once, though.",
        "<ce>                 I'll sell it to you for 20 gold. Here",
        "<ce>                     you go. Thank you very much."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                   Hello there. Yes, I have heard of",
        "<ce>                     _cousin_ of ___cousin_ and %g3",
        "<ce>               problem. Wizard Bane, it is. I should know.",
        "<ce>             Anyway, I do have a special Talisman that will",
        "<ce>               cure it. It can only be used once, though.",
        "<ce>             I'd sell it to you for 20 gold, but you don't",
        "<ce>                   seem to have enough to pay for it."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " I have bought a Talisman from _healer_ of",
        " ___healer_ that cures Wizard Bane, the",
        " disease that is afflicting _cousin_."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>            You use the Talisman and it magically vanishes."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>              I feel so weak. I don't know what is wrong",
        "<ce>                with me. My cousin _giver_ sent you to",
        "<ce>               help me? Oh, thank you, thank you! I have",
        "<ce>                 just heard of a healer named _healer_",
        "<ce>                     in ___healer_ who may be able",
        "<ce>                to help me. Please go to %g2 and bring",
        "<ce>                  me the cure before it is too late!"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                   They say _healer_ specializes in",
        "<ce>                       the most obscure diseases.",
        "                                     <--->",
        "<ce>              _healer_? Lives in ___healer_, I believe."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>             _healer_'s the best healer around, they say.",
        "<ce>                     You'll find %g2 in ___healer_.",
        "                                     <--->",
        "<ce>                 I've heard of _healer_ of ___healer_.",
        "<ce>    %G has quite a reputation for healing the most difficult cases."
      ]
    }
  ],
  "order": [
    "cast:_gold1_",
    "cast:_gold2_",
    "task:0",
    "cast:_giver_",
    "cast:_cousin_",
    "cast:_healer_",
    "cast:_questtime_",
    "task:1",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12"
  ]
};
