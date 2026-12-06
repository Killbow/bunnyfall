// Translated from vendor/foraging/Quests/FetchWood02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FetchWood02",
  "title": "Source a Supply of Firewood",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/FetchWood02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "gather",
        "text": "Gather four wood bundles. Chop them or come by them however you like.",
        "done": {
          "task": "_gotitem_"
        }
      },
      {
        "id": "deliver",
        "text": "Bring the four bundles to _questgiver_ at __questgiver_ in ___questgiver_ within =deadline_ days",
        "open": {
          "task": "_gotitem_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_questgiver_'s woodpile is stocked, four bundles deep.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The firewood never came, and _questgiver_ found someone else.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Mods"
  },
  "cast": {
    "_questgiver_": {
      "person": "group Questor"
    },
    "_deadline_": {
      "clock": "72:00"
    },
    "_reward_": {
      "item": "gold range 400 to 600"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1010 step 0",
        "start timer _deadline_"
      ]
    },
    {
      "head": "variable _deadline_",
      "do": []
    },
    {
      "head": "_questgiverclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_gotitem_ task:",
      "do": [
        "player possesses 4 items class 20 subclass 1604",
        "say 1013"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _questgiverclicked_ and _gotitem_",
        "player handsover 4 items class 20 subclass 1604",
        "give pc _reward_",
        "remove log step 0",
        "log 1011 step 1",
        "clear _questgiverclicked_",
        "end quest"
      ]
    },
    {
      "head": "_failure_ task:",
      "do": [
        "when _questgiverclicked_ and not _gotitem_",
        "say 1012",
        "clear _questgiverclicked_"
      ]
    },
    {
      "head": "_timeout_ task:",
      "do": [
        "when _deadline_ and not _success_",
        "say 1003",
        "remove log step 0",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce> You look like you don't mind getting your hands dirty!",
        "<ce> I have a spot of work, if you're interested?",
        "<--->",
        "<ce> How do you feel about doing some honest",
        "<ce> salt-of-the-earth labor, %ra?",
        "<ce> It pays well.",
        "<--->",
        "<ce> I'm in need of someone willing to do some",
        "<ce> menial but well paid laboring!",
        "<ce> Might you fit the bill?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce> That's the trouble with people these days.",
        "<ce> Afraid of good old-fashioned hard work.",
        "<--->",
        "<ce> I should've known better than to ask a %ra!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce> I'm running short of firewood, you see.",
        "<ce> I simply don't have the time to chop 'n' collect",
        "<ce> it myself, far too busy for that. Anyway, if you",
        "<ce> can get me four wood bundles before =deadline_ days",
        "<ce> have passed, I'll reward you with _reward_ gold.",
        "<ce> Get 'em however you like, makes no difference to me",
        "<ce> ... just be sure to get 'em.",
        "<--->",
        "<ce> I really need to get some firewood,",
        "<ce> but who has the time to go out 'n' chop",
        "<ce> wood for themselves. Especially with the",
        "<ce> wilderness being such a dangerous place.",
        "<ce> If you bring me four bundles of wood within",
        "<ce> lets say =deadline_ days, I'll pay you _reward_ gold."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce> You have failed to get _questgiver_",
        "<ce> %g3 firewood in time!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce> Oh, good job, %pcn.",
        "<ce> For these four wood bundles, here's",
        "<ce> your _reward_ gold as promised.",
        "<--->",
        "<ce> My firewood ... nicely chopped and everything!",
        "<ce> Well done, %pcf. Here's your _reward_ gold."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hello %pcf. You did a fine job getting me that firewood. What can I do for you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt",
        "_questgiver_ of __questgiver_ ",
        "at ___questgiver_",
        "has asked me to collect four wood bundles",
        "before =deadline_ days have passed.",
        "I will be paid _reward_ gold for all four of them."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt",
        "_questgiver_ of __questgiver_ ",
        "at ___questgiver_",
        "paid me _reward_ gold for four wood bundles."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce> You don't have the four wood bundles I asked for.",
        "<ce> Come back when you have them all ...",
        "<ce> and not before.",
        "<--->",
        "<ce> Stop waisting my time, %pcn!",
        "<ce> Come back when you have the four wood bundles."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce> You have the four wood bundles",
        "<ce> that _questgiver_ of __questgiver_ ",
        "<ce> at ___questgiver_ requires."
      ]
    }
  ]
};
