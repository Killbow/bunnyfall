// Translated from vendor/dfu-quests/Quests/R0C10Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C10Y05",
  "title": "Deadly Diplomacy",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C10Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the monster terrorizing the land around ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Go to _qgfriend_ in ___qgfriend_ for your reward",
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
        "text": "The monster is dead, and the alliance between _questgiver_ and _qgfriend_ is cemented.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The monster still plagues _qgfriend_, and _questgiver_'s alliance is the worse for it.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_qgfriend_": {
      "person": "group Local_3.0 remote anyInfo 1011 rumors 1011"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_vampire_": {
      "foe": "is Vampire"
    },
    "_wereboar_": {
      "foe": "is Wereboar"
    },
    "_mage_": {
      "foe": "is Battle_mage"
    },
    "_giant_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1015 step 0 ",
        "pick one of _S.06_ _S.07_ _orsinium_ _S.09_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _npcclicked_ and _mondead_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _giant_ ",
        "killed 1 _wereboar_ ",
        "killed 1 _vampire_ ",
        "killed 1 _mage_ ",
        "say 1012 ",
        "create npc _qgfriend_ "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _npcclicked_ and not _mondead_ ",
        "clear _npcclicked_ _clearclick_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "place foe _giant_ at _mondung_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "place foe _mage_ at _mondung_ "
      ]
    },
    {
      "head": "_orsinium_ task:",
      "do": [
        "place foe _wereboar_ at _mondung_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "place foe _vampire_ at _mondung_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "injured _wereboar_ ",
        "injured _vampire_ ",
        "injured _mage_ ",
        "injured _giant_ ",
        "say 1030 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      You may be aware that I am",
        "<ce>                        forming an alliance with",
        "<ce>                       _qgfriend_. To cement our",
        "<ce>                       friendship, I have agreed",
        "<ce>                        to arrange the death of",
        "<ce>                         a consistent threat to",
        "<ce>                          %g2 -- some sort of",
        "<ce>                      monster. This foul parasite",
        "<ce>                        lives in a decrepit old",
        "<ce>                       place called ___mondung_.",
        "<ce>                          %G has agreed to pay",
        "<ce>                    the creature's assassin _reward_",
        "<ce>                        gold in return. Not too",
        "<ce>                      bad, I'm sure you'll agree.",
        "<ce>                        So, does this sound like",
        "<ce>                       your sort of an adventure,",
        "<ce>                                 %pcn?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>            Really? How inconsiderate of you to leave me in",
        "<ce>                          the lurch like this."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      Recognize a good deal when",
        "<ce>                        you hear it, eh? I told",
        "<ce>                      _qgfriend_ that the monster",
        "<ce>                   would be dead in =1stparton_ days",
        "<ce>                      or %g could go out and hire",
        "<ce>                       someone else. So kill the",
        "<ce>                        creature and get over to",
        "<ce>                         ___qgfriend_ and find",
        "<ce>                     %g2 before the time runs out."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     Better get on the road, %pcf.",
        "<ce>                             Time is short."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 Yes, I've already heard word that our",
        "<ce>                _giant_ pestilence is at an end. I don't",
        "<ce>                     know where _questgiver_ found",
        "<ce>             you, but I'm glad %g did. Here's your _reward_",
        "<ce>                 gold piece reward. Thank you for your",
        "<ce>                             service, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a monster in ___mondung_ that's been bothering _qgfriend_.",
        "<--->",
        "That monster in ___mondung_ has a horde of bats and rats apparently."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Now that monster =giant_ knows its lair is known, it's moved on.",
        "<--->",
        "<ce>           The monster =giant_ has moved out of ___mondung_,",
        "<ce>                     but still plagues _qgfriend_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The curse of =giant_ has finally been wiped from %reg.",
        "<--->",
        "A holy %ra warrior has destroyed =giant_, blight of our land."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, my friend, =giant_'s nemesis! What may I do for you?",
        "<--->",
        "<ce>           You have aided me in forming my alliances, %pcf.",
        "<ce>                       With what can I help you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                   Your failure to slay that monster",
        "<ce>                  complicated matters. I have no time",
        "<ce>                            for such as you."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                   =qgfriend_, yes? A possible ally",
        "<ce>                     of _questgiver_ with a problem",
        "<ce>                    with that thing in ___mondung_.",
        "                                     <--->",
        "_qgfriend_ is the blood enemy of =giant_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "You have slain =giant_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        "_questgiver_ of",
        " ___questgiver_ hired me on behalf",
        " of an ally, _qgfriend_ of",
        " ___qgfriend_, to slay a",
        " monster known only as =giant_, which",
        " has been terrorizing the land around",
        " ___mondung_. If the monster is dead",
        " and I have made it to _qgfriend_ in =1stparton_",
        " days, I will earn my reward."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                   Oh, I almost forgot. I don't know",
        "<ce>                what kind of monster haunts ___mondung_,",
        "<ce>                 but the name =giant_ has been rumored",
        "<ce>                    to be the source of the terror."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>               Who dares disturb =giant_ the Terrible in",
        "<ce>               %g3 lair?  Your skull will soon hang on my",
        "<ce>                           wall as a trophy!"
      ]
    }
  ]
};
