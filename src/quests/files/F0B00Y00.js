// Translated from vendor/dfu-quests/Quests/F0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "F0B00Y00",
  "title": "Desired Artwork",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/F0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "collect",
        "text": "Collect the icon from _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "bring",
        "text": "Bring the icon to _questgiver_ at the House of Dibella in ___questgiver_",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_qgclicked_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The House of Dibella has its icon. Forgery or not, it is very pretty.",
        "on": {
          "task": "_qgclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The icon never reached the House of Dibella.",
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
    "_reward_": {
      "item": "gold"
    },
    "_item_": {
      "item": "scarab anyInfo 1013"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_contact_": {
      "person": "group Innkeeper remote anyInfo 1011"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 1 4"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1030 step 0 "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _contact_ ",
        "get item _item_ ",
        "say 1010 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "toting _item_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclick2_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclick2_ and not _qgclicked_",
        "say 1003",
        "clear _clearclick_ _qgclick2_"
      ]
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
        "when _npcclicked_ and _1stparton_ ",
        "make _item_ permanent "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                One of the more important functions of",
        "<ce>                the House of Dibella is the preservation",
        "<ce>                 of great works of art. We have scouts",
        "<ce>                 all over Tamriel who look for rare and",
        "<ce>                 beautiful pieces. Are you available to",
        "<ce>                  retrieve one such masterpiece? It is",
        "<ce>                 not far from here, and we will gladly",
        "<ce>                  pay you _reward_ gold pieces for it.",
        "                                     <--->",
        "<ce>                  In over four thousand years of high",
        "<ce>                 civilization in Tamriel, the House of",
        "<ce>                 Dibella has worked tirelessly to save",
        "<ce>                 and preserve objects of antiquity and",
        "<ce>                  artistry from ruin at the avaricious",
        "<ce>                   and uncouth hands of time. We have",
        "<ce>                  developed a sophisticated network of",
        "<ce>                 archaeologists, dealers, and couriers",
        "<ce>                   who are goodly paid to procure art",
        "<ce>                   for the house. Would you assist in",
        "<ce>                       one such enterprise, %pcf?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     Alas, it saddens me that time",
        "<ce>                     is considered too precious to",
        "<ce>                       spend on that most rare of",
        "<ce>                      all pleasures, true beauty."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Oh marvelous. Now, the procurer of this",
        "<ce>                particular work is a rather funny little",
        "<ce>                            =contact_ named",
        "<ce>                           _contact_. What %g",
        "<ce>                  has found is apparently so rare and",
        "<ce>                  wondrous, %g fears bandits will rob",
        "<ce>                   %g2 before %g gets to our House. I",
        "<ce>                  do not know how dangerous it is, but",
        "<ce>                     if you would go to __contact_",
        "<ce>                         in ___contact_ and get",
        "<ce>                 the artifact from %g2, I would be most",
        "<ce>                 appreciative. Time is of the essence,",
        "<ce>                  for %g says that %g will abandon the",
        "<ce>                  artifact if someone is not there to",
        "<ce>               take it in =1stparton_ days. Meanwhilst, I",
        "<ce>             will expect you back here in =1stparton_ days.",
        "<ce>                     Fare thee well and may Dibella",
        "<ce>                           lighten thy load."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       Hello, %pcf. You haven't",
        "<ce>                      forgotten about the artifact",
        "<ce>                        in __contact_, have you?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>            It's beautiful! See how the symmetrical lines,",
        "<ce>              the stylized figures, the delicate folds and",
        "<ce>                   ornamentation... Oh, %pcf, what a",
        "<ce>               gift you've given us with this icon. Your",
        "<ce>           _reward_ gold pieces is certainly the least we can",
        "<ce>                       offer. Dibella bless you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That quivering =contact_ is really annoying with %g3 conspiracy theories.",
        "<--->",
        "I wonder if that =contact_ actually has something worth stealing or not."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The House of Dibella acts as if losing that icon were the end of the world.",
        "<--->",
        "The House is so trusting, no wonder that %ra mercenary took advantage of them."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "After all those rumors, I hear that icon was just a forgery anyhow.",
        "<--->",
        "Wonder whether the House of Dibella is going to show the icon or just store it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What can I do for the %ra who brought us the lovely icon?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "When you failed art, you failed the House, %pcf. Begone!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                 By Dibella, I've been a nervous wreck",
        "<ce>                 waitin' for you to show up. Here's the",
        "<ce>                icon -- I'm glad to be rid of it. I can",
        "<ce>                   feel every cutthroat's eyes on it.",
        "<ce>                You better get back to the House before",
        "<ce>                    they think you ran off with it."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_contact_ is a common archaeologist-adventurer who works for the House of Dibella.",
        "<--->",
        "That =contact_ over in __contact_? Just some kind of thief or mercenary."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "It's a fake, I bet. But the House probably won't know the difference.",
        "<--->",
        "A forgery, in all probability. But very pretty, nevertheless."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The House of Dibella has hired",
        " me to meet with an archaeologist",
        " who has uncovered an icon for them, pay for it,",
        " and bring the icon back to the House. This",
        " _contact_ is in __contact_",
        " in ___contact_. I need to have",
        " the icon back to _questgiver_",
        " in ___questgiver_ in =1stparton_ days."
      ]
    }
  ]
};
