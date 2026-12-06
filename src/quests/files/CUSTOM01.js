// Translated from vendor/dfu-quests/Quests/CUSTOM01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "CUSTOM01",
  "title": "From Dusk Till Dead",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/CUSTOM01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "night",
        "text": "Slay the dead that rise in ___graveyard_ after dark until their master shows himself",
        "done": {
          "task": "_summonNecromancer_"
        },
        "mark": "_graveyard_"
      },
      {
        "id": "necromancer",
        "text": "Kill the necromancer",
        "open": {
          "task": "_summonNecromancer_"
        },
        "done": {
          "task": "_necromancerDead_"
        },
        "mark": "_graveyard_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
        "open": {
          "task": "_necromancerDead_"
        },
        "done": {
          "task": "_rewardPlayer_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The necromancer is dead and the graveyard sleeps again.",
        "on": {
          "task": "_rewardPlayer_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The dead still walk at ___graveyard_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "group Questor male"
    },
    "_graveyard_": {
      "place": "remote graveyard"
    },
    "_timeLimit_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_zombie_": {
      "foe": "is Zombie"
    },
    "_skeleton_": {
      "foe": "is Skeletal_warrior"
    },
    "_necromancer_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _timeLimit_",
        "reveal _graveyard_",
        "pc at _graveyard_ set _onsite_",
        "log 1040 step 0"
      ]
    },
    {
      "head": "_timeLimit_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _onsite_",
      "do": []
    },
    {
      "head": "_daytime_ task:",
      "do": [
        "daily from 05:00 to 18:00"
      ]
    },
    {
      "head": "_attackPlayer_ task:",
      "do": [
        "when _onsite_ and not _daytime_ and not _necromancerDead_",
        "create foe _zombie_ every 5 minutes indefinitely with 60% success",
        "create foe _skeleton_ every 5 minutes indefinitely with 60% success"
      ]
    },
    {
      "head": "_summonNecromancer_ task:",
      "do": [
        "killed 4 _zombie_",
        "killed 4 _skeleton_",
        "say 1020",
        "create foe _necromancer_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_necromancerDead_ task:",
      "do": [
        "killed _necromancer_",
        "say 1030"
      ]
    },
    {
      "head": "_questorClicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _questorClicked_ and not _necromancerDead_",
        "say 1003",
        "clear _questorClicked_ _clearclick_"
      ]
    },
    {
      "head": "_rewardPlayer_ task:",
      "do": [
        "when _questorClicked_ and _necromancerDead_",
        "give pc _reward_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>I hope you're not afraid of the dark, %pcn...",
        "<ce>Some necromancer is raising hordes of zombies",
        "<ce>and skeletons at ___graveyard_.",
        "<ce>We have a contract to end this villain's life",
        "<ce>and put a stop to their evil deeds.",
        "<ce>There's _reward_ gold in it for you."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Necromancers are tricky business, %pcn.",
        "<ce>I don't blame you for passing on this one."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Great. Go to ___graveyard_",
        "<ce>after dark and slay zombies and skeletons",
        "<ce>in the graveyard outside until",
        "<ce>the necromancer is enraged enough",
        "<ce>to come out of hiding and face you.",
        "<ce>You'll have =timeLimit_ days to get back to me when done.",
        "<ce>I'll have your _reward_ gold waiting for you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>I'm disappointed in you, %pcn.",
        "<ce>Now I have to give the contract to someone more reliable."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>Good job, hero. You've saved many innocent lives."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>As this undead falls, you feel the ground",
        "<ce>vibrate underfoot. The necromancer is here!"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>\"You'll pay... with your... soul!\"",
        "<ce>The necromancer slumps to the ground.",
        "<ce>Their undead army will disperse and",
        "<ce>no longer threaten nearby villages."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "%qdt:",
        " The Fighters Guild of",
        " ___questgiver_ has hired",
        " me to kill a troublesome necromancer",
        " at their lair, ___graveyard_.",
        " I am to slay skeletons and zombies",
        " in the graveyard outside at night",
        " until the fiend emerges from hiding.",
        " I have =timeLimit_ days time to kill the necromancer",
        " and return to collect my payment."
      ]
    }
  ]
};
