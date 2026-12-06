// Translated from vendor/dfu-quests/Quests/S0000021.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000021",
  "title": "Lich's Soul",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000021.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer the King of Worms' summons at Scourg Barrow",
        "open": {
          "task": "_S.15_"
        },
        "done": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "step": 0
            },
            {
              "task": "_no_"
            }
          ]
        }
      },
      {
        "id": "lich",
        "text": "Destroy the lich Prince Karolis in the depths of Castle Sentinel, with the _scarab_ in your pack",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.08_"
        },
        "mark": "_sentinel_"
      },
      {
        "id": "return",
        "text": "Bring the trapped soul to the King of Worms",
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_givereward_"
        }
      }
    ],
    "success": "soul",
    "outcomes": [
      {
        "id": "soul",
        "text": "The King of Worms has Prince Karolis's soul, and told you the Underking is Zurin Arctus, Tiber Septim's betrayed Battlemage.",
        "on": {
          "task": "_givereward_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You refused the King of Worms.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "Prince Karolis's soul was never brought to the King of Worms.",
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
    "_scarab_": {
      "item": "scarab used 1012"
    },
    "_magicitem_": {
      "item": "magic_item"
    },
    "_kingoworms_": {
      "person": "named King_of_Worms atHome"
    },
    "_lichface_": {
      "person": "face 169 named Lord_Darkworth"
    },
    "_fakekow_": {
      "person": "face 1 named King_of_Worms"
    },
    "_sentinel_": {
      "place": "permanent SentinelCastle"
    },
    "_zombie_": {
      "foe": "is Zombie"
    },
    "_lich_": {
      "foe": "is Lich"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for item _magicitem_ ",
        "dialog link for item _scarab_ ",
        "repute with _kingoworms_ exceeds 0 do _S.01_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "level 7 completed "
      ]
    },
    {
      "head": "variable _S.01_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _kingoworms_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _S.02_ and _S.15_ ",
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "until _killmon_ performed:",
      "do": [
        "clear _S.02_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "log 1010 step 0 ",
        "get item _scarab_ ",
        "say AcceptQuest ",
        "place foe _lich_ at _sentinel_ marker 0"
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
      "head": "_S.06_ task:",
      "do": [
        "when _S.00_ and _S.01_ ",
        "send _zombie_ every 1410 minutes with 100% success "
      ]
    },
    {
      "head": "until _S.06_ performed:",
      "do": [
        "mute npc _kingoworms_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _zombie_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "killed 1 _lich_ ",
        "setvar _killmon_",
        "add _lichface_ face "
      ]
    },
    {
      "head": "variable _killmon_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.02_ and _killmon_"
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when not _S.08_ and _S.10_ ",
        "get item _scarab_ "
      ]
    },
    {
      "head": "_givereward_ task:",
      "do": [
        "when _S.10_ and _S.08_ ",
        "give pc _magicitem_ ",
        "start task _S.14_ ",
        "drop _lichface_ face ",
        "change repute with _kingoworms_ by +15 ",
        "end quest "
      ]
    },
    {
      "head": "KingOfWormsGotTotem _S.13_",
      "do": []
    },
    {
      "head": "KingOfWormsSatisfied _S.14_",
      "do": []
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "killed 1 _zombie_ ",
        "say 1011 ",
        "unset _S.06_ "
      ]
    },
    {
      "head": "variable _S.16_",
      "do": []
    },
    {
      "head": "variable _delay_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        %pcf, I am so glad you",
        "<ce>                answered my letter. I hope my messenger",
        "<ce>                   was gentle. You have been a loyal",
        "<ce>                servant in the past. Not as loyal as my",
        "<ce>                  living dead, but far more versatile.",
        "<ce>                 My need involves the lowest depths of",
        "<ce>                   Castle Sentinel, and the reward is",
        "<ce>               knowledge that only the dead can provide.",
        "<ce>                            Are you willing?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  You must have strong sentiments for",
        "<ce>                      Queen Akorithi. What a pity."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   How amusing. I am looking for the",
        "<ce>                 answer to a question. It doesn't exist",
        "<ce>                 among the living, but may exist among",
        "<ce>                 the dead. I want you to bring me back",
        "<ce>                 the ghost of Prince Karolis, the great",
        "<ce>                  grandfather of the late King Camaron",
        "<ce>                  of Sentinel. Karolis was a sorcerer",
        "<ce>                   of no mean skill. He is now a lich",
        "<ce>                   deep in the bowels of the Castle.",
        "<ce>                 I am giving you a special _scarab_. If",
        "<ce>                  it is close to him when you destroy",
        "<ce>                    his physical body, his soul will",
        "<ce>                  be trapped in the _scarab_. Bring it",
        "<ce>                   back to me, and I will tell you a",
        "<ce>                      tale few mortals have heard."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Well done, %pcf. I am sure the",
        "<ce>                prince will be most cooperative. Please",
        "<ce>                       accept this _magicitem_ as",
        "<ce>                a token of my appreciation. In addition,",
        "<ce>               I have decided that it is time for someone",
        "<ce>               outside of Tiber Septim's line to know the",
        "<ce>                truth about the Underking. As you know,",
        "<ce>             Tiber Septim was the first emperor of Tamriel.",
        "<ce>               Toward the end of his wars of conquest, he",
        "<ce>              betrayed his Battlemage, Zurin Arctus. When",
        "<ce>               Zurin died, his soul refused to leave his",
        "<ce>               body. Something to do with the mysterious",
        "<ce>               Numidium. Since that time Zurin Arctus has",
        "<ce>                       lived on as the Underking.",
        "<ce>                                    ",
        "<ce>                 The Underking and his agents have been",
        "<ce>                 a thorn in my side for centuries. Just",
        "<ce>               remember, should the Underking regain his",
        "<ce>                 mortal body, he would surely throw all",
        "<ce>                       of Tamriel into conflict."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The King of Worms has promised to tell",
        " me dark secrets if I fetch the spirit",
        " of a lich. Not just any lich, but the",
        " former Prince Karolis of Sentinel that",
        " haunts the dungeons of the royal castle.",
        " I must destroy his body while carrying",
        " a special _scarab_ that will trap Prince",
        " Karolis' soul."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>               Stitched into the zombie's decaying flesh",
        "<ce>                     you see the following message:",
        "<ce>                                    ",
        " %pcn,",
        " ",
        " It would be an honor to have you visit",
        " me in my demesne at your convenience.",
        " I have a small matter that you are",
        " ideally suited for. As always, my",
        " servants will test your mettle. Feel",
        " free to dispense with them. They can",
        " always be raised again.",
        " ",
        "<ce>                           The King of Worms,",
        "<ce>                        Master of Scourg Barrow"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>             The scarab given to you by the King of Worms."
      ]
    }
  ]
};
