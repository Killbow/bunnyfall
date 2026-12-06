// Translated from vendor/dfu-quests/Quests/B0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "B0B00Y00",
  "title": "The Princess",
  "switch": "quests.knights",
  "from": "vendor/dfu-quests/Quests/B0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "rescue",
        "text": "Find Lady _lady_, held captive by the _monster_ in ___mondung_",
        "done": {
          "task": "_S.04_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "return",
        "text": "Bring Lady _lady_ safely back to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.01_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "Lady _lady_ is home, and the order will not forget who brought her back.",
        "on": {
          "task": "_S.01_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "Lady _lady_ had to find her own way home. So much for knightly valor.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "KnightlyOrders"
  },
  "cast": {
    "_qgiver_": {
      "person": "group Questor"
    },
    "_lady_": {
      "person": "face 2 group Noble female local"
    },
    "_vamp_": {
      "person": "face 40 factiontype Vampire_Clan local"
    },
    "_mondung_": {
      "place": "remote dungeon8"
    },
    "_2mondung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.07_": {
      "clock": "10:00 1.16:00"
    },
    "_monster_": {
      "foe": "is Vampire"
    }
  },
  "stages": [
    {
      "head": "Item letter31 letter used 1014",
      "do": []
    },
    {
      "head": "Foe imp0 is Giant_rat",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for person _vamp_ ",
        "start timer _2mondung_ ",
        "reveal _mondung_ ",
        "log 1010 step 0 ",
        "repute with _vamp_ exceeds 20 do _S.05_ ",
        "pc at _mondung_ set _S.03_ ",
        "place foe _monster_ at _mondung_ ",
        "place npc _lady_ at _mondung_ "
      ]
    },
    {
      "head": "_2mondung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "when _qgclicked_ and _S.04_ ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1012 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "create foe imp0 every 40 minutes 100 times with 15% success "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _lady_ ",
        "hide npc _lady_ ",
        "say 1015 ",
        "add _lady_ face "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "start timer _S.07_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "get item letter31 ",
        "say 1011 "
      ]
    },
    {
      "head": "variable _S.08_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.04_ and _2mondung_ ",
        "say 1013 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.04_",
        "say 1003 ",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       %pcf, the Princess _lady_",
        "<ce>                 has been captured from our protection,",
        "<ce>                   and it is the responsibility of us",
        "<ce>                 knights to rescue her. Unfortunately,",
        "<ce>                  many of our members are off fighting",
        "<ce>                  in the war. In the truest spirit of",
        "<ce>                  chivalry, will you go to rescue the",
        "<ce>                  princess from the _monster_ who has",
        "<ce>                             captured her?",
        "                                     <--->",
        "<ce>                    The war has busied the order to",
        "<ce>                  such a degree that important duties",
        "<ce>                  such as protecting the virtue of the",
        "<ce>                         noblewomen of %reg has",
        "<ce>                  fallen rather by the wayside. There",
        "<ce>                    is literally no one available to",
        "<ce>                         rescue Princess _lady_",
        "<ce>                   who was carried off the other day.",
        "<ce>                       Are you free for this most",
        "<ce>                           worthy of quests?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                   Ah, that is not the spirit of our",
        "<ce>                 order. There is nothing more important",
        "<ce>                    to us than protecting the virtue",
        "<ce>                            of the innocent."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  You will? I must say, your heart is",
        "<ce>                brave. A _monster_ is a fearsome foe. Be",
        "<ce>                certain to prepare for a battle. Do not",
        "<ce>                  be foolhardy -- we care only for the",
        "<ce>                rescue of the princess. If the _monster_",
        "<ce>                  can be left alone, leave him. And if",
        "<ce>              you are not returned in =2mondung_ days, we",
        "<ce>                 will assume that you have failed, and",
        "<ce>                  someone will be sent in your place.",
        "<ce>                  I am certain you do not want someone",
        "<ce>                 else to earn the honor of the rescue.",
        "<ce>                      May %god bless your journey",
        "<ce>                            to ___mondung_."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         Hurry, %pcf. You only",
        "<ce>                       have =2mondung_ days left."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Princess _lady_, may I more",
        "<ce>                 officially introduce you to your good",
        "<ce>                             rescuer, %pcn.",
        "<ce>                You have done a fine and honorable thing",
        "<ce>                 this day, my friend, and it shall not",
        "<ce>                             be forgotten."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Poor Princess _lady_. When her father gets to ___qgiver_, he will be furious.",
        "<--->",
        "_qgiver_ promised Princess _lady_'s father that she would be protected."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Princess managed to escape ___mondung_ by herself. Some knightly valor.",
        "<--->",
        "The Princess just wandered in ___qgiver_ by herself, pale from blood loss."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The knights are celebrating the heroism of the great %ra who rescued _lady_.",
        "<--->",
        "Lady _lady_ has begun writing poetry about the valorous %ra who rescued her."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Greetings, %pct. You'll be happy to know that Lady _lady_ is doing well."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "What a fiasco that Lady _lady_ affair was. I imagine you want it behind you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_",
        " in ___qgiver_ has given me a quest",
        " to rescue the fair Lady _lady_",
        " from ___mondung_, where she",
        " has been captured and imprisoned by a _monster_.",
        " I have =2mondung_ days to rescue her before someone",
        " else is sent to win my honor and glory."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>             A small, thin, pale little boy hisses at you",
        "<ce>              and slips a note into your hand. He vanishes",
        "<ce>                   almost the moment you notice him."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                  You have just slain the _monster_,",
        "<ce>                   the stuff of _lady_'s nightmares."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                        Lady _lady_ leaves you,",
        "<ce>                   intent on making her own way home."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "Dear %pcf,",
        " ",
        "      If you were hesitating in that quest out of",
        " reasonable fear that your dear friends, the _monster_s",
        " of %reg would not want you to foil the",
        " rather lascivious plans of one of its order, do not",
        " fear. =monster_ is about",
        " as precious to our cold hearts as a puddle of month-",
        " old spew.",
        "      Enjoy yourself. And, if you are so inclined,",
        " enjoy _lady_.",
        " ",
        "<ce>                           Your Dear Friends,",
        "<ce>                        The Oldest Power in %reg"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                       \"You're %pcf! Thank %god!",
        "<ce>                            I'm Lady _lady_,",
        "<ce>                      let's get out of here now.\""
      ]
    }
  ],
  "order": [
    "task:0",
    "cast:_qgiver_",
    "cast:_lady_",
    "cast:_vamp_",
    "cast:_mondung_",
    "cast:_2mondung_",
    "cast:_S.07_",
    "cast:_monster_",
    "task:1",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13"
  ]
};
