// Translated from vendor/dfu-quests/Quests/C0B00Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B00Y04",
  "title": "The Insane Priest",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B00Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "subdue",
        "text": "Find the mad priest =priest_ in ___mondung_ and subdue the poor lunatic",
        "done": {
          "task": "_bonk_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "return",
        "text": "Carry =priest_ back to _qgiver_ at __qgiver_",
        "open": {
          "task": "_bonk_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=priest_ is back at __qgiver_, under a closer watch this time.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "=priest_ slipped away and is still loose somewhere.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_priest_": {
      "foe": "is Monk"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "place foe _priest_ at _mondung_ "
      ]
    },
    {
      "head": "variable _reward_",
      "do": []
    },
    {
      "head": "_bonk_ task:",
      "do": [
        "injured _priest_ ",
        "say 1011 ",
        "add foe _priest_ face ",
        "remove foe _priest_"
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_cick_ task:",
      "do": [
        "when _bonk_ and _queston_ ",
        "say 1012 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.04_ and _bonk_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_nope_ task:",
      "do": [
        "when _S.04_ and not _bonk_ ",
        "clear _S.04_ _nope_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                        __qgiver_ often delves",
        "<ce>                 into mysteries of cosmic proportions,",
        "<ce>                  and occasionally we misjudge one of",
        "<ce>                 our priests' suppleness of sanity in",
        "<ce>                 the face of eternity. In other words,",
        "<ce>                  one of our priests has gone off his",
        "<ce>                    nut. Will you help us bring the",
        "<ce>                       lunatic back to __qgiver_?",
        "                                     <--->",
        "<ce>                         Old =priest_ is on a",
        "<ce>                    rampage again. Could be that %g",
        "<ce>                        got into __qgiver_ wine",
        "<ce>                   cellars again. Regardless, are you",
        "<ce>                    available to help bring the old",
        "<ce>                            loony back home?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        %oth, I hope that when",
        "<ce>                     you lose your mind, someone is",
        "<ce>                      kind enough to come to your",
        "<ce>                             rescue, %pct."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Good of you, %pct. Now then,",
        "<ce>                       =priest_ has run off to a",
        "<ce>                     place called ___mondung_. Try",
        "<ce>                 not to hurt the poor maniac too much.",
        "<ce>                         =priest_ doesn't know",
        "<ce>                  what %g's doing right now. Just give",
        "<ce>                   %g2 a little knock on the head and",
        "<ce>                bring %g2 back here. I'll wait =queston_",
        "<ce>                       days for you. Be careful."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Good to see you again, %pct.",
        "<ce>                      Don't worry about =priest_.",
        "<ce>                      We'll take good care of %g2."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That lunatic =priest_ is holed up in ___mondung_. Only an idiot would go there.",
        "<--->",
        "___mondung_ is a dangerous place for sane people. _priest_ won't last long."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Apparently, =priest_ is never coming back home.",
        "<--->",
        "=priest_ is still out of %g3 mind, wandering about ___mondung_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "A %ra rescued that crazy =priest_. Whether %g3 sanity was saved is a question.",
        "<--->",
        "=priest_ is either very holy, very drunk, or very mad. Or possibly all three."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You were kindhearted to rescue =priest_, I recall. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I have nothing to say to you. You see, I remember =priest_."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of",
        " __qgiver_, ___qgiver_",
        " has sent me to find a priest by",
        " the name of =priest_,",
        " who went berserk and ran away to",
        " a place called ___mondung_.",
        " I have =queston_ days to go there,",
        " find the nut, and get back to",
        " _qgiver_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                       \"%oth, that was my head!\"",
        "<ce>                          =priest_ falls down",
        "<ce>                    unconscious and you pick %g2 up.",
        "                                     <--->",
        "<ce>                        =priest_ rolls %g3 eyes",
        "<ce>                      in pain and madness. With a",
        "<ce>                        low groan, %g falls into",
        "<ce>                               your arms."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                      You hear a light, maniacal",
        "<ce>                          giggle, and =priest_",
        "<ce>                    disappears, as if into thin air.",
        "                                     <--->",
        "<ce>                     \"I have a kingdom to rule, I",
        "<ce>                    can't spend all my time picking",
        "<ce>                          damn lint!\" =priest_",
        "<ce>                    slips your grasp with surprising",
        "<ce>                           agility and flees."
      ]
    }
  ]
};
