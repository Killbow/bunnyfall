// Translated from vendor/dfu-quests/Quests/K0C0XY01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C0XY01",
  "title": "The Harpies' Nest",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C0XY01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "feather",
        "text": "Kill some harpies in ___mondung_ and take a clan leader's dyed feather",
        "done": {
          "task": "_S.14_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "mercenary",
        "text": "Look for _contact_, the Fighters Guild mercenary lost in ___mondung_",
        "optional": true,
        "open": {
          "task": "_S.15_"
        },
        "done": {
          "task": "_S.03_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Bring the feather to _qgiver_ in ___qgiver_ within =2mondung_ days",
        "open": {
          "task": "_S.14_"
        },
        "done": {
          "task": "_S.02_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "rescued",
        "text": "The harpies are thinned, _qgiver_ has the proof, and _contact_ made it out alive.",
        "on": {
          "all": [
            {
              "task": "_S.02_"
            },
            {
              "task": "_S.03_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Fighters_Guild": 2
        }
      },
      {
        "id": "done",
        "text": "The harpies are thinned, and _qgiver_ has proof of a civic effort.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "No feather came back from ___mondung_, and _qgiver_ pays the fine.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Merchants"
  },
  "cast": {
    "_item_": {
      "item": "book2"
    },
    "_reward_": {
      "item": "gold"
    },
    "_clanfeather1_": {
      "item": "harpy_feather"
    },
    "_letter26_": {
      "item": "letter used 1012"
    },
    "_jewelry_": {
      "item": "trinket"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "face 1 faction The_Fighters_Guild remote"
    },
    "_mondung_": {
      "place": "remote dungeon10"
    },
    "_2mondung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.05_": {
      "clock": "16:40 1.09:20"
    },
    "_S.06_": {
      "clock": "05:00 10:00"
    },
    "_F.00_": {
      "foe": "is Harpy"
    },
    "_F.01_": {
      "foe": "is Harpy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2mondung_ ",
        "start timer _S.05_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "give item _clanfeather1_ to _F.01_ ",
        "pc at _mondung_ set _S.08_ ",
        "_letter26_ used do _S.15_ ",
        "place foe _F.01_ at _mondung_",
        "have _clanfeather1_ set _S.14_"
      ]
    },
    {
      "head": "_2mondung_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _clanfeather1_ and _qgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _contact_ ",
        "start timer _S.06_ ",
        "get item _jewelry_ ",
        "hide npc _contact_ ",
        "say 1013 ",
        "make _jewelry_ permanent ",
        "add _contact_ face ",
        "change repute with _contact_ by +10 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "give pc _letter26_ notify 1014 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "say 1011 ",
        "drop _contact_ face "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "create foe _F.00_ every 21 minutes 15 times with 25% success "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.04_ and not _S.02_ ",
        "clear _S.04_ _clearclick_",
        "say 1003",
        "say 1040 "
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "variable _S.11_",
      "do": []
    },
    {
      "head": "variable _S.12_",
      "do": []
    },
    {
      "head": "variable _S.13_",
      "do": []
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "say 1099 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "place npc _contact_ at _mondung_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>          I have a not-uncommon situation on my hands. A nest",
        "<ce>           of harpies has moved into an old property of mine,",
        "<ce>          and while I personally couldn't care less, our wise",
        "<ce>            and benevolent %rt has decreed that the owner of",
        "<ce>          any structure infested by harpies is responsible for",
        "<ce>           extermination. There is apparently a fine involved",
        "<ce>           for noncompliance. Frankly, I don't have the time",
        "<ce>           for this; but if you wouldn't mind bloodying your",
        "<ce>              sword a bit, I could use your help. The last",
        "<ce>              mercenary I hired didn't make it, so I would",
        "<ce>             understand if you're hesitant. I'd be happy to",
        "<ce>          pay you, say, _reward_ gold pieces for your trouble."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                    %oth. Well, I can't blame you.",
        "<ce>            Never could abide the stench of harpies myself."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>            Would you? Marvelous. Now, the catch is that I",
        "<ce>             must have proof that a serious effort has been",
        "<ce>              made to clear out ___mondung_ in =2mondung_",
        "<ce>              days. Obviously that does not leave a lot of",
        "<ce>                   time. I had hoped that _contact_,",
        "<ce>          the mercenary I had hired earlier from the Fighters",
        "<ce>            Guild, would have been more capable. And, listen,",
        "<ce>                   %pcf, you don't have to clear out",
        "<ce>                all ___mondung_. Just kill four or five",
        "<ce>             of the critters and get back here. I know! The",
        "<ce>               clan leaders wear specially-dyed gryphon's",
        "<ce>                   feathers. Bring back one of those",
        "<ce>               and I'll have the proof I need. Just make",
        "<ce>             certain you don't fail to return in =2mondung_",
        "<ce>                              days, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                 %oth. That wasn't much of an effort."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Well done, %pcf. Now I can prove to the",
        "<ce>             %rt that I've done my civic duty, or at least",
        "<ce>           attempted to do it. You have earned your _reward_",
        "<ce>                        gold indeed. Thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The %rt demands physical proof of harpy extermination from some mercenaries.",
        "<--->",
        "_qgiver_ has really let ___mondung_ go to seed. It's hardly a storehouse now.",
        "<--->",
        "_qgiver_ ought to have ___mondung_ destroyed if it isn't going to be used."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The %rt slapped _qgiver_ with so many fines, I wonder if %g'll recover.",
        "<--->",
        "_qgiver_ has had some real bad luck with harpy exterminators from what I see."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The %rt seems happy with _qgiver_'s efforts to get ___mondung_ cleaned out.",
        "<--->",
        "_qgiver_ has made %g3 first effort to get that filthy ___mondung_ cleaned up."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "You helped me with those harpies, %pcf. What can I help you with?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "I have nothing to say to a %ra who can't pick up a few feathers."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "A large, white feather, dyed a repulsive shade of red."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "A gray feather, dyed a sickly shade of green."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "A large, white feather, dyed pure black."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "A gray feather, dyed dull blue."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      Thank you, %pcf. I know my",
        "<ce>                          way home from here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "__qgiver_, ___qgiver_",
        " Dear %pcn,",
        " ",
        "      I am sorry to annoy you while I'm sure you're",
        " busy, but I received a caller from the Fighters Guild",
        " on the subject of _contact_, that",
        " mercenary I first hired to clean out ___mondung_.",
        "      Without boring you with the details of the",
        " interview, let me tell you that I promised the",
        " Guildmaster I'd ask you to look for _contact_",
        " while you're in ___mondung_. _contact_",
        " is a =contact_, so %g should",
        " stick out at ___mondung_.",
        "      Well, I've fulfilled my promise to the Guildmaster.",
        " Personally, I don't care if you throw this letter away",
        " and let _contact_ rot in ___mondung_.",
        " ",
        "      I am eagerly awaiting your return.",
        " ",
        "<ce>                              Yours truly,",
        "<ce>                                _qgiver_"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                         You're from _qgiver_?",
        "<ce>                        Thank %god you arrived,",
        "<ce>                          %pcf. Hope you don't",
        "<ce>                          mind if I join you.",
        "<ce>                         Take this _jewelry_ as",
        "<ce>                        a sign of my gratitude."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>            A young courier appears at your side, hands you",
        "<ce>                a letter, and disappears without a word."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _qgiver_, a",
        " merchant in ___qgiver_ has hired me",
        " to clear out %g3 desolate property,",
        " ___mondung_, which is infested by",
        " harpies. Apparently, the place does not",
        " have to be cleared out, but some sort of",
        " effort needs to be made or at least the",
        " appearance of an effort. I must return",
        " with a clan feather from one of the leaders in",
        " =2mondung_ days for a reward of _reward_ gold pieces."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "1 harpy dead"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "2 harpies dead"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "3 harpies dead"
      ]
    },
    {
      "id": 1053,
      "lines": [
        "4 harpies dead"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                I need some proof before I can pay you."
      ]
    },
    {
      "id": 1099,
      "lines": [
        "<ce>                    You have found a clan feather."
      ]
    }
  ]
};
