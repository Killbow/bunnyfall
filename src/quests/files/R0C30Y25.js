// Translated from vendor/dfu-quests/Quests/R0C30Y25.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C30Y25",
  "title": "The Thieves Gang",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C30Y25.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Take the gold bar to _contact_ at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        }
      },
      {
        "id": "thieves",
        "text": "Track down _qgenemy_, who set the thieves on you",
        "optional": true,
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.11_"
        }
      },
      {
        "id": "return",
        "text": "Bring the _item2_ back to _questgiver_ in ___questgiver_",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _item2_ is home, and _questgiver_ added a magic _item3_ to your gold.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _item2_ never came back to _questgiver_.",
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
    "_item1_": {
      "item": "gold_bar"
    },
    "_item2_": {
      "item": "magic_item"
    },
    "_letter_": {
      "item": "letter used 1021"
    },
    "_item3_": {
      "item": "magic_item"
    },
    "_map_": {
      "item": "letter used 1035"
    },
    "_questgiver_": {
      "person": "face 72 group Questor"
    },
    "_contact_": {
      "person": "faction Dancers remote"
    },
    "_qgenemy_": {
      "person": "face 1 faction The_Thieves_Guild remote anyInfo 1015 rumors 1016"
    },
    "_thievesguild_": {
      "place": "remote house1"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 1 4"
    },
    "_2ndparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_thief_": {
      "foe": "is 2 Nightblade"
    },
    "_F.01_": {
      "foe": "is Thief"
    },
    "_guards_": {
      "foe": "is Rogue"
    }
  },
  "stages": [
    {
      "head": "Place totambuCoven permanent MyrkwasaCoven",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for location _thievesguild_ person _qgenemy_ ",
        "start timer _1stparton_ ",
        "log 1010 step 0 ",
        "get item _item1_ ",
        "pick one of _yesmap_ _nomap_ _nomap_ _nomap_ ",
        "_map_ used do _readmap_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _item2_ and _questgiver_ clicked ",
        "give pc _reward_",
        "give pc _item3_ ",
        "end quest "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _2ndparton_ ",
        "when _1stparton_ and not _pchasitem2_ ",
        "make _item1_ permanent ",
        "make _item2_ permanent ",
        "change repute with _questgiver_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "variable _qgclicked_",
      "do": []
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _item1_ and _contact_ clicked ",
        "create foe _thief_ every 10 minutes 3 times with 100% success ",
        "get item _item2_ ",
        "say 1011 "
      ]
    },
    {
      "head": "variable _1stparton_",
      "do": []
    },
    {
      "head": "variable _pchasitem1_",
      "do": []
    },
    {
      "head": "_pchasitem2_ task:",
      "do": [
        "pc at _thievesguild_ set _S.10_ ",
        "start timer _2ndparton_ "
      ]
    },
    {
      "head": "variable yes",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _thief_ ",
        "give item _letter_ to _thief_ ",
        "say 1020 ",
        "have _item2_ set _pchasitem2_ "
      ]
    },
    {
      "head": "variable _no_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "give item _item2_ to _F.01_ ",
        "restrain foe _F.01_ ",
        "place foe _F.01_ at _thievesguild_ "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "injured _F.01_ ",
        "create foe _guards_ every 2 minutes 6 times with 50% success ",
        "say 1030 ",
        "change repute with _qgenemy_ by -20 "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_yesmap_ task:",
      "do": [
        "give item _map_ to _F.01_ "
      ]
    },
    {
      "head": "variable _nomap_",
      "do": []
    },
    {
      "head": "_readmap_ task:",
      "do": [
        "reveal totambuCoven in province 46 at 423290 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              I need someone to bring a certain item to a",
        "<ce>                    contact of mine in ___contact_.",
        "<ce>              You will receive an item in return. If you",
        "<ce>              bring that item back to me, I will be happy to",
        "<ce>                 reward you with _reward_ gold pieces.",
        "<ce>                             Do you agree?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                No? What a shame. I was prepared to be",
        "<ce>                            quite generous."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Very good. Take this bar of gold",
        "<ce>                  and bring it to a certain =contact_",
        "<ce>                  called _contact_ in a place called",
        "<ce>                      __contact_ in ___contact_.",
        "<ce>                    You will need to move quickly.",
        "<ce>                    _contact_ isn't in the habit of",
        "<ce>                 waiting around for laggard couriers.",
        "<ce>                  Very well, good luck to you, %pcf.",
        "<ce>              I will expect you back in =1stparton_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                Please don't bother me again unless you",
        "<ce>                 have the item I sent you to pick up."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Excellent, %pcf, you've returned",
        "<ce>            with my enchanted _item2_ as promised. I heard",
        "<ce>              that you ran into some trouble on the road,",
        "<ce>              and I was beginning to worry that you were",
        "<ce>              lost to us.  As a token of my appreciation",
        "<ce>           for a job well done, I am adding a magic _item3_",
        "<ce>              to the _reward_ gold I originally promised.",
        "<ce>              I am sure we will make use of your services",
        "<ce>                 again in the near future. Thank you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There was this =contact_ here recently asking if I'd seen a %ra.",
        "<--->",
        "Some =contact_ was looking for a %ra with a _item1_ a while back."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Well, _questgiver_ is, I've heard, furious at some %ra mercenary.",
        "<--->",
        "_questgiver_ is still relying on mercenaries and I've heard %g's been burned."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear that _questgiver_ finally got some _item2_ %g needed.",
        "<--->",
        "_questgiver_ has been singing the praises of a certain %ra mercenary."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "And what can I do for you, my brave young courier?",
        "<--->",
        "I'd be happy to help out my favorite courier any way I can."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>              The delivery was obviously too ... complex,",
        "<ce>                  eh? Ah, the vapidity of %ra youth.",
        "<ce>                          Leave me now, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " ___questgiver_ has sent me to",
        " an associate of %g3, _contact_",
        " of __contact_, ___contact_,",
        " with a bar of gold. I need to have the",
        " gold in _contact_'s hands and",
        " be back in __questgiver_ in",
        " =1stparton_ days to get my _reward_",
        " gold pieces from",
        " _questgiver_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      Marvelous, %pcf. I do adore",
        "<ce>                gold, don't you? Well, you'll get your",
        "<ce>              share once you've returned this particular",
        "<ce>                       _item2_ to _questgiver_.",
        "<ce>                  I hope you remember the way back to",
        "<ce>                            ___questgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "_qgenemy_ ... I think %g's from __thievesguild_.",
        "<--->",
        "_qgenemy_?  Ask around __thievesguild_.  Someone should know %g2."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>   _qgenemy_ is involved in most shady dealings in __thievesguild_.",
        "<ce>    Try _thievesguild_ -- that's where %g spends most of %g3 time."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>          As you fend off your assailant, you feel something",
        "<ce>              brush against you from behind.  You glimpse",
        "<ce>            a figure running away before your attention is",
        "<ce>             forcibly returned to keeping yourself alive."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "=thief_,",
        " ",
        " The mark is a %ra named %pcn,",
        " who will pick up a _item2_ from",
        " __contact_.  Bring the _item2_",
        " to me.  The courier is of no importance,",
        " dead or alive.",
        " ",
        "<ce>                               _qgenemy_"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>            %oth, who are you and how did you get in here?!",
        "<ce>          You must be that damned courier of _questgiver_'s!",
        "<ce>          I knew I should have had =thief_ kill you.  My soft",
        "<ce>            heart, always getting me in trouble ... Guards!",
        "<ce>                         Kill this intruder!!"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                 The parchment describes the location",
        "<ce>                 of the Coven of the Tide in Myrkwasa,",
        "<ce>                           whatever that is."
      ]
    }
  ],
  "order": [
    "cast:_reward_",
    "cast:_item1_",
    "cast:_item2_",
    "cast:_letter_",
    "cast:_item3_",
    "cast:_map_",
    "cast:_questgiver_",
    "cast:_contact_",
    "cast:_qgenemy_",
    "cast:_thievesguild_",
    "task:0",
    "cast:_1stparton_",
    "cast:_2ndparton_",
    "cast:_thief_",
    "cast:_F.01_",
    "cast:_guards_",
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
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17"
  ]
};
