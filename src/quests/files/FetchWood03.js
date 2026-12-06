// Translated from vendor/foraging/Quests/FetchWood03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FetchWood03",
  "title": "Collect Firewood for a Witch Burning",
  "switch": "quests.mods",
  "from": "vendor/foraging/Quests/FetchWood03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "gather",
        "text": "Gather six wood bundles for the witch burning. Chop them or come by them however you like.",
        "done": {
          "task": "_gotitem_"
        }
      },
      {
        "id": "deliver",
        "text": "Bring the six bundles to _questgiver_ at __questgiver_ in ___questgiver_ within =deadline_ days",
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
        "text": "You brought six bundles for the pyre, and the witch burning goes ahead.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The wood never came, and the pyre stood unbuilt on the day.",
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
      "item": "gold range 600 to 800"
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
        "player possesses 6 items class 20 subclass 1604",
        "say 1013"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _questgiverclicked_ and _gotitem_",
        "player handsover 6 items class 20 subclass 1604",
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
        "<ce> We're running short of firewood, you see.",
        "<ce> And we have a very important Witch burning scheduled",
        "<ce> in =deadline_ days, so you simply must get us six",
        "<ce> wood bundles before that day has passed.",
        "<ce> I'll reward you with _reward_ gold if you do this.",
        "<ce> Spare me the details of how you get them ...",
        "<ce> just be sure you get them to me in time for",
        "<ce> the Witch Burning.",
        "<--->",
        "<ce> I really need to source a large amount of firewood.",
        "<ce> We have a very exciting Witch Burning coming up,",
        "<ce> you see. In =deadline_ days time.",
        "<ce> I need you to get six wood bundles at least, to make",
        "<ce> sure that fire burns nice and strong and bright.",
        "<ce> Get them to me before the deadline and",
        "<ce> I'll pay you _reward_ gold."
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
        "<ce> These six wood bundles will make sure",
        "<ce> that Witch will burn good!",
        "<ce> Here's your _reward_ gold as promised.",
        "<--->",
        "<ce> My firewood ... nicely chopped and everything!",
        "<ce> Well done, %pcn. ",
        "<ce> %oth, that Witch will burn now!",
        "<ce> Here's your _reward_ gold."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Hello %pcf. You did a fine job getting me that wood for the Witch Burning. How can I help you?"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt",
        "_questgiver_ of __questgiver_ ",
        "at ___questgiver_",
        "has asked me to collect six wood bundles",
        "before =deadline_ days have passed.",
        "I will be paid _reward_ gold for all six of them."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt",
        "_questgiver_ of __questgiver_ ",
        "at ___questgiver_",
        "paid me _reward_ gold for six wood bundles."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce> You don't have the six wood bundles I asked for.",
        "<ce> Come back when you have them all ...",
        "<ce> and not before.",
        "<--->",
        "<ce> Stop waisting my time, %pcn!",
        "<ce> Come back when you have the six wood bundles."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce> You have the six wood bundles",
        "<ce> that _questgiver_ of __questgiver_ ",
        "<ce> at ___questgiver_ requires."
      ]
    }
  ]
};
