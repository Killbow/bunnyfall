// Translated from vendor/dfu-quests/Quests/S0000017.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000017",
  "title": "Wayrest Painting",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000017.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer Queen Akorithi's summons at Castle Sentinel",
        "open": {
          "task": "_2letter_"
        },
        "done": {
          "task": "_S.04_"
        }
      },
      {
        "id": "painting",
        "text": "Find the painting hidden in the dungeons of Castle Wayrest",
        "open": {
          "step": 0
        },
        "done": {
          "any": [
            {
              "item": "_item_"
            },
            {
              "task": "_S.06_"
            }
          ]
        },
        "mark": "_wayrest_"
      },
      {
        "id": "deliver",
        "text": "Place the painting in Queen Akorithi's hands",
        "open": {
          "item": "_item_"
        },
        "done": {
          "task": "_S.06_"
        }
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "delivered",
        "text": "Queen Akorithi has the late King Lysandus's painting, and paid you as she promised.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You turned down Queen Akorithi.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The painting stayed hidden in Castle Wayrest.",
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
      "item": "letter used 1011"
    },
    "_item_": {
      "item": "Lysandus_death used 1013"
    },
    "_gold_": {
      "item": "gold"
    },
    "_Akorithi_": {
      "person": "named Queen_Akorithi atHome"
    },
    "_wayrest_": {
      "place": "permanent WayrestCastle"
    },
    "_2letter_": {
      "clock": "7.00:00 14.00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for item _item_ ",
        "start timer _2letter_ ",
        "add _Akorithi_ as questor "
      ]
    },
    {
      "head": "_2letter_ task:",
      "do": [
        "give pc _letter_ notify 1012 "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "_item_ used do _S.05_ ",
        "place item _item_ at _wayrest_ marker 0",
        "add dialog for item _item_ ",
        "log 1010 step 0 ",
        "say AcceptQuest "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say RefuseQuest ",
        "drop _Akorithi_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _Akorithi_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "when _S.03_ and _2letter_ ",
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.03_ and not _2letter_ ",
        "clear _S.03_ _clearclick_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "say 1015 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting _item_ and _Akorithi_ clicked ",
        "give pc _gold_ ",
        "start quest 10 10 ",
        "prompt 1020 yes _S.07_ no _S.08_ ",
        "drop _Akorithi_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "say 1022 ",
        "change repute with _Akorithi_ by +10 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "say 1021 ",
        "change repute with _Akorithi_ by +15 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      %pcn! Welcome to Sentinel.",
        "<ce>                  I trust you have had a comfortable",
        "<ce>                 stay so far. Let me get right to the",
        "<ce>                  point. My son, Prince Lhotun, says",
        "<ce>                 you are a well-respected and trusted",
        "<ce>                    %ra. I have need of your sort.",
        "<ce>                  I am willing to pay you _gold_ gold",
        "<ce>                   to infiltrate Castle Wayrest and",
        "<ce>                    recover an heirloom of the late",
        "<ce>                 King Lysandus for me. Will you do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Hmmm. I shall have to rethink your",
        "<ce>                        standing in this court."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   What bounty! There is an item, a",
        "<ce>                  painting, that is hidden somewhere",
        "<ce>                    within Castle Wayrest. I desire",
        "<ce>                  this item for reasons you need not",
        "<ce>                   worry about. Bring it to me and I",
        "<ce>                      will pay you _gold_ gold."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    Here is your _gold_ gold, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Queen Akorithi has set me to infiltrate",
        " Castle Wayrest. Somewhere in its",
        " dungeons is a painting that she",
        " desires. If I can place it in her hands,",
        " she will pay me _gold_ gold."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Dear %pcn,",
        " ",
        " Your presence in our court is desired",
        " before the end of the next season.",
        " Prince Lhotun has recommended you with",
        " high praise. I await your arrival.",
        " ",
        "<ce>                               Akorithi",
        "<ce>                           Queen of Sentinel"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>               A page girl bearing the crest of Sentinel",
        "<ce>                stiffly presents you a crisply-pressed",
        "<ce>              envelope. Ignoring your queries, she turns",
        "<ce>                            and walks away."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>               The longer you stare, the more the image",
        "<ce>                  in the painting seems to be moving.",
        "<ce>                You tear your eyes away before anything",
        "<ce>                        worse begins to happen."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                 The scene in the painting shifts and",
        "<ce>                twists. You can clearly see the inside",
        "<ce>                of a tent. Several men in the livery of",
        "<ce>                 Wayrest are intensely debating with a",
        "<ce>              man bearing the coat of arms of Daggerfall.",
        "<ce>                One of the Wayrest men slips behind the",
        "<ce>                  Daggerfall man, draws a dagger and",
        "<ce>                 casually slides it between his ribs.",
        "<ce>                 The image fades as the life ebbs from",
        "<ce>                               his body."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                 Did you attempt to use the painting?"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                     Excellent. Its properties are",
        "<ce>                 inappropriate for those not of royal",
        "<ce>                 blood. You have shown yourself to be",
        "<ce>                  not only loyal, but also obedient."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                        You presume much, %pcn.",
        "<ce>                  What you saw is not for the prying",
        "<ce>                    eyes of the masses. It concerns",
        "<ce>                 matters of royalty and will be dealt",
        "<ce>                           with by royalty."
      ]
    }
  ]
};
