// Translated from vendor/dfu-quests/Quests/S0000011.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000011",
  "title": "Barenziah's Book",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000011.txt",
  "sheet": {
    "objectives": [
      {
        "id": "invite",
        "text": "Answer Queen Barenziah's letter at Castle Wayrest",
        "open": {
          "task": "_S.11_"
        },
        "done": {
          "task": "_S.12_"
        }
      },
      {
        "id": "orsinium",
        "text": "Find the lost chapter of Queen Barenziah's biography in the dungeons of Orsinium",
        "open": {
          "step": 0
        },
        "done": {
          "all": [
            {
              "task": "_S.04_"
            },
            {
              "not": {
                "task": "_S.01_"
              }
            }
          ]
        },
        "fail": {
          "task": "_S.01_"
        },
        "mark": "_orsinium_"
      },
      {
        "id": "barrow",
        "text": "Take the chapter back from the Necromancers in Scourg Barrow, in the Dragontail Mountains",
        "open": {
          "task": "_S.09_"
        },
        "done": {
          "task": "_S.04_"
        },
        "mark": "_scourgbarrow_"
      },
      {
        "id": "barenziah",
        "text": "Bring the chapter to Queen Barenziah at Castle Wayrest",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.08_"
        },
        "fail": {
          "task": "_S.15_"
        }
      },
      {
        "id": "gortwog",
        "text": "Or bring the chapter to Gortwog in Orsinium, as he asked",
        "optional": true,
        "open": {
          "all": [
            {
              "task": "_S.09_"
            },
            {
              "task": "_S.04_"
            }
          ]
        },
        "done": {
          "task": "_S.15_"
        },
        "fail": {
          "task": "_S.08_"
        }
      }
    ],
    "success": "barenziah",
    "outcomes": [
      {
        "id": "barenziah",
        "text": "Queen Barenziah has her chapter, and warned you that Gortwog is after the Totem of Tiber Septim.",
        "on": {
          "task": "_S.08_"
        },
        "pay": "standard"
      },
      {
        "id": "gortwog",
        "text": "Gortwog has the chapter of Barenziah's book, and the Queen of Wayrest will not soon forgive you.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You turned down Queen Barenziah.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The lost chapter of Barenziah's biography was never recovered.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_jewelry_": {
      "item": "trinket"
    },
    "_gortwog_": {
      "person": "face 84 named Gortwog atHome"
    },
    "_orsinium_": {
      "place": "permanent OrsiniumCastle4"
    },
    "_scourgbarrow_": {
      "place": "permanent ScourgBarrow2"
    },
    "_S.01_": {
      "clock": "6.00:01 0 flag 1 range 0 1"
    },
    "_S.11_": {
      "clock": "7.00:00 10.00:00"
    },
    "_S.18_": {
      "clock": "150.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": "Item Chapter6 letter used 1015",
      "do": []
    },
    {
      "head": "Item letter40 letter used 1016",
      "do": []
    },
    {
      "head": "Person Barenziah named Queen_Barenziah atHome",
      "do": []
    },
    {
      "head": "Person KingOfWorms3 face 100 named King_of_Worms atHome",
      "do": []
    },
    {
      "head": null,
      "do": [
        "add Barenziah as questor ",
        "add _gortwog_ as questor "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "toting Chapter6 and Barenziah clicked ",
        "say 1014 ",
        "give pc _reward_ ",
        "start task _S.19_ ",
        "change repute with Barenziah by +10 "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc Barenziah "
      ]
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when repute with Queen_Barenziah is at least 15 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _S.01_ and not _S.04_ ",
        "place item Chapter6 at _scourgbarrow_ marker 5",
        "say 1061 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked item Chapter6 ",
        "stop timer _S.01_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _S.08_ or _S.15_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "place item Chapter6 at _orsinium_ marker 2",
        "start timer _S.01_ ",
        "log 1010 step 0 ",
        "reveal _orsinium_ in province 26 at 146892 ",
        "say AcceptQuest "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say RefuseQuest ",
        "end quest "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "log 1060 step 1 ",
        "reveal _scourgbarrow_ in province 1 at 450958 ",
        "say 1052 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "say 1051 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "start timer _S.18_ ",
        "give pc letter40 notify 1017 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.00_ and _S.11_ ",
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "until _S.12_ performed:",
      "do": [
        "clear _S.00_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "toting Chapter6 and _gortwog_ clicked ",
        "get item _jewelry_ ",
        "say 1054 ",
        "make _jewelry_ permanent ",
        "change repute with Barenziah by -20 ",
        "change repute with _gortwog_ by +15 "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "clicked npc _gortwog_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.03_ and _S.13_ ",
        "prompt 1050 yes _S.09_ no _S.10_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.13_ and not _S.03_ ",
        "clear _S.13_ _clearclick_ "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _S.03_ and _S.05_ ",
        "change repute with KingOfWorms3 by -20 "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "BarenziahSatisfied _S.19_",
      "do": []
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _S.08_ or _S.15_ or _S.18_ ",
        "drop _gortwog_ as questor ",
        "drop Barenziah as questor "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when _S.08_ and _S.03_ ",
        "say 1020 ",
        "say 1030 "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "when _S.08_ and not _S.03_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "level 9 completed "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "when _S.02_ and _S.23_ ",
        "start timer _S.11_ "
      ]
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "when _S.15_ or _S.21_ or _S.22_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Thank you for responding to my letter,",
        "<ce>                      %pcf. It is very difficult",
        "<ce>                for a queen of a powerful nation, and a",
        "<ce>                queen whose home is far away, to trust",
        "<ce>                any mercenary. That is why when my dear",
        "<ce>                child Helseth told me about you, I was",
        "<ce>                 so quick to write. There is a rather",
        "<ce>                sensitive situation brewing, and I need",
        "<ce>                  someone I can trust to correct some",
        "<ce>              wayward revolutionaries. For _reward_ gold",
        "<ce>                pieces, will you perform such a service",
        "<ce>                    for me? I am prepared to reward",
        "<ce>                    you with information, as well."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 That is a pity, indeed. Prince Helseth",
        "<ce>                is usually correct in his assessment of",
        "<ce>                people, but it would appear that he is",
        "<ce>                         wrong in this matter."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>         I am glad to hear it. Some years ago, a disgruntled,",
        "<ce>             and possibly deranged, scribe of mine wrote a",
        "<ce>            biography of me which my worst enemy would call",
        "<ce>            cruel and defamatory. Because the book was also",
        "<ce>             excessively critical of the Empire and Septim",
        "<ce>           Imperial family, it was widely suppressed and its",
        "<ce>            author executed. Unfortunately, chapters of the",
        "<ce>          book resurface from time to time. I have reason to",
        "<ce>          believe one chapter of the book has been purchased",
        "<ce>            by the orcs of Orsinium, who are attempting to",
        "<ce>         publish it. I need it removed from their stronghold,",
        "<ce>           also named Orsinium. Time is of the essence. I'm",
        "<ce>         sure Gortwog will not wait long. Once the chapter is",
        "<ce>           safe, we will talk further about your ambitions."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  I need that book chapter before we",
        "<ce>                          talk, my dear %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         Very well done, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Queen Barenziah is supposedly in a bad mood. You can never tell, though.",
        "<--->",
        "A book's coming out with the real story about the former Queen of Mournhold."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Necromancers supposedly have something they're blackmailing Barenziah with.",
        "<--->",
        "Queen Barenziah's men are searching for someone called the King of Worms."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That book about Queen Barenziah apparently never made it as far as the presses.",
        "<--->",
        "Queen Barenziah has been singing the praises of some %ra adventurer she hired."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": []
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": []
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Queen Barenziah has hired",
        " me to find a chapter of a libelous book about her",
        " that has been circulating around the Bay. She",
        " believes it to be in the dungeons of Orsinium,",
        " home of the orc warlord Gortwog."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                        Prince Helseth did not",
        "<ce>                 exaggerate your virtues. Here is the",
        "<ce>                   _reward_ gold pieces I promised.",
        "<ce>                                    "
      ]
    },
    {
      "id": 1015,
      "lines": [
        "Chapter 6",
        " ",
        " \"You dance on the edge of a volcano, child,\" Drelliane",
        " scolded, as Barenziah admired the emerald ring her lover",
        " had given her to celebrate their one-month anniversary.",
        " ",
        " \"How so? We make one another happy. We harm no one.",
        " Symmachus bade me to be discriminate and discreet. Who",
        " better could I choose? And we've been most discreet. He",
        " treats me as a daughter in public.\" Tiber Septim's",
        " nightly visits were made through a secret passage.",
        " ",
        " \"He slavers over you like a dog his dinner. Have you not",
        " noticed the coolness of the Empress and her son toward you?\"",
        " ",
        " Barenziah shrugged. Even before she and Septim had",
        " become lovers she'd had no more from his family than bare",
        " civility. Threadbare civility. \"What's it matter? It is Tiber",
        " who holds power.\"",
        " ",
        " \"It is his son who holds the future. Do not hold his mother",
        " up to public scorn, I beg you.\"",
        " ",
        " \"Can I help it if that dry stick of a woman cannot hold her",
        " husband's interest even in conversation at dinner?\"",
        " ",
        " \"Have less to say in public. That is all I ask. She matters",
        " little, save that her children love her, and you do not",
        " want them as enemies. Tiber Septim has not long to live. I",
        " mean,\" Drelliane amended quickly, at Barenziah's scowl,",
        " \"Humans are all short-lived. Temporary, as we elves say.",
        " They come and go as the seasons do, but the families of the",
        " powerful live on for a time. You must be a family friend if",
        " you would see lasting profit from your relationship. Ah,",
        " how can I make you truly see, you who are so young, and",
        " human-bred as well! If you take care, you and Mournhold are",
        " like to live to see the fall of Septim's dynasty, if indeed",
        " he has founded one, as you have seen its rise. It is the way",
        " of human history. They ebb and flow like the tides. Their",
        " cities and even their empires bloom like spring flowers,",
        " only to wither and die in the summer sun.\"",
        " ",
        " Barenziah just laughed. She knew that rumors abounded about",
        " her and Tiber Septim. She enjoyed the attention for all save",
        " the Empress and her son seemed captivated by her. Bards sang",
        " of her dark beauty and her charming ways. She was in fashion",
        " and in love and if it was temporary, well, what was not? She",
        " was happy for the first time she could remember, each day",
        " filled with joy and pleasure, and the nights yet better.",
        " ",
        " \"What is wrong with me?\" Barenziah lamented. \"Look, not one",
        " of my skirts fit. What's become of my waist? Am I getting",
        " fat?\" Barenziah regarded her thin arms and legs and her",
        " undeniably-thickened waist in the mirror with displeasure.",
        " ",
        " Drelliane shrugged. \"You appear to be with child, young as",
        " you are. Constant pairing with a human has brought you early",
        " to fertility. I see no choice but for you to speak with him",
        " about it. You are in his power. It would be best, I think,",
        " for you to go directly to Mournhold if he will agree, and",
        " bear the child there.\"",
        " ",
        " \"Alone?\" Barenziah placed her hands on her swollen belly,",
        " tears forming in her eyes. Everything in her yearned to",
        " share the fruit of her love with her lover. \"He'll ne'er",
        " agree to that. He won't be parted from me now. You'll see.\"",
        " ",
        " Drelliane shook her gray head. Although she said no more,",
        " a look of sympathy and sorrow had replaced her usual cool",
        " scorn. That night Barenziah told Tiber Septim of it when he",
        " came to her.",
        " ",
        " \"With child?\" He looked shocked. Stunned. \"You're sure of",
        " it? I was told elves do not bear so young.\"",
        " ",
        " Barenziah smiled uneasily, \"How can I be sure? I've never -- \"",
        " ",
        " \"I'll fetch my healer.\"",
        " ",
        " The healer, a high elf of middle years, confirmed that",
        " Barenziah was indeed pregnant and that such a thing had",
        " never before been known to happen. It was a testimony to",
        " His Excellency's potency, the healer said sycophantically.",
        " Tiber Septim snarled at him. \"This must not be,\" he said.",
        " \"Undo it.\" ",
        " ",
        " \"Sire,\" the healer gaped at him. \"I cannot--\"",
        " ",
        " \"Of course you can,\" he snapped. \"I command you do so.\"",
        " ",
        " Barenziah, wide-eyed with sudden terror, sat up in the bed.",
        " \"No!\" she screamed. \"No! What are you saying?\"",
        " ",
        " \"My dear child,\" Tiber Septim sat down beside her with his",
        " winning smile. \"I'm so sorry. Truly. But this cannot be.",
        " Your child could be a threat to my son and his sons. I will",
        " put it no more plainly than that.\"",
        " ",
        " \"The child I bear is your child!\" she wailed.",
        " ",
        " \"No. It's but a possibility, a might be, not yet gifted",
        " with a soul or quickened into life. I will not have it so.\"",
        " He gave the healer another hard stare and the elf began to",
        " tremble.",
        " ",
        " \"It is her child. Children are few among elves. No woman",
        " conceives more than four and that is very rare. Two is the",
        " allotted number. Some bear none, some only one. If I take",
        " this one from her, she may not conceive again.\"",
        " ",
        " \"You told me she would not bear to me. I've little faith in",
        " your prognostications.\"",
        " ",
        " Barenziah scrambled naked from her bed, and ran for the door,",
        " not knowing where she was going, only that she could not",
        " stay. She never reached the door for blackness took her.",
        " ",
        " Barenziah awoke to pain and emptiness. Drelliane was there",
        " to soothe the pain and clean the blood that pooled under her",
        " legs, but there was nothing to fill the emptiness. Tiber",
        " Septim sent gifts and flowers, and came for short visits,",
        " always well-attended. Barenziah received these visits with",
        " pleasure, but he came no more at night nor did she wish for",
        " him. After a month, when she was physically recovered, it",
        " was announced that Symmachus had requested she come to",
        " Mournhold earlier than planned, and that she would leave",
        " forthwith. She was given a splendid retinue, a wardrobe",
        " befitting a queen and a ceremonial departure from the gates",
        " of Imperial City."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "                                  Castle Wayrest",
        " ",
        " Dear %pcn,",
        " ",
        " My beloved son has brought your name to my",
        " attention, and suggested that we might have some",
        " business to discuss. I understand that we have a",
        " mutual interest.",
        " Please visit me at Castle Wayrest at your",
        " earliest possible convenience.",
        " ",
        " Yours,",
        " ",
        "<ce>                               Barenziah",
        "<ce>                    Queen of the Kingdom of Wayrest"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>               A page wearing the colors and pale yellow",
        "<ce>            rose of Wayrest appears silently at your side.",
        "<ce>                He hands you a letter and disappears as",
        "<ce>                        quietly as he arrived."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>               Thank Boethiah you found it before those",
        "<ce>               horrible orcs could retrieve it again. I",
        "<ce>                heard all about them losing the chapter",
        "<ce>                  to the King of Worms. %god, what a",
        "<ce>                 crisis it would have been if they had",
        "<ce>                published it. Here is _reward_ gold for",
        "<ce>                            your services."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                      You may not know this, but",
        "<ce>                not only is Gortwog the holder of that",
        "<ce>               letter the Emperor lost some months ago,",
        "<ce>               but he is also contending for an ancient",
        "<ce>                relic called the Totem of Tiber Septim.",
        "<ce>                If that cannibal gets his warted hands",
        "<ce>                on the Totem, it could mean the end of",
        "<ce>                Wayrest, and possibly all civilization",
        "<ce>                on the Iliac Bay. We may need your able",
        "<ce>                         services again, %pcf."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                      Hello, %pcn. It would seem",
        "<ce>             that we have a mutual antagonist in the King",
        "<ce>             of Worms. I am Gortwog, King of the Orcs and",
        "<ce>             Lord of Orsinium. I am willing to give you a",
        "<ce>                  _jewelry_ if you would retrieve the",
        "<ce>            chapter of Barenziah's book from Scourg Barrow",
        "<ce>            in the Dragontail Mountains, where the King and",
        "<ce>                his Necromancers have taken it. Agreed?"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>             What a shame. Ah well, we'll hire some other",
        "<ce>                            mercenary, then."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                     Very good. Off with you, then."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>                        Here is your _jewelry_.",
        "<ce>              Nevermind what I will do with this chapter.",
        "<ce>            However, I would steer clear of Queen Barenziah",
        "<ce>                      for a while if I were you."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "%qdt:",
        " The orcish warlord, Gortwog of Orsinium,",
        " has hired me to continue the quest that",
        " the Queen of Wayrest began: finding the",
        " lost chapter of her biography. Rumor",
        " has it that it is in the Necromancers'",
        " stronghold, Scourg Barrow, in the",
        " Dragontail Mountains."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>           A misty shape forms in your mind. An orc shaman!",
        "<ce>             It gives way to a regal orc, wearing a crown.",
        " ",
        " \"The book you are looking for is no longer in",
        " Orsinium. The Necromancers have stolen it from us.",
        " If you are available, we are interested in pooling",
        " our resources against this mutual enemy.",
        " Please do not be so foolish as to assume that the",
        " orcs are your enemy, simply because we are orcs.",
        " If you are interested, come to me at Orsinium Hall",
        " in Orsinium.\"",
        " ",
        "<ce>          The face vanishes, leaving you with only a memory."
      ]
    }
  ],
  "order": [
    "cast:_reward_",
    "task:0",
    "task:1",
    "cast:_jewelry_",
    "task:2",
    "cast:_gortwog_",
    "task:3",
    "cast:_orsinium_",
    "cast:_scourgbarrow_",
    "cast:_S.01_",
    "cast:_S.11_",
    "cast:_S.18_",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22",
    "task:23",
    "task:24",
    "task:25",
    "task:26",
    "task:27",
    "task:28",
    "task:29",
    "task:30",
    "task:31"
  ]
};
