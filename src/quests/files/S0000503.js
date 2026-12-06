// Translated from vendor/dfu-quests/Quests/S0000503.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000503",
  "title": "Former Student Part III",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000503.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Meet _rebel_ at _tavern_ in __tavern_ in ____tavern_",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.03_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "map",
        "text": "Steal the map to ___itemdung_ from the Mages Guild of __magesguild_",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.32_"
        },
        "mark": "_magesguild_"
      },
      {
        "id": "key",
        "text": "Find the _key_ to ___itemdung_ in ___keydung_",
        "open": {
          "task": "_spouse_"
        },
        "done": {
          "task": "_house1_"
        },
        "mark": "_keydung_"
      },
      {
        "id": "rejoin",
        "text": "Meet _rebel_ back at _tavern_ in __tavern_",
        "open": {
          "step": 2
        },
        "done": {
          "task": "_S.19_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "hoard",
        "text": "Brave ___itemdung_ with _rebel_ and win its hoard",
        "open": {
          "task": "_S.19_"
        },
        "done": {
          "item": "_item_"
        },
        "mark": "_itemdung_",
        "reread": "fb1025i"
      }
    ],
    "outcomes": [
      {
        "id": "shared",
        "text": "You handed _rebel_ the _item_ and he vanished with a cheery farewell; the rest of the hoard is yours.",
        "on": {
          "task": "_S.28_"
        },
        "pay": "own"
      },
      {
        "id": "kept",
        "text": "You kept the _item_ for yourself, and _rebel_ turned his magic on you for it.",
        "on": {
          "task": "_S.29_"
        },
        "pay": "own"
      },
      {
        "id": "declined",
        "text": "You turned down _rebel_'s raid on the Mages Guild.",
        "on": {
          "task": "_target_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The hoard of ___itemdung_ was never won.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_letter_": {
      "item": "letter"
    },
    "_item_": {
      "item": "magic_item"
    },
    "_map_": {
      "item": "letter used 1030"
    },
    "_I.03_": {
      "item": "magic_item"
    },
    "_I.04_": {
      "item": "magic_item"
    },
    "_I.05_": {
      "item": "gold"
    },
    "_key_": {
      "item": "item class 10 subclass 11"
    },
    "_rebel_": {
      "person": "face 1 named Baltham_Greyman"
    },
    "_dummy_": {
      "person": "face 249 group Spellcaster remote"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_magesguild_": {
      "place": "remote magery"
    },
    "_itemdung_": {
      "place": "remote dungeon"
    },
    "_keydung_": {
      "place": "remote dungeon"
    },
    "_L.05_": {
      "place": "remote dungeon"
    },
    "_S.00_": {
      "clock": "1.00:00"
    },
    "_S.02_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_S.10_": {
      "clock": "00:00 0 flag 1 range 0 2"
    },
    "_S.11_": {
      "clock": "00:01"
    },
    "_keytime_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_S.21_": {
      "clock": "6.22:40 0 flag 1 range 0 1"
    },
    "_S.31_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guards_": {
      "foe": "is 3 Mage"
    },
    "_guardian_": {
      "foe": "is Battle_mage"
    },
    "_F.03_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _S.00_ ",
        "give item _I.05_ to _guardian_ ",
        "give item _I.04_ to _guardian_ ",
        "give item _I.03_ to _guardian_ ",
        "give item _item_ to _guardian_ ",
        "pc at _magesguild_ set _S.04_ ",
        "pc at _itemdung_ set _S.16_ ",
        "_map_ used do _readmap_ ",
        "place foe _guardian_ at _itemdung_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "place item _map_ at _magesguild_ ",
        "start timer _S.02_ ",
        "have _letter_ set _S.01_ ",
        "give pc _letter_ notify 1070 "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "take _letter_ from pc ",
        "log 1020 step 0 ",
        "place npc _rebel_ at _tavern_ ",
        "restore _rebel_"
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _rebel_ ",
        "start task _S.18_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked item _item_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.21_ and not _S.19_ ",
        "when _S.02_ and not _S.08_ "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "start timer _S.10_ ",
        "log 1021 step 1 ",
        "say 1042 ",
        "add _rebel_ face ",
        "hide npc _rebel_",
        "stop timer _S.02_"
      ]
    },
    {
      "head": "_target_ task:",
      "do": [
        "say 1041 ",
        "remove log step 0"
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "say 1044 ",
        "restrain foe _guards_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.32_ and not _S.04_ ",
        "start timer _keytime_ ",
        "prompt 1045 yes _spouse_ no _S.14_ ",
        "drop _rebel_ face ",
        "change repute with _dummy_ by -15 ",
        "stop timer _S.10_"
      ]
    },
    {
      "head": "_spouse_ task:",
      "do": [
        "place item _key_ at _keydung_ ",
        "reveal _keydung_ ",
        "log 1023 step 2 ",
        "say 1046 ",
        "restore _rebel_"
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "log 1022 step 2 ",
        "say 1047 ",
        "clear _S.03_"
      ]
    },
    {
      "head": "_house1_ task:",
      "do": [
        "clicked item _key_ ",
        "say 1050 ",
        "clear _S.03_"
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "have _key_ set _S.25_ "
      ]
    },
    {
      "head": "_keytime_ task:",
      "do": [
        "start timer _S.21_ ",
        "place npc _rebel_ at _tavern_",
        "restore _rebel_"
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "prompt 1040 yes _S.08_ no _target_ "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.03_ and _house1_ and _spouse_ ",
        "when _S.14_ and _S.03_ ",
        "start timer _S.31_",
        "stop timer _keytime_ ",
        "say 1051 ",
        "hide npc _rebel_ ",
        "add _rebel_ face "
      ]
    },
    {
      "head": "variable _S.20_",
      "do": []
    },
    {
      "head": "variable _S.21_",
      "do": []
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "when _S.31_ and not _S.30_ ",
        "when _S.10_ and not _S.12_ ",
        "say 1071 "
      ]
    },
    {
      "head": "_readmap_ task:",
      "do": [
        "reveal _itemdung_ "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "when _S.16_ and not _S.25_ ",
        "reveal _L.05_ ",
        "say 1052 ",
        "teleport pc to _L.05_ ",
        "unset _S.24_ "
      ]
    },
    {
      "head": "variable _S.25_",
      "do": []
    },
    {
      "head": "_hitguardian_ task:",
      "do": [
        "injured _guardian_ ",
        "say 1053 "
      ]
    },
    {
      "head": "_S.27_ task:",
      "do": [
        "killed 1 _guardian_ "
      ]
    },
    {
      "head": "_S.28_ task:",
      "do": [
        "take _item_ from pc ",
        "say 1055 "
      ]
    },
    {
      "head": "_S.29_ task:",
      "do": [
        "create foe _F.03_ every 0 minutes 1 times with 100% success ",
        "say 1056 ",
        "make _item_ permanent "
      ]
    },
    {
      "head": "_S.30_ task:",
      "do": [
        "when _S.05_ and not _S.16_ ",
        "prompt 1054 yes _S.28_ no _S.29_ ",
        "drop _rebel_ face "
      ]
    },
    {
      "head": "variable _S.31_",
      "do": []
    },
    {
      "head": "_S.32_ task:",
      "do": [
        "clicked item _map_ ",
        "create foe _guards_ every 0 minutes 1 times with 100% success ",
        "start timer _S.11_ ",
        "say 1043 "
      ]
    },
    {
      "head": "_S.33_ task:",
      "do": [
        "when _S.06_ or _S.22_ or _S.31_ or _S.28_ ",
        "make _I.05_ permanent ",
        "make _I.04_ permanent ",
        "make _I.03_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.34_ task:",
      "do": [
        "when _S.19_ and _S.14_ ",
        "get item _key_ "
      ]
    },
    {
      "head": "_S.35_ task:",
      "do": [
        "killed _F.03_",
        "make _I.05_ permanent ",
        "make _I.04_ permanent ",
        "make _I.03_ permanent ",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have received a mysterious summons",
        " to _tavern_ in __tavern_",
        " in ____tavern_, I believe by my friend _rebel_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I have agreed to help _rebel_",
        " \"liberate\" a map to ___itemdung_",
        " from the Mages Guild of __magesguild_."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " We have retrieved the map.  _rebel_",
        " has another matter to attend to, so",
        " I will meet him back in _tavern_",
        " in =keytime_ days."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%qdt:",
        " We have retrieved the map.  I have",
        " offered to go to ___keydung_",
        " to find a special _key_ which we",
        " need to enter ___itemdung_.",
        " I will meet _rebel_ back in",
        " _tavern_ in =keytime_ days."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                    A tattered map to ___itemdung_."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>               It was good of you to come.  I have a new",
        "<ce>             project that I think you might be interested",
        "<ce>               in.  It will involve a little raid on our",
        "<ce>                 friends at the Mages Guild, however.",
        "<ce>                           What do you say?"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                Have it your way.  I thought you and I",
        "<ce>                       were friends, that's all."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>             I knew you couldn't resist!  Here's the plan.",
        "<ce>             For some time now, I have been searching for",
        "<ce>                the location of ___itemdung_, reputedly",
        "<ce>           the resting place of a hoard of magical objects,",
        "<ce>              including one _item_ that I need for my own",
        "<ce>              purposes -- another story for another time.",
        "<ce>             The issue at hand is that I have learned that",
        "<ce>               the Mages Guild of __magesguild_ has come",
        "<ce>               into possession of a map to ___itemdung_.",
        "<ce>           I still have a few friends in the Guild, despite",
        "<ce>             the official ban against me... The Guild has",
        "<ce>             no idea what they have, so it is up to us to",
        "<ce>              liberate the map so that it can be used to",
        "<ce>                          its full potential."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                         Yes, this is the map!"
      ]
    },
    {
      "id": 1044,
      "lines": [
        "<ce>                       _rebel_ raises his staff.",
        "<ce>           \"Ladies, gentlemen, we really must be going now.\"",
        "<ce>               A sphere of light bursts from the staff,",
        "<ce>                     blinding you for an instant."
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>           I think it would be best to separate for the time",
        "<ce>           being, to let this hornet's nest calm down a bit.",
        "<ce>           I have one more matter to attend to before we can",
        "<ce>                   enter ___itemdung_ ... unless you",
        "<ce>                    would like to handle it for me?"
      ]
    },
    {
      "id": 1046,
      "lines": [
        "<ce>          Very well.  ___itemdung_ cannot be entered without",
        "<ce>          the key, a _key_ which I have learned is somewhere",
        "<ce>           in ___keydung_.  Once you get the _key_, meet me",
        "<ce>           in _tavern_ in __tavern_, say, in =keytime_ days."
      ]
    },
    {
      "id": 1047,
      "lines": [
        "<ce>            No matter.  I will need, say, =keytime_ days to",
        "<ce>             take care of this business.  I will meet you",
        "<ce>                    back in __tavern_, at _tavern_,",
        "<ce>                    when I have acquired the key to",
        "<ce>                       ___itemdung_.  Good luck!"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>           This must be the _key_, the key to ___itemdung_."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>          With this _key_ in our possession, we are ready to",
        "<ce>               brave ___itemdung_.  Lead on, my friend!"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                         A hollow voice booms,",
        "<ce>                   \"Intruders are not welcome here!\""
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>              You are too late, _rebel_!  It was a simple",
        "<ce>              matter to follow you to ___itemdung_, once",
        "<ce>              you had found the _key_ for me.  The _item_",
        "<ce>                     is now mine, and mine alone!"
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>             \"Well, friend %pcf, an enjoyable little jaunt,",
        "<ce>             eh?  I'll take the _item_ and be on my way.\"",
        "<ce>                                    ",
        "<ce>                  Do you give the _item_ to _rebel_?"
      ]
    },
    {
      "id": 1055,
      "lines": [
        "<ce>                           Until next time!"
      ]
    },
    {
      "id": 1056,
      "lines": [
        "<ce>                     So, your true colors at last.",
        "<ce>                   I only asked for one small thing,",
        "<ce>                       yet your greed apparently",
        "<ce>                           knows no bounds."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>                   A shadow flits overhead.  A raven",
        "<ce>                  circles, cawing out harshly before",
        "<ce>                      disappearing into the west:",
        "<ce>                                    ",
        "<ce>                          \"No time!  No time!",
        "<ce>                               _tavern_,",
        "<ce>                               __tavern_",
        "<ce>                             ____tavern_!\""
      ]
    },
    {
      "id": 1071,
      "lines": [
        "<ce>                          %pcf, are you lost?",
        "<ce>                         I'm afraid I'll have",
        "<ce>                           to leave you now."
      ]
    }
  ]
};
