// Translated from vendor/dfu-quests/Quests/S0000007.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000007",
  "title": "The Werebeast",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000007.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Put an end to the werewolf of Tristore Laboratory, in Betony",
        "open": {
          "step": 0
        },
        "done": {
          "any": [
            {
              "task": "_mondead_"
            },
            {
              "task": "_S.27_"
            }
          ]
        },
        "fail": {
          "clockDone": "_2mondung_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "barmaid",
        "text": "Find _barmaid_, named in the werewolf's diary, in ___barmaid_",
        "optional": true,
        "open": {
          "task": "_S.34_"
        },
        "done": {
          "task": "_S.08_"
        },
        "fail": {
          "clockDone": "_2ndparton_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "tame",
        "text": "Subdue the werewolf with the _relic_ instead of killing it",
        "optional": true,
        "open": {
          "any": [
            {
              "task": "_S.36_"
            },
            {
              "task": "_S.37_"
            }
          ]
        },
        "done": {
          "task": "_S.27_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "home",
        "text": "See _wereBrother_ safely to the witches who can tend him",
        "open": {
          "any": [
            {
              "task": "_S.29_"
            },
            {
              "task": "_mmap_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "task": "_S.32_"
            },
            {
              "task": "_S.43_"
            },
            {
              "task": "_delay_"
            }
          ]
        },
        "fail": {
          "clockDone": "_2ndparton_"
        }
      },
      {
        "id": "cyndassa",
        "text": "Tell Cyndassa at Castle Daggerfall that the werewolf is dead",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_S.05_"
        }
      }
    ],
    "success": "slain",
    "outcomes": [
      {
        "id": "slain",
        "text": "The werewolf was Cyndassa's own brother. He is dead, and she told you what she knew of the Emperor's letter.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "standard"
      },
      {
        "id": "cured",
        "text": "Cyndassa's brother lives on in the witches' care, and _barmaid_ told you what Cyndassa knew of the letter.",
        "on": {
          "any": [
            {
              "task": "_S.32_"
            },
            {
              "task": "_delay_"
            }
          ]
        },
        "pay": "none"
      },
      {
        "id": "refused",
        "text": "You turned down Cyndassa's bargain.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The werewolf of Tristore Laboratory still lives, and Cyndassa kept her secret.",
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
    "_letter_": {
      "item": "letter used 1018"
    },
    "_I.01_": {
      "item": "letter used 1017"
    },
    "_relic_": {
      "item": "magic_item used 1026"
    },
    "_cyndassa_": {
      "person": "named Cyndassa atHome anyInfo 1019"
    },
    "_barmaid_": {
      "person": "face 115 faction The_Daggerfall_Witches anyInfo 1020"
    },
    "_P.03_": {
      "person": "faction The_Sisters_of_the_Bluff female"
    },
    "_wereBrother_": {
      "person": "face 13 faction The_Mages_Guild anyInfo 1025 male"
    },
    "_P.05_": {
      "person": "named Br'itsa"
    },
    "_mondung_": {
      "place": "permanent Tristore_Laboratory4"
    },
    "_L.01_": {
      "place": "permanent Tristore_Laboratory2"
    },
    "_L.02_": {
      "place": "permanent Tristore_Laboratory1"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_npc2_": {
      "place": "local dungeon"
    },
    "_2mondung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_delay_": {
      "clock": "02:12 1.00:17"
    },
    "_S.27_": {
      "clock": "00:01 00:01"
    },
    "_S.32_": {
      "clock": "00:01 00:01"
    },
    "_brother_": {
      "foe": "is Werewolf"
    }
  },
  "stages": [
    {
      "head": "Person courtier face 89 faction Court_of_Daggerfall remote",
      "do": []
    },
    {
      "head": "Place glenmorilCoven permanent BluffCoven",
      "do": []
    },
    {
      "head": "Foe talisman is 2 Werewolf",
      "do": []
    },
    {
      "head": "Foe boar is Wereboar",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for person _wereBrother_ ",
        "dialog link for person _P.05_ ",
        "dialog link for item _relic_ ",
        "dialog link for person _barmaid_ ",
        "start timer _2mondung_ ",
        "prompt QuestorOffer yes yes no _no_ ",
        "repute with _P.05_ exceeds 4 do _S.11_ ",
        "repute with _P.03_ exceeds 4 do _S.11_ ",
        "repute with _barmaid_ exceeds 4 do _S.11_ ",
        "pc at glenmorilCoven set _S.30_ ",
        "pc at _mondung_ set _S.14_ ",
        "_I.01_ used do _S.34_ "
      ]
    },
    {
      "head": "_2mondung_ task:",
      "do": [
        "drop _cyndassa_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "when _2ndparton_ and _S.29_ ",
        "say 1035 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _2ndparton_ ",
        "drop _barmaid_ face ",
        "drop _wereBrother_ face ",
        "drop _cyndassa_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "drop _cyndassa_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _S.06_ and _mondead_ ",
        "give pc nothing ",
        "start quest 12 12 ",
        "start timer _delay_ ",
        "change repute with courtier by +10 ",
        "change repute with _cyndassa_ by +15 ",
        "end quest"
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _cyndassa_ "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _brother_ saying 1010 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _barmaid_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "place item _I.01_ at _L.02_ questmarker 0",
        "place item _letter_ at _L.01_ marker 0",
        "log 1023 step 0 ",
        "reveal _mondung_ in province 19 at 255132 ",
        "pick one of _S.13_ _S.12_ _S.13_ _S.12_ ",
        "say AcceptQuest ",
        "add _cyndassa_ as questor ",
        "place foe _brother_ at _mondung_ marker 1"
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
      "head": "variable _S.11_",
      "do": []
    },
    {
      "head": "variable _S.12_",
      "do": []
    },
    {
      "head": "variable _S.13_",
      "do": []
    },
    {
      "head": "variable _S.14_",
      "do": []
    },
    {
      "head": "variable _S.15_",
      "do": []
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _S.12_ and not _S.11_ "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "injured _brother_ ",
        "have _relic_ set _S.15_ "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _S.22_ and _S.17_ "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.15_ or _S.18_ "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _S.14_ and _S.16_ ",
        "place foe boar at _L.02_ marker 0"
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when _S.17_ and _S.16_ ",
        "cast Heal spell on _brother_ ",
        "cast Spider_Touch spell on _brother_ "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "when _S.14_ and _S.37_ ",
        "restore _barmaid_ ",
        "say 1036 ",
        "drop _barmaid_ face ",
        "place npc _barmaid_ at _mondung_ "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "when _S.19_ and not _mondead_ ",
        "cast Heal spell on _brother_ ",
        "have _relic_ set _S.25_ "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "when _S.18_ and _S.23_ and not _S.27_ ",
        "play sound spell_ball_lightning every 1 minutes 100 times "
      ]
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "play sound spell_ball_lightning every 1 minutes 100 times "
      ]
    },
    {
      "head": "_S.26_ task:",
      "do": [
        "when _S.19_ and not _mondead_ ",
        "start timer _S.27_ ",
        "restrain foe _brother_ "
      ]
    },
    {
      "head": "_S.27_ task:",
      "do": [
        "clear _S.25_ _S.23_ _S.24_ "
      ]
    },
    {
      "head": "_mmap_ task:",
      "do": [
        "when _S.27_ and not _S.37_ and not _mondead_ and _S.11_ and not _S.32_",
        "say 1024 ",
        "add _wereBrother_ face ",
        "place foe _brother_ at _npc2_",
        "place npc _barmaid_ at _tavern_",
        "clear _S.08_"
      ]
    },
    {
      "head": "_S.29_ task:",
      "do": [
        "when _S.27_ and not _S.37_ and not _mondead_ and not _S.11_",
        "log 1030 step 0 ",
        "log 1031 step 1 ",
        "reveal glenmorilCoven in province 17 at 191097 ",
        "give item _relic_ to _brother_ ",
        "hide npc _barmaid_",
        "say 1032 ",
        "say 1012 ",
        "say 1033 ",
        "add _wereBrother_ face ",
        "add _barmaid_ face ",
        "place foe _brother_ at _npc2_ "
      ]
    },
    {
      "head": "variable _S.30_",
      "do": []
    },
    {
      "head": "_S.31_ task:",
      "do": [
        "when _S.30_ and _S.29_ ",
        "start timer _S.32_ "
      ]
    },
    {
      "head": "_S.32_ task:",
      "do": [
        "start quest 12 12 ",
        "start timer _delay_ ",
        "stop timer _2ndparton_ ",
        "say 1034 ",
        "drop _barmaid_ face ",
        "drop _wereBrother_ face ",
        "change repute with courtier by +10 ",
        "change repute with _barmaid_ by +12 ",
        "change repute with _P.05_ by +15 "
      ]
    },
    {
      "head": "_S.33_ task:",
      "do": [
        "when _S.06_ and yes and not _mondead_ ",
        "say QuestFail "
      ]
    },
    {
      "head": "_S.34_ task:",
      "do": [
        "add dialog for person _barmaid_ ",
        "start timer _2ndparton_ ",
        "stop timer _2mondung_ ",
        "log 1016 step 1 ",
        "place npc _barmaid_ at _tavern_ "
      ]
    },
    {
      "head": "_S.35_ task:",
      "do": [
        "when _S.08_ and not _mondead_ and not _S.17_ ",
        "add dialog for person _wereBrother_ ",
        "add dialog for item _relic_ ",
        "say 1014 "
      ]
    },
    {
      "head": "_S.36_ task:",
      "do": [
        "when _S.08_ and not _mondead_ and not _S.17_ and _S.11_ ",
        {
          "raw": "location _tavern_ 100 27000 "
        },
        "log 1015 step 1 ",
        "get item _relic_"
      ]
    },
    {
      "head": "_S.37_ task:",
      "do": [
        "when _S.08_ and not _mondead_ and not _S.17_ and not _S.11_ ",
        "hide npc _barmaid_ ",
        "say 1029 ",
        "add _barmaid_ face "
      ]
    },
    {
      "head": "_S.38_ task:",
      "do": [
        "when _S.08_ and _mondead_ and _S.17_ and not _S.19_ ",
        "add dialog for person _wereBrother_ ",
        "say 1028 ",
        "change repute with _barmaid_ by -5 "
      ]
    },
    {
      "head": "_S.39_ task:",
      "do": [
        "when _S.08_ and _mondead_ ",
        "pick one of _S.41_ _S.41_ _S.40_ _S.41_ ",
        "change repute with _barmaid_ by -10 "
      ]
    },
    {
      "head": "_S.40_ task:",
      "do": [
        "say 1022 "
      ]
    },
    {
      "head": "_S.41_ task:",
      "do": [
        "create foe talisman every 5 minutes 10 times with 75% success ",
        "give item _relic_ to _brother_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_S.42_ task:",
      "do": [
        "when _S.08_ and not _mondead_ and _S.19_ and not _S.14_",
        "say 1011",
        "say 1012 ",
        "say 1013",
        "make _relic_ permanent ",
        "drop _wereBrother_ face "
      ]
    },
    {
      "head": "_S.43_ task:",
      "do": [
        "when _S.42_ ",
        "start quest 12 12 ",
        "start timer _delay_ ",
        "stop timer _2ndparton_ ",
        "change repute with _barmaid_ by +12 ",
        "change repute with _P.05_ by +15 ",
        "change repute with courtier by +10 "
      ]
    },
    {
      "head": "_S.44_ task:",
      "do": [
        "_relic_ used do _S.45_ "
      ]
    },
    {
      "head": "_S.45_ task:",
      "do": [
        "give item _relic_ to talisman ",
        "make pc ill with Caliron's_Curse saying 1027 ",
        "unset _S.06_ _S.33_ ",
        "unset _S.08_ _delay_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.06_ and not _mondead_",
        "clear _S.06_ _clearclick_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                 Hey, if I told you I could give you a",
        "<ce>                 bit of information, let's say, about",
        "<ce>                  that letter of milady, would you be",
        "<ce>                   interested there, %pcf? I thought",
        "<ce>                   so. Now, mind you, I ain't givin'",
        "<ce>                  it away. Before I scratch yer back,",
        "<ce>                     you gotta scratch mine. Deal?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Of course not. You only do work for",
        "<ce>                  the likes of kings, don't ya? Poor",
        "<ce>                 Cyndassa has to work for herself, is",
        "<ce>                     that it? Well, %oth, it suits",
        "<ce>                        me just fine, so there."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>             M'name is Cyndassa. Daggerfall. I'll tell you",
        "<ce>             everything I know, but I don't need to remind",
        "<ce>           you that there ain't no such thing as free info,",
        "<ce>                    do I, %pcn? I'm just a maid to",
        "<ce>            her highness, nothing but a fleck to the world,",
        "<ce>         and my needs ain't big. I need this werewolf done in.",
        "<ce>             I know just where it is -- some %god forsook",
        "<ce>               hole called Tristore Laboratory, off the",
        "<ce>                    coast over Betony way. I can't",
        "<ce>           tell you why, but it's important to me that that",
        "<ce>          werewolf gets put outta its misery. I'll wait here",
        "<ce>             for =2mondung_ days for you -- that oughta be",
        "<ce>                            plenty of time."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     You think I'm an idiot, %pcn?",
        "<ce>                  You think I don't know that loup is",
        "<ce>                             still alive?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>           It's dead then, is it? Poor thing. He used to be",
        "<ce>             my brother. If you ask me, he died long ago,",
        "<ce>            when he first got bit. He hated himself when he",
        "<ce>            became that beast. I wish there'd been another",
        "<ce>                           way to help him.",
        "<ce>                                    ",
        "<ce>             I promised I'd tell you about that letter yer",
        "<ce>            lookin for, didn't I now? Of course, I remember",
        "<ce>                   that letter, %pcf. It's not every",
        "<ce>              day that you gets a letter from the Emperor",
        "<ce>             himself, especially seein' as the King ain't",
        "<ce>            too fond of him. 'Fact, that's the only letter",
        "<ce>            I ever seen from him. I give it to her majesty,",
        "<ce>             and she's all excited and she rip it open and",
        "<ce>             says \"this isn't for me, this is addressed to",
        "<ce>            Mynisera.\" Then... boom! Her jaw fall open and",
        "<ce>              her eyes get real wide. She say she'll make",
        "<ce>            sure the Queen Mother gets it and that I don't",
        "<ce>                  have to worry myself none about it."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The werewolf of Tristore Laboratory has been terrifying Betony for weeks.",
        "<--->",
        "No one much cares about the werewolf of Tristore Laboratory except its neighbors.",
        "<--->",
        "Poor Aubk-i. Her maid's been spreading the wildest tales about her."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That werewolf moved on, out of Tristore Laboratory. Migratory beasts they are.",
        "<--->",
        "Didn't expect that loup to live in Tristore Laboratory for as long as it did.",
        "<--->",
        "Boy, those Shapeshifters sure put the kibosh on some %ra out yonder."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Some %ra adventurer chased the werewolf at Tristore Laboratory out of Betony.",
        "<--->",
        "The peasants who live around Tristore Laboratory are happy the loup is gone.",
        "<--->",
        "The Shapeshifters have some %ra to thank for saving one of their own."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                    The body of the werewolf begins",
        "<ce>                     to transform before your very",
        "<ce>                    eyes. In just a few minutes, it",
        "<ce>                   has become a young man who seems",
        "<ce>                    to bear a strong resemblance to",
        "<ce>                               Cyndassa."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                 %pcf, thanks ever so much for getting",
        "<ce>                 him out of that trap. I'll deal with",
        "<ce>             the Beldama myself to straighten things out."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       I well remember Cyndassa",
        "<ce>           blabbering on about the Queen's private affairs.",
        "<ce>              Amazing what a few drops of wine will do to",
        "<ce>                     loosen a young girl's tongue.",
        "<ce>               It isn't just every day a letter from the",
        "<ce>               Emperor is delivered, especially as, you",
        "<ce>              know, the Queen isn't all that fond of him.",
        "<ce>              Cyndassa said that letter was the only one",
        "<ce>               she'd ever seen from him, and was shocked",
        "<ce>               when the Queen gasped and exclaimed \"Why,",
        "<ce>            this isn't for me, it's addressed to Mynisera.\"",
        "<ce>             Poor Cyndassa.  She immediately thought that",
        "<ce>            she'd misunderstood the courier and given that",
        "<ce>            letter to the wrong noble.  She was so relieved",
        "<ce>             when Aubk-i didn't make a fuss and said she'd",
        "<ce>              make sure the Queen Mother got it promptly,",
        "<ce>                   and not to worry herself over it."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                  Oh, keep the _relic_, if you like."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                   Why %pcf, you've found part of my",
        "<ce>             old lover's diary. I'd recognize that writing",
        "<ce>             anywhere. Cyndassa, the filthy little whore,",
        "<ce>               had him infected by two different loups!",
        "<ce>                                    ",
        "<ce>                Curing such is beyond our means today.",
        "<ce>             The Beldama hopes through study to find one.",
        "<ce>            She can reverse the process for several weeks,",
        "<ce>             but no longer. Until now, we've seen no cases",
        "<ce>          survive the initial infection any longer than that.",
        "<ce>                                    ",
        "<ce>               If you can return with him to me, I have",
        "<ce>               some information that may be of some use",
        "<ce>                  to you. Take this special _relic_.",
        "<ce>                  It will tame the beast within him.",
        "<ce>                                    "
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " I've met up with _barmaid_,",
        " an old lover of Cyndassa's brother.",
        " She has some information for me",
        " if only I can return her ex-lover",
        " by using this _relic_ somehow. She'll",
        " be waiting at _tavern_ ",
        " over in __tavern_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " I've found a page from a diary of Cyndassa's",
        " brother suggesting she paid to turn him into",
        " a lycanthrope out of spite."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "You find a diary fragment, written in",
        "a scrawling hand.",
        " ",
        "\"...I cannot believe Cyndassa acted so",
        "spitefully, just because I broke up with",
        "her friend, _barmaid_. Well,",
        "I never much cared for visiting",
        "___barmaid_ either, and",
        "thought we parted amicably...",
        "But paying to turn me in to the",
        "Shapeshifters, I just don't get it.",
        "Cyndassa must be picking up bad",
        "ways from those rotten nobles at",
        "the Daggerfall Court.\""
      ]
    },
    {
      "id": 1018,
      "lines": [
        "You find a diary fragment, written in",
        "a clear hand.",
        " ",
        "\"...I have no memory of coming to this place.",
        "If I've been kidnapped, for what? We have no",
        "money, and Cyndassa is barely tolerated by the",
        "nobles at court. My last clear memory is of",
        "watching the moon rise over Castle Daggerfall...\""
      ]
    },
    {
      "id": 1019,
      "lines": [
        "Tsk. That Cyndassa is always up to something with her girlfriends.",
        "<--->",
        "Imagine that Queen Aubk-i lets her maid consort with ==barmaid_.",
        "<--->",
        "Unbelievable that Queen Aubk-i lets her maid consort with ==barmaid_.",
        "<--->",
        "Tut. That Cyndassa is always up to something with _barmaid_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "_wereBrother_ broke her heart, and now she's taken up whoring over in _tavern_.",
        "<--->",
        "Some young scamp broke her heart, and now she just sulks over at __tavern_.",
        "<--->",
        "She's always out plying her craft, if you know what I mean, in __tavern_.",
        "<--->",
        "Didn't she get Cyndassa to turn her brother into a werewolf after he jilted her?"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Keep away from me %ra, you filthy assassin!",
        "<--->",
        "Assassin! I'll feed you to the guards, %ra!",
        "<--->",
        "How dare you approach me, you filthy were-monger!",
        "<--->",
        "Take your filthy were-mongering hide out of my sight, %ra!"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "Keep away from me %ra! You're an idiot were-monger.",
        "<--->",
        "You fool! How could you fall for that simple maid's lies?",
        "<--->",
        "You foolish %ra. Don't tell me you fell for Cyndassa's lies!",
        "<--->",
        "I should set the 'shifters on your trail, %ra, after what you've done."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%qdt:",
        " Cyndassa, the serving maid of Queen Aubk-i",
        " of Daggerfall has sent me to slay a werewolf",
        " holed up at Tristore Laboratory in Betony,",
        " for some reason. She can only pay me in",
        " information, and has promised to reveal",
        " what she knows of the Emperor's letter.",
        " I have =2mondung_ days to do this deed."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>                    The body of the werewolf begins",
        "<ce>                     to transform before your very",
        "<ce>                 eyes. In a few moments, it has become",
        "<ce>                      a young man, _wereBrother_,",
        "<ce>                     lying in a coma at your feet.",
        "<ce>                        You gently pick him up."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "Now that Cyndassa's waiting at the Castle her whole family's put on airs.",
        "<--->",
        "Sibling rivalry's all the rage over in ___wereBrother_.",
        "<--->",
        "Tsk. The things youngsters will try to get attention."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "Property of the Shapeshifter's Guild."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "You feel a sickening jolt as the _relic_ vanishes."
      ]
    },
    {
      "id": 1028,
      "lines": [
        "<ce>                    Have you lost your mind, %pct?",
        "<ce>                 I was inclined to help you, but after",
        "<ce>                   your assault on _wereBrother_ ...",
        "<ce>                Slink along back to that whore Cyndassa,",
        "<ce>                why don't you? Worthless piece of %ra."
      ]
    },
    {
      "id": 1029,
      "lines": [
        "<ce>                  On second thought, %pct, why don't",
        "<ce>                   I just tag along?  I'll hold the",
        "<ce>                         _relic_, as it can be",
        "<ce>                         a bit tricky to use."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " _barmaid_ told me that Cyndassa",
        " delivered a letter intended for Mynisera",
        " to Queen Aubk-i, who promised to turn it",
        " over to the Queen mother right away."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "%qdt:",
        " I need to escort _barmaid_ and",
        " _wereBrother_ to the Coven",
        " on the Bluff in Daggerfall."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>         As the body of the werewolf slowly freezes in place,",
        "<ce>                  _barmaid_ speaks: \"Excellent, %pcf,",
        "<ce>           I will keep my promise to tell you what I know of",
        "<ce>                      that letter you're after.\""
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>              Now, if I might beg the favor of escorting",
        "<ce>                us to the Beldama of the Sisters of the",
        "<ce>                   Bluff. You'll find it on the map",
        "<ce>                        in Daggerfall province."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>                         %pcf, your service to",
        "<ce>                    the Coven has been invaluable.",
        "<ce>                     Please, feel free to call at",
        "<ce>                               any time."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                  _barmaid_ looks at you in disgust.",
        "<ce>                    \"Whadda you trying to do, %ra?",
        "<ce>                       Kidnap us?\" She picks up",
        "<ce>                           _wereBrother_ and",
        "<ce>                       disappears into thin air."
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce>                     _barmaid_ begins whispering:",
        "<ce>                    \"Ok %pcf, here's what we'll do.",
        "<ce>                   We'll split up, and make our way",
        "<ce>                        to __mondung_. Then",
        "<ce>                   while you distract him, I'll cast",
        "<ce>               the spell to tame the beast within him.\""
      ]
    }
  ],
  "order": [
    "cast:_letter_",
    "cast:_I.01_",
    "cast:_relic_",
    "cast:_cyndassa_",
    "task:0",
    "cast:_barmaid_",
    "cast:_P.03_",
    "cast:_wereBrother_",
    "cast:_P.05_",
    "cast:_mondung_",
    "cast:_L.01_",
    "cast:_L.02_",
    "cast:_tavern_",
    "cast:_npc2_",
    "task:1",
    "cast:_2mondung_",
    "cast:_2ndparton_",
    "cast:_delay_",
    "cast:_S.27_",
    "cast:_S.32_",
    "cast:_brother_",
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
    "task:31",
    "task:32",
    "task:33",
    "task:34",
    "task:35",
    "task:36",
    "task:37",
    "task:38",
    "task:39",
    "task:40",
    "task:41",
    "task:42",
    "task:43",
    "task:44",
    "task:45",
    "task:46",
    "task:47",
    "task:48",
    "task:49",
    "task:50",
    "task:51"
  ]
};
