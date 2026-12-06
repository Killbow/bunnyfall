// Translated from vendor/dfu-quests/Quests/L0B10Y01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "L0B10Y01",
  "title": "A Fateful Song",
  "switch": "quests.brotherhood",
  "from": "vendor/dfu-quests/Quests/L0B10Y01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Account the bard =monster_, hiding in ___mondung_",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ in ___questgiver_ for your fee",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The bard's requiem is sung, and the duke's daughter will hear no more limericks.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The bard is still singing.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "DarkBrotherhood"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_questgiver_": {
      "person": "face 112 group Questor"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 0 2"
    },
    "_2ndparton_": {
      "clock": "2.18:40 4.04:00 flag 2 range 0 0"
    },
    "_monster_": {
      "foe": "is Bard"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _monster_ at _mondung_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _S.02_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1010 "
      ]
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.02_ ",
        "say 1003",
        "clear _qgclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                Here's a rather amusing accounting that",
        "<ce>               may appeal to your morbid sense of humor.",
        "<ce>                   Seems there's this untalented bard",
        "<ce>                   with a penchant for rude limericks",
        "<ce>                 about former patrons. As it turns out,",
        "<ce>                %g3 knowledge of genealogy was lacking,",
        "<ce>                 and %g sang a song about an incestuous",
        "<ce>                 duke to %g3 new patroness, the duke's",
        "<ce>                daughter. Interested in accounting this",
        "<ce>               uncouth artiste for _reward_ gold pieces?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Did I misunderstand you, or did you",
        "<ce>                  really say no? How do you expect to",
        "<ce>                    appreciate the rich tapestry of",
        "<ce>                    humanity if you don't have time",
        "<ce>                      to butcher a lousy musician?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                I thought it would appeal. Apparently,",
        "<ce>                   the bard is aware of our contract",
        "<ce>                 and is hiding in a dismal hole called",
        "<ce>                              ___mondung_.",
        "<ce>                     Shouldn't be more than a minor",
        "<ce>                   scuffle, but do not let down your",
        "<ce>                   guard. A desperate songster can be",
        "<ce>                  an unpredictable adversary. Be back",
        "<ce>                     in =1stparton_ days to collect",
        "<ce>                    your accounting fee. Good luck."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     I'm willing to bet that bard",
        "<ce>                     is not launched into Oblivion",
        "<ce>                       yet. But you're here. That",
        "<ce>                    seems odd to me. Does it to you?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Ah, did you stay to hear the final",
        "<ce>                note from that boorish instrumentalist?",
        "<ce>                Here's your cut for being the instrument",
        "<ce>                         of the bard's requiem:",
        "<ce>                      _reward_ gold pieces. Enjoy."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I wonder whether that duke really did have incest with his daughter.",
        "<--->",
        "That poor _monster_ couldn't even carry a tune anyhow."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Well, =monster_ may have moved on but we'll always remember %g3 songs.",
        "<--->",
        "I hear that duchess is madder than a magister about the bard getting away."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They say you can still hear =monster_'s mocking song in the breeze at night.",
        "<--->",
        "I, for one, am happy that =monster_'s dead; %g was an awful bore."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Ah, hello, %pcf. 'Tis music to my eyes to see thee again."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      How can I greet thee, %pcf?",
        "<ce>                You have failed to slay the bard. A very",
        "<ce>                   sour note on your record, indeed."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                       You have slain =monster_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Dark Brotherhood has sent me to assassinate",
        " a bard by the name of =monster_ and be",
        " back to _questgiver_ of ___questgiver_",
        " in =1stparton_ days. This bard is apparently",
        " in hiding in a dungeon",
        " called ___mondung_."
      ]
    }
  ]
};
