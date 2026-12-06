// Translated from vendor/dfu-quests/Quests/P0B00L03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B00L03",
  "title": "Territorial Battles",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B00L03.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Answer _vampire_'s summons at __vampire_ in ___vampire_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        },
        "mark": "_vampire_"
      },
      {
        "id": "slay",
        "text": "Slay the vampire ancient _vampname_ in ___mondung_",
        "open": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 1
            }
          ]
        },
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "proof",
        "text": "Bring _vampname_'s _vampproof_ back to _vampire_ at __vampire_ as proof",
        "open": {
          "any": [
            {
              "task": "_S.02_"
            },
            {
              "item": "_vampproof_"
            }
          ]
        },
        "done": {
          "task": "_falseAide0_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_vampname_ is dead, and the elders of %vam have sent you a gift.",
        "on": {
          "task": "_falseAide0_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_vampname_ still walks the night in ___mondung_.",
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
    "_reward_": {
      "item": "magic_item"
    },
    "_vampproof_": {
      "item": "boots anyInfo 1013"
    },
    "_letter_": {
      "item": "letter used 1020"
    },
    "_vampire_": {
      "person": "face 40 factiontype Vampire_Clan local anyInfo 1011 rumors 1012"
    },
    "_vampname_": {
      "person": "face 4 factiontype Vampire_Clan male remote"
    },
    "_mondung_": {
      "place": "remote dungeon8"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_vamprival_": {
      "foe": "is Ancient_vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _vampire_ item _vampproof_ ",
        "pc at _mondung_ set _S.10_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.12_ ",
        "give pc _letter_ notify 1021 ",
        "create npc _vampire_ "
      ]
    },
    {
      "head": "_falseAide0_ task:",
      "do": [
        "toting _vampproof_ and _vampire_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _vamprival_ saying 1022 "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vampire_ say AcceptQuest ",
        "reveal _mondung_",
        "log 1026 step 1 "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "make _vampproof_ permanent ",
        "end quest  "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.07_ and not _vampclicked_ "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _vampire_ ",
        "log 1025 step 0 "
      ]
    },
    {
      "head": "variable _S.09_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "give item _vampproof_ to _vamprival_ ",
        "place foe _vamprival_ at _mondung_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "start timer _1stparton_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Might I interest you in a",
        "<ce>                      dangerous assignment for the",
        "<ce>                         greater glory of %vam?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  You want to leave it to another of",
        "<ce>                     %vam and miss the honor? Very",
        "<ce>                      well, but I admit that I am",
        "<ce>                     disappointed by your docility."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     You are beautifully obedient,",
        "<ce>                       %pcf. A rival vampire has",
        "<ce>                      moved into my territory. You",
        "<ce>                    are going to kill it. You should",
        "<ce>                     be careful, %pcf.  A vampiric",
        "<ce>                     ancient, even one from a tribe",
        "<ce>                     inferior to %vam, is no feeble",
        "<ce>                    adversary. Do not go into battle",
        "<ce>                    without preparation. This one is",
        "<ce>                           called _vampname_,",
        "<ce>                    and %g3 new sanctuary is called",
        "<ce>                     ___mondung_. He is known to be",
        "<ce>                    overly proud of his _vampproof_",
        "<ce>                   made from the skin of his victims.",
        "<ce>                    Bring them back with you. I will",
        "<ce>                        expect you back here in",
        "<ce>                =1stparton_ nights. Do not get yourself",
        "<ce>                             killed, %pcf."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                      Perhaps you were hoping for",
        "<ce>                             _vampname_ to",
        "<ce>                       commit suicide? Unlikely.",
        "<ce>                        You must be the agent of",
        "<ce>                               %g3 death."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Welcome back, %pcf, my child.",
        "<ce>                  Curious thing: I was actually quite",
        "<ce>                    concerned about your well-being.",
        "<ce>                  What an absurdity -- sentimentality",
        "<ce>                 in a vampire of %vam! I bring you the",
        "<ce>                     congratulations of %vam elders",
        "<ce>                      who bade me to give you this",
        "<ce>                       _reward_. Do not think of",
        "<ce>                  it as anything so vulgar as pay. It",
        "<ce>                   is simply a gift from your family."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's been a lot of activity at ___mondung_, but it's been abandoned for years.",
        "<--->",
        "That _vampname_ is an aristocrat. Says %g's cleaning up ___mondung_ and %reg."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "_vampname_ finally moved out of ___mondung_, I hear. No place for an aristocrat.",
        "<--->",
        "Now that _vampname_ moved out of ___mondung_, %g's over at the palace a lot."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It turns out that nice _vampname_ was a vampire! I had no idea!",
        "<--->",
        "Thank %god that wonderful %ra mercenary killed the vampire in ___mondung_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Salutations, %pcf. I hope you're enjoying your new _reward_."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                        _vampname_ still walks",
        "<ce>                         the night, %pcf. This",
        "<ce>                      assignment was handled in an",
        "<ce>                      unacceptable manner. All of",
        "<ce>                        %vam is ... disappointed",
        "<ce>                                in you."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "Dear %pcn,",
        " ",
        "    %vam have a potential",
        " problem I fear. Come to me in",
        " ___vampire_ soonest.",
        " ",
        " In death,",
        "<ce>                               _vampire_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%G's a very nice and intelligent =vampire_ at __vampire_.",
        "<--->",
        "_vampire_ is that nice =vampire_ you'll find at __vampire_, %di of here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_vampire_ is a vampire of %vam bloodline.",
        "<--->",
        "_vampire_ is a young vampire of %vam who tutors even younger vampires."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "The _vampproof_ of _vampname_ are made of a curious pale leather."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "Error -- 1015 is being displayed"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "You have received a letter."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                     I have returned from the dead",
        "<ce>                     once. I shall do so again. And",
        "<ce>                     when I do I will hunt you and",
        "<ce>                      _vampire_ down like the pale",
        "<ce>                             worms you are!"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "%qdt:",
        "   _vampire_ of",
        " ___vampire_ has summoned",
        " me to __vampire_",
        " on %vam business."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "%qdt:",
        " _vampire_ has sent",
        " me to ___mondung_ to slay a",
        " vampire ancient called _vampname_.",
        " After slaughter time, I am to take some",
        " very special _vampproof_ as proof of the",
        " kill and return back to __vampire_",
        " in =1stparton_ nights."
      ]
    }
  ]
};
