// Translated from vendor/dfu-quests/Quests/S0000500.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000500",
  "title": "Lord K'avar Quest Part II",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000500.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet _contact1_ at _tavern_ in __tavern_, ____tavern_",
        "open": {
          "any": [
            {
              "step": 0
            },
            {
              "item": "_letter_"
            }
          ]
        },
        "done": {
          "task": "_S.02_"
        },
        "fail": {
          "clockDone": "_firsttimer_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "rescue",
        "text": "Free _traitor_ from the dungeons of Castle Sentinel before his execution",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.03_"
        },
        "fail": {
          "clockDone": "_executiondelay_"
        },
        "mark": "_sentinel_"
      },
      {
        "id": "safehouse",
        "text": "Take _traitor_ to _contact2_ at _safehouse_ in __safehouse_, ____safehouse_",
        "open": {
          "step": 2
        },
        "done": {
          "task": "_S.06_"
        },
        "fail": {
          "clockDone": "_escapetime_"
        },
        "mark": "_safehouse_"
      }
    ],
    "success": "freed",
    "outcomes": [
      {
        "id": "freed",
        "text": "_traitor_ is safe among his allies, and paid you what he could spare.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "standard"
      },
      {
        "id": "parted",
        "text": "_traitor_ escaped Sentinel, but parted from you on the road before the safehouse, and you went unpaid.",
        "on": {
          "task": "_escapetime_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "hanged",
        "text": "_traitor_ was hanged in Sentinel before anyone could free him.",
        "on": {
          "any": [
            {
              "task": "_S.08_"
            },
            {
              "task": "_S.08a_"
            }
          ]
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "_traitor_'s rescue never came.",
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
      "item": "letter used 1030"
    },
    "_gold_": {
      "item": "gold"
    },
    "_traitor_": {
      "person": "face 1 named Lord_K'avar"
    },
    "_contact1_": {
      "person": "face 15 group Banker female remote"
    },
    "_queen_": {
      "person": "named Queen_Akorithi atHome"
    },
    "_contact2_": {
      "person": "face 1 group Local_3.0 remote"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_sentinel_": {
      "place": "permanent SentinelCastle4"
    },
    "_safehouse_": {
      "place": "remote house4"
    },
    "_S.00_": {
      "clock": "31.06:00 93.18:00"
    },
    "_firsttimer_": {
      "clock": "7.00:00 14.00:00"
    },
    "_executiondelay_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_escapetime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guards_": {
      "foe": "is Spellsword"
    },
    "_F.01_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.00_ ",
        "have _letter_ set _goclock_"
      ]
    },
    {
      "head": "_goclock_ task:",
      "do": [
        "start timer _firsttimer_"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "_letter_ used do _readletter_ ",
        "give pc _letter_ notify 1070 ",
        "place foe _guards_ at _sentinel_ ",
        "place npc _contact1_ at _tavern_ ",
        "place npc _traitor_ at _sentinel_ "
      ]
    },
    {
      "head": "variable _executiondelay_",
      "do": []
    },
    {
      "head": "variable _firsttimer_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _contact1_ ",
        "log 1021 step 1 ",
        "say 1040 ",
        "start timer _executiondelay_ ",
        "stop timer _firsttimer_"
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _traitor_ ",
        "start timer _escapetime_ ",
        "log 1022 step 2 ",
        "hide npc _traitor_ ",
        "hide npc _contact1_ ",
        "say 1041 ",
        "add _traitor_ face ",
        "change repute with _queen_ by -20",
        "place npc _contact2_ at _safehouse_ ",
        "stop timer _executiondelay_"
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _guards_ ",
        "create foe _F.01_ every 2 minutes 5 times with 50% success ",
        "say 1050 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _contact2_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.03_ and _S.05_ ",
        "give pc _gold_ ",
        "drop _traitor_ face ",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _executiondelay_ and not _S.03_ ",
        "rumor mill 1060 ",
        "end quest "
      ]
    },
    {
      "head": "_S.08a_ task:",
      "do": [
        "when _firsttimer_ and not _S.03_ ",
        "rumor mill 1060 ",
        "end quest "
      ]
    },
    {
      "head": "_escapetime_ task:",
      "do": [
        "say 1051 ",
        "end quest "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "log 1020 step 0 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   %pcf, you saved my life when most",
        "<ce>                 of my supposed friends abandoned me.",
        "<ce>                  I am in your debt. My resources are",
        "<ce>               not what they once were, but accept this",
        "<ce>             _gold_ gold as a small token of my gratitude."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>   One of _queen_'s high lords was arrested for treason. His friends",
        "<ce>    are pleading for mercy, but the Queen has already scheduled his",
        "<ce>                            execution date."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce> They say that _traitor_ escaped from the dungeon of Castle Sentinel,",
        "<ce> right from under the noses of _queen_'s guards. She must be furious!"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have received a letter from one",
        " _contact1_, asking me to meet %g2",
        " at _tavern_ in __tavern_,",
        " ____tavern_, on some matter having",
        " to do with _traitor_ of Sentinel."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I met with _contact1_, who told",
        " me that _traitor_ languishes",
        " in the dungeons of Sentinel, with",
        " his execution scheduled in =executiondelay_",
        " days. _contact1_ begged me to",
        " rescue _traitor_ before it was",
        " too late."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " I have rescued _traitor_ from",
        " Castle Sentinel's dungeon, and",
        " am taking him to _safehouse_",
        " in __safehouse_, ____safehouse_,",
        " where we will meet an ally",
        " named _contact2_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Dear %pcn:",
        " ",
        " If you are a friend of _traitor_,",
        " please meet me at _tavern_ in",
        " __tavern_, ____tavern_, as soon as",
        " possible. This is a matter of life or death!",
        " Find me within =firsttimer_ days!",
        " ",
        "<ce>                              _contact1_"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                     %pcn? You are my last hope!",
        "<ce>                    _traitor_'s friends and allies",
        "<ce>                    have all proven faithless after",
        "<ce>                     he was arrested by the tyrant",
        "<ce>                     _queen_ on trumped-up charges",
        "<ce>                     of treason. He is now locked",
        "<ce>                       in the dungeons of Castle",
        "<ce>                     Sentinel, awaiting execution.",
        "<ce>                    Please, if you have any regard",
        "<ce>                 for the man, rescue him from certain",
        "<ce>                  death. He often spoke of your skill",
        "<ce>                 and bravery. I know you will help us.",
        "<ce>                  He has only =executiondelay_ days to live! Hurry!"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                    %oth, am I glad to see you. We",
        "<ce>                    must get out of here before the",
        "<ce>                 alarm is raised. I was just plotting",
        "<ce>                 my escape when you showed up, but no",
        "<ce>                   need for that now, eh? My strong",
        "<ce>                  right arm, that's what I've always",
        "<ce>                   called you. I promise, when I am",
        "<ce>                  King of Sentinel, you will be there",
        "<ce>                  at my side, the richest lord of the",
        "<ce>                    kingdom! Sounds good, eh? Once",
        "<ce>                  we're clear of pursuit, take me to",
        "<ce>                    __safehouse_ in ____safehouse_.",
        "<ce>                       I have a friend there at",
        "<ce>                     _safehouse_ who will help me",
        "<ce>                organize the conquest of Sentinel anew.",
        "<ce>                   Lead on, good %pcn, let us away!",
        "<ce>                   We have just =escapetime_ days to make the connection."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                      Raise the alarm! _traitor_",
        "<ce>                  is escaping! =guards_, come quick!"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                      _traitor_ clasps your hand,",
        "<ce>                          and says earnestly:",
        "<ce>                                    ",
        "<ce>                   \"I thank you for rescuing me from",
        "<ce>                    that black pit of despair, but",
        "<ce>               I will have to part ways with you here.\""
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>   Did you hear that _traitor_ of Sentinel was executed for treason?",
        "<ce>Apparently it was quite a spectacle -- they hanged him in the public square",
        "<ce>                     in front of _queen_'s Castle.",
        "                                     <--->",
        "<ce>   _traitor_ of Sentinel was hanged for treason. They say he pleaded",
        "<ce>             for his life quite shamefully before he died."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>                   A courier shouts at you to wait.",
        "<ce>                       \"%pcn, right? This letter",
        "<ce>                        is for you. Gotta go.\""
      ]
    }
  ]
};
