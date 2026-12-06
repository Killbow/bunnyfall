// Translated from vendor/dfu-quests/Quests/70C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "70C00Y00",
  "title": "Sanguine's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/70C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Rip the heart from the monk =monster_ in the abandoned temple, ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Meet Sanguine's agent _contact_ at __contact_ in ___contact_ for the _artifact_",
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
        "text": "The pious killjoy =monster_ is dead, the revels can begin again, and Sanguine's _artifact_ is yours.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "_contact_ does not like to wait, and Sanguine does not forgive a spoilt game.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Daedra"
  },
  "cast": {
    "_artifact_": {
      "item": "artifact Sanguine_Rose anyInfo 1014"
    },
    "_questgiver_": {
      "person": "face 112 named Sanguine anyInfo 1011"
    },
    "_contact_": {
      "person": "face 232 faction The_Cabal remote anyInfo 1012"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Monk"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _monster_ at _mondung_ ",
        "create npc _contact_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _contact_ "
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
        "when _qgclicked_ and not _mondead_ ",
        "say 1003",
        "clear _qgclicked_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               Power is such a lovely word, isn't it? It",
        "<ce>               drips from the tongue like honey. If power",
        "<ce>                is your aphrodisiac, I would be ecstatic",
        "<ce>                    to present you with _artifact_.",
        "<ce>                 All you have to do for me in return is",
        "<ce>               punish a perfectly awful priest who dared",
        "<ce>                  to challenge me. Sounds good to you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                        A pox on you, %pcn. How",
        "<ce>                 dare you summon me forth and refuse my",
        "<ce>                generous offer? Pray that I forgive you,",
        "<ce>                          %pcf. Sanguine is an",
        "<ce>                        enemy none should have."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     You won't regret this, %pcf,",
        "<ce>                  provided you fulfill your end of our",
        "<ce>                  agreement. This sanctimonius monk is",
        "<ce>                       not harmless; =monster_ is",
        "<ce>                    %g3 name and %g burned my lovely",
        "<ce>                    worshippers to crisps. Go to the",
        "<ce>                    abandoned temple where %g lurks,",
        "<ce>                          ___mondung_, and rip",
        "<ce>                      %g3 heart from %g3 chest. My",
        "<ce>                         agent, _contact_ will",
        "<ce>                       await you in ___contact_.",
        "<ce>                        _contact_ does not like",
        "<ce>                  to wait so accomplish the murder in",
        "<ce>                  =1stparton_ days or less. I have the",
        "<ce>                 delicious feeling we'll see each other",
        "<ce>                        again, %pcf. I hope so."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  That pietistic reactionary is still",
        "<ce>                      alive and you know it, %pcf.",
        "<ce>                 Don't play games with Sanguine, %pct.",
        "<ce>                       You won't like the rules."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Charmed to meet you, %pcn.",
        "<ce>                        I'm _contact_. Sanguine",
        "<ce>                 must be quite enraptured with you. He",
        "<ce>                      had _artifact_ set aside for",
        "<ce>                  his favored disciples. And now it's",
        "<ce>                 yours. I hope you enjoy it immensely."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "All those orgies that used to go on have been stamped out by =monster_.",
        "<--->",
        "There isn't much to do since =monster_ set a torch to the orgies."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=monster_'s moved on -- %g's looking for dens of decadence to the north.",
        "<--->",
        "Everyone's afraid to do anything at all fun with people like =monster_ around."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Lots of people are happy about =monster_'s death. Just deserts for %g3 ilk.",
        "<--->",
        "The orgies have started up again now that =monster_'s out of the picture."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Sanguine is the Daedra Prince of Lust. Anything in excess is his motto.",
        "<--->",
        "The Daedra Prince of Perversity and Unnatural Sexual Relations, of course."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Just a leering =contact_ %di of here in __contact_.",
        "<--->",
        "_contact_ is the name of a naughty =contact_ in __contact_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>The Sanguine Rose summons a daedra to fight for you.  A risky proposition",
        "<ce>                                at best.",
        "<--->",
        "<ce>The possessor of the Sanguine Rose is supposed to have the power to summon",
        "<ce>                    aid from the plane of Oblivion."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                          =monster_ is dead.",
        "<ce>                       Sanguine will be ecstatic,",
        "<ce>                               you hope."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " Sanguine wants me to murder a",
        " monk named =monster_ in return for",
        " _artifact_. The monk",
        " is in ___mondung_ and must be dead in",
        " =1stparton_ days or less, and I must be",
        " in ___contact_ in",
        " =1stparton_ days to meet with _contact_",
        " at a place called __contact_."
      ]
    }
  ]
};
