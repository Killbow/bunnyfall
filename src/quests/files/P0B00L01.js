// Translated from vendor/dfu-quests/Quests/P0B00L01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B00L01",
  "title": "The Vampire's Letter",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B00L01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "summons",
        "text": "Present the summons to _vampire_ at __vampire_ in ___vampire_",
        "open": {
          "task": "_S.12_"
        },
        "done": {
          "task": "_vampclicked_"
        },
        "mark": "_vampire_"
      },
      {
        "id": "deliver",
        "text": "Deliver _vampire_'s letter to _pawn_ at __pawn_ in ___pawn_. Meet at night.",
        "open": {
          "task": "_vampclicked_"
        },
        "done": {
          "task": "_npcclicked_"
        },
        "mark": "_pawn_"
      },
      {
        "id": "report",
        "text": "Return to _vampire_ at __vampire_",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_S.11_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_pawn_ has the letter, and the night patrols of %reg will not be doubled.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_pawn_ never had the letter from your hand.",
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
    "_letter_": {
      "item": "letter used 1013"
    },
    "_vampire_": {
      "person": "factiontype Vampire_Clan local anyInfo 1011 rumors 1012"
    },
    "_pawn_": {
      "person": "group Group_5.0 remote anyInfo 1014 rumors 1015"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 1 2"
    }
  },
  "stages": [
    {
      "head": "Item letter36 letter used 1020",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for person _vampire_ ",
        "dialog link for person _pawn_ ",
        "letter36 used do _S.12_ ",
        "have letter36 set _S.13_ ",
        "give pc letter36 notify 1021 ",
        "create npc _vampire_ "
      ]
    },
    {
      "head": "variable _pcgetsgold_",
      "do": []
    },
    {
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "variable _S.03_",
      "do": []
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _letter_ and _pawn_ clicked ",
        "say 1010 ",
        "change repute with _vampire_ by +5 "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "toting letter36 and _vampire_ clicked ",
        "add dialog for person _pawn_ ",
        "log 1025 step 1 ",
        "get item _letter_ ",
        "say AcceptQuest ",
        "create npc _pawn_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_vampsecondclick_ task:",
      "do": [
        "clicked npc _vampire_"
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _vampsecondclick_ and not _npcclicked_ ",
        "clear _S.11_ _vampsecondclick_ _clearclick_"
      ]
    },
    {
      "head": "variable _S.09_",
      "do": []
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _vampsecondclick_ ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "add dialog for person _vampire_ ",
        "log 1026 step 0 "
      ]
    },
    {
      "head": "_S.13_ task:",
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
        "<ce>                                Do you",
        "<ce>                         have a few nights free",
        "<ce>                               for %vam?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      No was not the answer I was",
        "<ce>                     anticipating. Try to make some",
        "<ce>                        time and effort for %vam",
        "<ce>                       in the future, whelp. You",
        "<ce>                          would not like being",
        "<ce>                               abandoned."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                      %pcf, I need you to deliver",
        "<ce>                      a letter to an ally of %vam.",
        "<ce>               _pawn_ will wait for you for no more than",
        "<ce>                    =1stparton_ nights at __pawn_ in",
        "<ce>                 ___pawn_. Do not miss the appointment.",
        "<ce>           I will expect you back here in =1stparton_ nights.",
        "<ce>                                Goodbye."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         Until my letter is in",
        "<ce>                            _pawn_'s sweaty",
        "<ce>                       hands, I'm not interested",
        "<ce>                           in talking, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 Thank you for delivering that letter",
        "<ce>                    so promptly, %pcf. It was rather",
        "<ce>                   important. I have also been busy.",
        "<ce>                      Take this _reward_ as a gift",
        "<ce>                          for a job well done."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "That =pawn_ in __pawn_ is waiting for someone. Someone who's arriving at night.",
        "<--->",
        "They say the %t is finally going to do something about the vampire menace."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That nervous =pawn_ finally left __pawn_. Must've missed %g3 nighttime meeting.",
        "<--->",
        "That =vampire_ in __vampire_ was muttering about that %ra %g's always with."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The %rt apparently changed %g3 mind about the existence of vampires in %reg.",
        "<--->",
        "The %rt was going to put more guards out at night, but changed %g3 mind."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Salutations, %pcf. I hope _pawn_ was sufficiently polite to you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      When I sent you to _pawn_,",
        "<ce>                   I expected you to go to %g2, %pcf.",
        "<ce>                        Don't ... make me angry."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                        Yes, my name is _pawn_.",
        "<ce>                          Y-you must be %pcn.",
        "<ce>                          Tell _vampire_ that",
        "<ce>                   I'll take care of everything. Make",
        "<ce>                   sure %g knows I'm loyal. Nothing's",
        "<ce>                     changed. Thank you. I'll make",
        "<ce>                        sure everything's fine."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_vampire_?  A very charming =vampire_ who stays at __vampire_, I believe.",
        "<--->",
        "_vampire_ is that =vampire_ at __vampire_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_vampire_ is one of %vam vampires.",
        "<--->",
        "_vampire_ is a mentor, a fairly young member of %vam bloodline."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_pawn_,",
        " ",
        "   We have heard that once again the %t",
        " is considering increasing the number of",
        " patrols in %reg during the night",
        " to combat the unexplained attacks. %t",
        " %rt will be receiving a visitor",
        " from %vam so this situation will",
        " be reasonably resolved.",
        "   Please assist in this matter as per",
        " the usual plan. %vam are not",
        " amused that we must continually address",
        " this same potential problem.",
        "   The %t's family has grown quite",
        " healthy incidentally. Not a coincidence.",
        " Or a situation without a remedy.",
        " ",
        "<ce>                              -- _vampire_"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_pawn_ is a nervous =pawn_ at __pawn_, %di of here.",
        "<--->",
        "_pawn_ is the name of that =pawn_ I saw at __pawn_. That's to the %di."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "_pawn_ is a pawn of %vam vampires, who operates out of __pawn_.",
        "<--->",
        "That =pawn_ is an ally of %vam vampires -- %g lives at __pawn_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%pcn,",
        "    %vam summon you",
        " to ___vampire_. Look for",
        " me there and present this",
        " letter.",
        " ",
        " With dying breath,",
        "<ce>                               _vampire_"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      You have received a letter."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "%qdt:",
        " _vampire_ of %vam in",
        " __vampire_, ___vampire_",
        " has sent me to bring a letter",
        " to some sort of =pawn_ in",
        " ___pawn_ with the unfortunate",
        " name of _pawn_. It is apparently",
        " of great importance that I meet %g2",
        " at __pawn_ no later than =1stparton_",
        " nights from now."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "%qdt:",
        " _vampire_ of ___vampire_",
        " has summoned me to __vampire_",
        " on %vam business."
      ]
    }
  ],
  "order": [
    "cast:_reward_",
    "cast:_letter_",
    "task:0",
    "cast:_vampire_",
    "cast:_pawn_",
    "cast:_1stparton_",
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
    "task:16"
  ]
};
