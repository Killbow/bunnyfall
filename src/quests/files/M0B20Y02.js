// Translated from vendor/dfu-quests/Quests/M0B20Y02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B20Y02",
  "title": "Pack of Giants",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B20Y02.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Kill the six giants in their hideout, ___mondung_",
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
        "text": "The giants are dead.",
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
      "place": "remote dungeon13"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_monster_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1030 step 0 ",
        "pick one of _map_ _nomap_ _nomap_ _nomap_ ",
        "pc at _mondung_ set _S.01_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "create foe _monster_ every 15 minutes 15 times with 50% success "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 6 _monster_ ",
        "say 1010 "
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
      "head": "_S.05_ task:",
      "do": [
        "injured _monster_ saying 1020 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _mondead_ ",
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
      "head": "_S.09_ task:",
      "do": [
        "when _map_ and _pcgetsgold_ ",
        "reveal _newdung_ readmap",
        "say 1080 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                  Yeah, I got a little job for you. I",
        "<ce>                   wouldn't give this to just anyone,",
        "<ce>                  but I know you do good work. There's",
        "<ce>                 this pack of giants that want killing.",
        "<ce>                 Pay is pretty standard, _reward_ gold",
        "<ce>                         pieces. You up for it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Awright, whatever. Sounded",
        "<ce>                    like your kind of thing is all."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Good deal, %pcf. Our client",
        "<ce>                 places the giants at their stronghold,",
        "<ce>                       ___mondung_. He says there",
        "<ce>                   are six of 'em, and he ain't gonna",
        "<ce>                    pay unless all six are stiffed,",
        "<ce>                      and in =1stparton_ days. Got",
        "<ce>                            it, %pcf? Good."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                   You know, until those six giants",
        "<ce>                  ain't breathing no more, there ain't",
        "<ce>                         no time for chattin'."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     %oth, them giants didn't know",
        "<ce>                     what him 'em, did they, %pcf?",
        "<ce>                Here's your _reward_ gold, as promised."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a bunch of giants in ___mondung_, but they don't bother anyone.",
        "<--->",
        "I hear the %t wants those giants in ___mondung_ dead once and for all."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Something scared those giants off. Wonder what it could've been.",
        "<--->",
        "If I were one of those giants, I would've ran off too. Too much traffic."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I wonder how soon it'll be before a new group of giants move into ___mondung_.",
        "<--->",
        "I kinda feel sorry for those giants. They didn't really bother anyone."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                    Giants are tough. You did well",
        "<ce>                   %pcf. You'll go far in the guild."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   Giants were too much for you huh?",
        "<ce>                    Maybe the guild should have sent",
        "<ce>                     you out after pygmies instead."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                      All of the giants are dead."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                       This is GIANT territory!",
        "<ce>                       Go back to your puny lands",
        "<ce>                                %ra fly!",
        "                                     <--->",
        "<ce>                        I ate a %ra yesterday.",
        "<ce>                            It tasted good.",
        "                                     <--->",
        "<ce>                      Smash you! Smash you flat!"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " The Fighters Guild of",
        " ___questgiver_ has hired me",
        " to kill a tribe of six giants in",
        " their hideout, ___mondung_. I",
        " need to have the assignment accomplished and be",
        " back in =1stparton_ days to get my payment."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                       Hey %pct, if it's killing",
        "<ce>                        you're looking for, take",
        "<ce>                        this map to ___newdung_.",
        "<ce>                          Plenty of it there."
      ]
    }
  ]
};
