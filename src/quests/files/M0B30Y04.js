// Translated from vendor/dfu-quests/Quests/M0B30Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B30Y04",
  "title": "Fighters Lich",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B30Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the lich in its lair, ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your pay",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The lich is destroyed.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Guild gave the job to someone else.",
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
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_newdung_": {
      "place": "remote dungeon14"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Lich"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ _map_ ",
        "place foe _monster_ at _mondung_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "injured _monster_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "variable _map_",
      "do": []
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _map_ and _pcgetsgold_ ",
        "reveal _newdung_ readmap",
        "say 1080 ",
        "end quest"
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _nomap_ and _pcgetsgold_ ",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                         Listen, %pcf, if you",
        "<ce>                  hadn't already done a bunch of jobs",
        "<ce>                    for us already, I wouldn't even",
        "<ce>                    suggest this, but there's a job",
        "<ce>                     I don't even want to tell you",
        "<ce>                   about. It sounds like crying for",
        "<ce>               the moon, and more dangerous. It's offing",
        "<ce>                  a lich in ___mondung_. And it only",
        "<ce>              pays _reward_ gold. You're not interested,",
        "<ce>                               are you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         Thank %god you got a",
        "<ce>                     little sense left. We'll just",
        "<ce>                     let that lich do whatever the",
        "<ce>                      hell it wants to do. That's",
        "<ce>                             fine with me."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Aw, I knew I shouldn't have mentioned",
        "<ce>                 it. Listen, if you're really gonna do",
        "<ce>                   this, get the best stuff you can",
        "<ce>                 get, magic stuff, ebony blades, what",
        "<ce>                  have you. This lich has to cross to",
        "<ce>                 Oblivion in =1stparton_ days, and you",
        "<ce>                  gotta be back here within that time",
        "<ce>               to get your reward. You're unbelievable,",
        "<ce>                     %pcf. Good luck. You're gonna",
        "<ce>                               need it."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   Takin' a little break before the",
        "<ce>                           lich-hunt, %pcf?",
        "<ce>                       Just don't wait too long."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   I didn't expect to see you again,",
        "<ce>                        %pcf, no foolin'. %god",
        "<ce>                 must be lookin' out after you. Here's",
        "<ce>                     your _reward_ gold. Enjoy it."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I hear some stupid %ra's going to take on the lich in ___mondung_.",
        "<--->",
        "Everyone's placing bets on that %ra that's going after that lich in ___mondung_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That lich is still out there somewhere, and it's not happy with us.",
        "<--->",
        "I wish they had just left that lich alone. They just made it mad."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Someone actually killed that lich! I thought liches were immortal.",
        "<--->",
        "I lost money betting against that %ra that went to kill that lich."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                  The lich slayer has returned! What",
        "<ce>                   will it be now? Dragons? Daedra?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 I wouldn't have taken a job to face a",
        "<ce>                  lich. Never understood why you did.",
        "<ce>                 Now you just look stupid because you",
        "<ce>                       weren't able to kill it."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                      Puny mortal! You should not",
        "<ce>                      have attempted to interfere",
        "<ce>                    with the affairs of the undead.",
        "<ce>                       Now I shall add you to my",
        "<ce>                          collection of slain",
        "<ce>                           %ra mercenaries."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Fighters Guild",
        " of ___questgiver_ has hired me to",
        " slay a lich in =1stparton_ days or less.",
        " The lich's lair is a place called",
        " ___mondung_."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                  Here, take this map to ___newdung_.",
        "<ce>                 Should be just the kind of thing that",
        "<ce>             a lich-killer like you does before breakfast."
      ]
    }
  ]
};
