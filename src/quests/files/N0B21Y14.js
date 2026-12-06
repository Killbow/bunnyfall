// Translated from vendor/dfu-quests/Quests/N0B21Y14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B21Y14",
  "title": "Oracle",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B21Y14.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet the Acolyte at _temple_ in __temple_, as his letter asks",
        "done": {
          "task": "_S.00_"
        },
        "mark": "_temple_"
      },
      {
        "id": "noble",
        "text": "See that _noble_ of _noblehouse_ in __noblehouse_ goes into hiding before the prophecy comes true",
        "open": {
          "task": "_S.00_"
        },
        "done": {
          "any": [
            {
              "task": "_S.05_"
            },
            {
              "task": "_S.06_"
            }
          ]
        },
        "mark": "_noblehouse_"
      },
      {
        "id": "oracle",
        "text": "Find the Oracle in __oracletemple_ and escort her to _noble_",
        "optional": true,
        "open": {
          "task": "_S.00_"
        },
        "done": {
          "task": "_S.05_"
        },
        "mark": "_oracletemple_"
      },
      {
        "id": "rescue",
        "text": "Free _love_ from the kidnappers in ___mondung_, then return to _noble_",
        "optional": true,
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.06_"
        },
        "mark": "_mondung_"
      }
    ],
    "branches": [
      {
        "id": "persuade",
        "text": "Who will talk _noble_ into hiding: the Oracle, or the love _noble_ will not abandon?",
        "choices": [
          {
            "id": "oracle",
            "text": "Bring the Oracle to plead with _noble_",
            "sets": "_S.03_"
          },
          {
            "id": "rescue",
            "text": "Rescue _love_ from the kidnappers",
            "sets": "_S.07_"
          }
        ]
      }
    ],
    "success": "oracle",
    "outcomes": [
      {
        "id": "oracle",
        "text": "The Oracle talked _noble_ into hiding, and will commend you to the court of Sentinel.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "standard",
        "standing": {
          "The_Oracle": 3,
          "Court_of_Sentinel": 2
        }
      },
      {
        "id": "rescued",
        "text": "_love_ is free, and _noble_ has gone into hiding with the most trusted guards.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "greater"
      },
      {
        "id": "failed",
        "text": "The hour came, and the wind whispers that _noble_ is dead.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_oracleNote_": {
      "item": "letter used 1011"
    },
    "_oracleMsg_": {
      "item": "letter used 1024"
    },
    "_gold_": {
      "item": "gold"
    },
    "_oracle_": {
      "person": "face 251 named The_Oracle anyInfo 1013"
    },
    "_acolyte_": {
      "person": "face 5 named The_Acolyte anyInfo 1012"
    },
    "_noble_": {
      "person": "face 25 factiontype Province local"
    },
    "_thd_": {
      "person": "named Queen_Akorithi"
    },
    "_love_": {
      "person": "face 1 group Group_7.0"
    },
    "_giver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_temple_": {
      "place": "local temple"
    },
    "_noblehouse_": {
      "place": "local house2"
    },
    "_oracletemple_": {
      "place": "remote temple"
    },
    "_queston1_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_queston2_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _temple_ person _acolyte_ ",
        "dialog link for location _mondung_ person _thd_ ",
        "dialog link for location _noblehouse_ person _love_ ",
        "dialog link for person _noble_ ",
        "pick one of _S.02_ _S.01_ ",
        "_oracleNote_ used do _readletter_ ",
        "_oracleMsg_ used do _readletter_ ",
        "create npc at _noblehouse_ ",
        "place npc _oracle_ at _oracletemple_ ",
        "place npc _acolyte_ at _temple_ ",
        "place npc _noble_ at _noblehouse_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc _acolyte_ ",
        "add dialog for person _oracle_ ",
        "add dialog for location _noblehouse_ person _noble_ ",
        "log 1016 step 1 ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "start timer _queston1_ ",
        "get item _oracleNote_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "start timer _queston2_ ",
        "get item _oracleMsg_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _oracle_ ",
        "hide npc _oracle_ ",
        "say 1017 ",
        "add _oracle_ face "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _noble_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _S.04_ and _S.03_ ",
        "say 1018 ",
        "give pc nothing ",
        "change repute with _thd_ by +10 ",
        "end quest "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.04_ and _S.07_ ",
        "get item _gold_ ",
        "say 1019 ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "clicked npc _love_ ",
        "hide npc _love_ ",
        "say 1022 ",
        "add _love_ face "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.04_ and not _S.03_ and not _S.07_ ",
        "reveal _mondung_ ",
        "log 1021 step 2 ",
        "say 1020 ",
        "place npc _love_ at _mondung_ ",
        "clear _S.04_ "
      ]
    },
    {
      "head": "_npc1_ task:",
      "do": [
        "when _S.10_ and not _S.05_ and not _S.06_ ",
        "say 1023 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _queston1_ or _queston2_ "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _acolyte_ ",
        "log 1014 step 0 "
      ]
    },
    {
      "head": "_queston1_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_queston2_ task:",
      "do": [
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Are you %pcn?  The %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    Very well, forgive the mistake."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Ah, good.  I have a letter for you.",
        "<ce>                  Apparently more than simple chance",
        "<ce>                           brought you here."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  You are a credit to the guild, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_noble_ is certainly one of the greatest nobles in %reg.",
        "<--->",
        "If anything were to happen to _noble_, I shudder to think."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The stars last night spoke of calamity and death."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The stars last night spoke of a disaster narrowly averted.",
        "<--->",
        "The Acolyte passed through town recently. I wonder what he wanted."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "                     _temple_",
        "                      __temple_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "     Far have I come to speak with you on",
        " behalf of the Oracle, the wise woman of",
        " Hammerfell. The Archmagister of the Mages",
        " Guild has spoken highly of you as an",
        " honorable and talented caster of magicka.",
        " Please come meet with me as soon as",
        " possible; time is a circumscribed",
        " commodity.",
        "      Without your help, the Oracle's dark",
        " prophesy will come to pass in =queston1_ days,",
        " and all %reg will weep.",
        "      I must see you soon.",
        " ",
        "                     Yours cordially,",
        " ",
        " ",
        "                     The Acolyte"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "The Acolyte was said to be a nobleman before he became the Oracle's disciple.",
        "<--->",
        "The Acolyte does all of the Oracle's footwork. Understandable at her age.",
        "<--->",
        "The Acolyte used to be a nobleman, but he is devoted to serving the Oracle.",
        "<--->",
        "The Acolyte is that =acolyte_ down at _temple_.",
        "<--->",
        "The Acolyte has been the Oracle's servant for years, since he was very young.",
        "<--->",
        "When the Oracle gives the Acolyte his prophesy, he will leave her at last."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "The Oracle has no eyes but she is said to be the wisest woman in Tamriel.",
        "<--->",
        "The Oracle has traditionally been the counselor to the monarchs of Sentinel.",
        "<--->",
        "The Oracle advised King Camaron against warring with Daggerfall.",
        "<--->",
        "King Camaron didn't listen to the Oracle's advice against warring with Daggerfall.",
        "<--->",
        "The Oracle knew that Sentinel would lose the war with Daggerfall.",
        "<--->",
        "If Camaron of Sentinel had listened to the Oracle, he'd be alive today."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " I got a letter from The Acolyte ",
        " asking for a meeting.",
        " He is staying at _temple_",
        " in __temple_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                      Thank you for coming, %pcf.",
        "<ce>                The Oracle has foreseen the death of one",
        "<ce>                   of the great nobles of __temple_,",
        "<ce>                      the noble _noble_, and like",
        "<ce>               a pebble in a still pond, %g3 death will",
        "<ce>             lead to great calamity for %reg. I have tried",
        "<ce>               speaking with %g2, but I am not permitted",
        "<ce>                 to enter %g3 company in _noblehouse_.",
        "<ce>              My mistress, the Oracle, intends to come to",
        "<ce>                      __temple_ to speak with %g3",
        "<ce>                Grace, and I last heard that she was in",
        "<ce>                  __oracletemple_. I am not familiar",
        "<ce>               with these parts, so I don't know how far",
        "<ce>                away that is. I need you to either talk",
        "<ce>              to _noble_ and convince %g2 to protect %g2-",
        "<ce>                self, or find the Oracle somewhere near",
        "<ce>               __oracletemple_ and bring her to see %g2.",
        "<ce>       There is precious little time. Please, I beg thee, hurry."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " The Acolyte told me that",
        " he is attempting to convince",
        " _noble_ to leave _noblehouse_",
        " lest %g die, and by dying, bring",
        " calamity to all %reg. I have been",
        " asked either to speak with _noble_",
        " myself or go to __oracletemple_",
        " to escort the Oracle, the Acolyte's",
        " mistress, here. She might be able to",
        " convince _noble_, but, then again,",
        " so might I."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                         You are %pcn, the %ra",
        "<ce>                    my Acolyte sent to escort me to",
        "<ce>                          _noble_. I gave my",
        "<ce>                 eyes to the gods, you see, and I saw",
        "<ce>                your approach through their eyes. Now,",
        "<ce>                    let us hurry to _noblehouse_ in",
        "<ce>                    __noblehouse_ before _noble_'s",
        "<ce>                             fate is set."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                     The Oracle speaks to _noble_,",
        "<ce>               and her calm, persuasive tones work their",
        "<ce>                magic. It takes only a few moments for",
        "<ce>              %g2 to recognize the wisdom in her advice,",
        "<ce>               and %g agrees to go into hiding for a few",
        "<ce>                    days for the good of %reg. The",
        "<ce>                Oracle thanks you for escorting her and",
        "<ce>               tells you that she will recommend you to",
        "<ce>                the court of Sentinel for your bravery",
        "<ce>                         and resourcefulness."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                      _noble_ and _love_ embrace,",
        "<ce>                 and then %g pleads that, for the good",
        "<ce>                   of all %reg, _noble_ must go into",
        "<ce>                 hiding with %g3 most trusted guards.",
        "<ce>                  At once, %g agrees, but not before",
        "<ce>                   giving you _gold_ gold pieces in",
        "<ce>                   gratitude for rescuing %g3 love."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>               As I told that blasted Acolyte, I am not",
        "<ce>               interested in hiding my head because some",
        "<ce>                mad old crone had a bad dream about me.",
        "<ce>               As it happens, I am waiting for some word",
        "<ce>                         about my love _love_,",
        "<ce>                who was kidnapped. I will listen to %g3",
        "<ce>               advice on this matter, but I will not go",
        "<ce>                into hiding while %g remains in danger.",
        "<ce>                 I should never have let %g2 go within",
        "<ce>                     a hundred feet of ___mondung_",
        "<ce>              without proper escort, but I will certainly",
        "<ce>                not abandon my love now. There is your",
        "<ce>                             answer, %pct."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " _noble_ refuses to go",
        " into hiding until %g knows",
        " that %g3 love, _love_,",
        " has been freed from %g3 kidnappers. If",
        " I rescued %g2 from ___mondung_,",
        " _noble_ might listen",
        " to reason."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                       You've come from _noble_",
        "<ce>                    to rescue me? %oth, let us make",
        "<ce>                  haste then. I've had a terrible --",
        "<ce>              and, I fear, prophetic -- dream about %g2."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                     It is too late. The hour has",
        "<ce>                    come when fate has won the war",
        "<ce>                   with human will. The wind itself",
        "<ce>                           whispers _noble_",
        "<ce>                          is dead. %reg will",
        "<ce>                               tremble."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "                    _temple_",
        "                     __temple_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "     It is imperative that I speak with you",
        " as soon as possible. I represent the Oracle",
        " of Hammerfell. For the next several days I",
        " will be staying at _temple_.",
        " There are but =queston2_ days before the future",
        " is irrevocably set, so I must see you soon.",
        "     This matter is grave indeed. Please do",
        " not fail to meet me.",
        " ",
        " ",
        " ",
        "                   The Acolyte"
      ]
    }
  ]
};
