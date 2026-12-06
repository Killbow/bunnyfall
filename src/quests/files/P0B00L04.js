// Translated from vendor/dfu-quests/Quests/P0B00L04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B00L04",
  "title": "An Old Enemy",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B00L04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _vamp_'s summons at __vamp_ in ___vamp_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_S.07_"
            },
            {
              "step": 1
            }
          ]
        }
      },
      {
        "id": "slay",
        "text": "Slay =vampire_, the progeny you made, in ___mondung_",
        "open": {
          "any": [
            {
              "task": "_S.07_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_S.01_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Tell _vamp_ in ___vamp_ that the deed is done",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_reward_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=vampire_ has died a true death at your hand, and %vam call it a step toward a colder blood.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "=vampire_ still drinks %reg dry, a mad thing of your making.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1010"
    },
    "_vamp_": {
      "person": "factiontype Vampire_Clan local"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.05_": {
      "clock": "00:00 0 flag 17 range 1 4"
    },
    "_vampire_": {
      "foe": "is Vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _mondung_ person _vamp_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.08_ ",
        "give pc _letter_ notify 1011 ",
        "place foe _vampire_ at _mondung_ "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vamp_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _vampclicked_ ",
        "reveal _mondung_ ",
        "log 1014 step 1 ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "killed 1 _vampire_ ",
        "say 1016 "
      ]
    },
    {
      "head": "until _S.01_ performed:",
      "do": [
        "clear _vampclicked_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "injured _vampire_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _vampclicked_ and _S.01_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _vamp_ ",
        "log 1012 step 0 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "start timer _queston_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error: Questtext 1000 called."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 called."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 called."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Is that a hint of sorrow on your brow,",
        "<ce>                       %pcf? I quite understand.",
        "<ce>                I have on more than one occasion had to",
        "<ce>                slay an offspring of mine. You must try",
        "<ce>                to rise above this mawkish mortal regard",
        "<ce>                 for propagation. What you have had to",
        "<ce>                  do is lamentable, but you must chill",
        "<ce>                your blood to truly become one of %vam.",
        "<ce>                 You have made a step toward that, for",
        "<ce>                   which you deserve congratulations."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The grave of =vampire_ must have been robbed. It's all ... torn up.",
        "<--->",
        "There's been a lot of activity around ___mondung_ lately. At night."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "                     __vamp_",
        "                      ___vamp_",
        " ",
        " ",
        " My Dear %pcn,",
        " ",
        "      Perhaps you remember a warrior",
        " you met once, =vampire_?  Taut,",
        " succulent, slightly thin-blooded,",
        " but all in all, a memorable meal. Well,",
        " %g's back from the grave now.",
        " ",
        "      %vam have rather",
        " mixed emotions about your progeny's",
        " existence. Come see me and we'll discuss",
        " it.",
        " ",
        " ",
        "                    Yours in Death,",
        " ",
        "                    _vamp_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                    A pale young boy slips a letter",
        "<ce>                     into your hand and disappears,",
        "<ce>                            nimble as a rat."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " _vamp_ of %vam sent",
        " me a letter, asking for my",
        " immediate presence in ___vamp_",
        " at a place called __vamp_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>              Ah, good evening to you, blood of my blood.",
        "<ce>               We have a problem, you and I. One of your",
        "<ce>               old meals has come back out of the grave.",
        "<ce>                  =vampire_? I don't know if the name",
        "<ce>                 means anything to you. In any case, we",
        "<ce>                 have been watching %g2, as we watched",
        "<ce>               you, to see if %g3 response to immortality",
        "<ce>                      is worthy of %g3 bloodline.",
        "<ce>               It has not been. With every drop of blood",
        "<ce>                %g drinks, %g3 thirst increases tenfold.",
        "<ce>               A mad, virgin vampire loose in the region",
        "<ce>                 is a threat to all civilized vampiric",
        "<ce>                      business. Go to ___mondung_",
        "<ce>               and slay this troublesome child of yours.",
        "<ce>                  It is unpleasant business, but it is",
        "<ce>                   your responsibility. I will expect",
        "<ce>                  to see you again in =queston_ nights",
        "<ce>                   with the deed completed. Farewell."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " _vamp_ has sent me to",
        " ___mondung_ where",
        " I am to slay =vampire_, a",
        " vampire I created. I have",
        " =queston_ nights to do",
        " this duty and report back to",
        " ___vamp_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                     Better not spare that rod, my",
        "<ce>                        parent. You'll spoil me.",
        "                                     <--->",
        "<ce>                     I know you. You were the last",
        "<ce>                      face I saw, smeared with the",
        "<ce>                    blood of my body. Come, my dear",
        "<ce>                        creator, let us embrace.",
        "                                     <--->",
        "<ce>                      Your face is the face of my",
        "<ce>                          nightmare, %pcn. You",
        "<ce>                      are the one who cursed me to",
        "<ce>                         this life, aren't you?"
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                            =vampire_ dies",
        "<ce>                         at last a true death.",
        "<ce>                        You must return to tell",
        "<ce>                            _vamp_ that the",
        "<ce>                             deed is done."
      ]
    }
  ]
};
