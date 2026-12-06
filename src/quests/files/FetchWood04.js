// Translated from vendor/foraging/Quests/FetchWood04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FetchWood04",
  "title": "Collect Wood for an Execution Scaffold",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/FetchWood04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "gather",
        "text": "Gather eight wood bundles for the execution scaffold. Chop them or come by them however you like.",
        "done": {
          "task": "_gotitem_"
        }
      },
      {
        "id": "deliver",
        "text": "Bring the eight bundles to _questgiver_ at __questgiver_ in ___questgiver_ within =deadline_ days",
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
        "text": "You brought eight bundles for the scaffold, and the hanging goes ahead on time.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The timber never came, and the scaffold went unbuilt.",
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
      "clock": "96:00"
    },
    "_reward_": {
      "item": "gold range 800 to 1000"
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
        "player possesses 8 items class 20 subclass 1604",
        "say 1013"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _questgiverclicked_ and _gotitem_",
        "player handsover 8 items class 20 subclass 1604",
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
        "<ce> I should have known better than to ask a %ra!"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce> We're running short of timber, don't you know.",
        "<ce> And we have a very important Execution scheduled",
        "<ce> so need the wood to build it in =deadline_ days!",
        "<ce> Get us eight wood bundles before that day has",
        "<ce> passed so we can get this thing built and the",
        "<ce> criminal scum hanged.",
        "<ce> I'll reward you with _reward_ gold if you do this.",
        "<ce> I don't care how you get them, %pcn ...",
        "<ce> just be sure you get them here in good time for",
        "<ce> the Execution.",
        "<--->",
        "<ce> I really need to source a large amount of wood.",
        "<ce> We have a very exciting Execution coming up,",
        "<ce> you see. Need to start building in =deadline_ days.",
        "<ce> I need you to get eight wood bundles at least,",
        "<ce> to make sure that gallows is nice and high,",
        "<ce> so everyone can see the villanous filth hang.",
        "<ce> Get them to me before the deadline and",
        "<ce> I'll pay you _reward_ gold."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce> You have failed to get _questgiver_",
        "<ce> %g3 timber in time!"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce> Oh, good job, %pcn.",
        "<ce> These eight wood bundles will make sure",
        "<ce> that villan hangs on time!",
        "<ce> Here's your _reward_ gold as promised.",
        "<--->",
        "<ce> My timber ... nicely chopped and everything!",
        "<ce> Well done, %pcn. ",
        "<ce> %oth, that scum will hang nice and high!",
        "<ce> Here's your _reward_ gold."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hello %pcf. You did a fine job getting me that wood for execution scaffold. Now can I be of assistance?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt",
        "_questgiver_ of __questgiver_ ",
        "at ___questgiver_",
        "has asked me to collect eight wood bundles",
        "before =deadline_ days have passed.",
        "I will be paid _reward_ gold for all eight of them."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt",
        "_questgiver_ of __questgiver_ ",
        "at ___questgiver_",
        "paid me _reward_ gold for eight wood bundles."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce> You don't have the eight wood bundles I asked for.",
        "<ce> Come back when you have them all ...",
        "<ce> and not before.",
        "<--->",
        "<ce> Stop waisting my time, %pcn!",
        "<ce> Come back when you have the eight wood bundles."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce> You have the eight wood bundles",
        "<ce> that _questgiver_ of __questgiver_ ",
        "<ce> at ___questgiver_ requires."
      ]
    }
  ]
};
