// Translated from vendor/dfu-quests/Quests/N0B00Y09.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B00Y09",
  "title": "Research Notes",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B00Y09.txt",
  "sheet": {
    "objectives": [
      {
        "id": "research",
        "text": "Collect the research from _scholar_ at __scholar_ in ___scholar_. Beware the Necromancers.",
        "done": {
          "task": "_S.06_"
        },
        "mark": "_scholar_"
      },
      {
        "id": "brotherhood",
        "text": "Hear what _db_ of the Dark Brotherhood offers for the research at __db_ in ___db_",
        "optional": true,
        "open": {
          "any": [
            {
              "task": "_S.15_"
            },
            {
              "task": "_S.16_"
            }
          ]
        },
        "done": {
          "task": "_S.07_"
        },
        "mark": "_db_"
      },
      {
        "id": "return",
        "text": "Bring _scholar_'s research back to _qgiver_ in ___qgiver_",
        "open": {
          "task": "_S.06_"
        },
        "done": {
          "any": [
            {
              "task": "_S.12_"
            },
            {
              "task": "_S.13_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "research",
        "text": "_db_ of the Dark Brotherhood asks for _scholar_'s research.",
        "choices": [
          {
            "id": "brotherhood",
            "text": "Give the research to the Dark Brotherhood",
            "sets": "_S.08_"
          },
          {
            "id": "guild",
            "text": "Keep it for the Guild",
            "sets": "_nononono_"
          }
        ]
      }
    ],
    "success": "loyal",
    "outcomes": [
      {
        "id": "double",
        "text": "The Brotherhood paid for the research, and the Guild paid for the forgery you brought it.",
        "on": {
          "task": "_S.13_"
        },
        "pay": "double",
        "standing": {
          "The_Dark_Brotherhood": 3,
          "The_Mages_Guild": -3
        }
      },
      {
        "id": "sold",
        "text": "You sold _scholar_'s research to the Dark Brotherhood, and the Guild got nothing.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "betrayal",
        "standing": {
          "The_Dark_Brotherhood": 5,
          "The_Mages_Guild": -5
        }
      },
      {
        "id": "pocketed",
        "text": "You took the Brotherhood's gold and its forgery, and never went back to the Guild.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "betrayal",
        "standing": {
          "The_Dark_Brotherhood": 3,
          "The_Mages_Guild": -5
        }
      },
      {
        "id": "refused",
        "text": "You refused the Dark Brotherhood to its face and brought the research home.",
        "on": {
          "all": [
            {
              "task": "_S.12_"
            },
            {
              "task": "_nononono_"
            }
          ]
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 3,
          "The_Dark_Brotherhood": -3
        }
      },
      {
        "id": "loyal",
        "text": "_scholar_'s research is safe in the Guild's hands.",
        "on": {
          "task": "_S.12_"
        },
        "pay": "standard",
        "standing": {
          "The_Mages_Guild": 2
        }
      },
      {
        "id": "failed",
        "text": "_scholar_'s research never reached the Guild.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MagesGuild"
  },
  "cast": {
    "_dbgold_": {
      "item": "gold"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_db_": {
      "person": "face 78 faction The_Dark_Brotherhood female local"
    },
    "_scholar_": {
      "person": "factiontype Temple remote anyInfo 1017"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 1 2"
    },
    "_S.02_": {
      "clock": "01:40 13:20"
    },
    "_S.05_": {
      "clock": "06:40 23:20"
    },
    "_hunter_": {
      "foe": "is Orc_shaman"
    }
  },
  "stages": [
    {
      "head": "Item research1 letter used 1015",
      "do": []
    },
    {
      "head": "Item letter34 letter used 1011",
      "do": []
    },
    {
      "head": "Item letter35 letter used 1012",
      "do": []
    },
    {
      "head": "Item research2 letter used 1016",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "pick one of _letter_ _letter_ _S.04_ _S.04_ ",
        "repute with _db_ exceeds 10 do _S.00_ ",
        "letter34 used do _S.15_ ",
        "letter35 used do _S.16_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "start timer _S.02_ ",
        "clear _letter_ "
      ]
    },
    {
      "head": "until _S.00_ performed:",
      "do": [
        "dialog link for person _db_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "give pc letter34 notify 1022 "
      ]
    },
    {
      "head": "_letter_ task:",
      "do": [
        "start timer _S.05_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "give pc letter35 notify 1022 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _scholar_ ",
        "get item research1 ",
        "say 1013 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting research1 and _db_ clicked ",
        "prompt 1014 yes _S.08_ no _nononono_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "pick one of _S.10_ _S.11_ ",
        "change repute with _db_ by +10 "
      ]
    },
    {
      "head": "_nononono_ task:",
      "do": [
        "get item research1 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "get item research2 ",
        "get item _dbgold_ ",
        "say 1019 ",
        "make _dbgold_ permanent "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "get item _dbgold_ ",
        "say 1018 ",
        "make _dbgold_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "toting research1 and _qgiver_ clicked "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "toting research2 and _qgiver_ clicked "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _S.12_ or _S.13_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "add dialog for person _db_ ",
        "log 1021 step 1 "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "add dialog for person _db_ ",
        "log 1020 step 1 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>           As the premier research institution in the Empire",
        "<ce>            of Tamriel, the Mages Guild employs a number of",
        "<ce>                mystics and scholars all over the land.",
        "<ce>            If we can get a representative of the Guild over",
        "<ce>            to a place within a reasonable distance of here,",
        "<ce>                    the eminent scholar, _scholar_,",
        "<ce>            has agreed to share %g3 research. Would you",
        "<ce>                         be available for this?",
        "                                     <--->",
        "<ce>                     The Mages Guild of ___qgiver_",
        "<ce>            has an exciting opportunity to benefit from the",
        "<ce>              work of the renowned researcher and scholar,",
        "<ce>                   _scholar_. %G has agreed to donate",
        "<ce>              some of %g3 research to the Guild if we send",
        "<ce>                 someone to ___scholar_ to pick it up.",
        "<ce>                 Not surprisingly, %g fears Necromancer",
        "<ce>             intervention. I take it that you're as excited",
        "<ce>                 about this possibility as I am, %pct?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  That's rather disappointing, %pct.",
        "<ce>             If I were in better condition, I'd jump at the",
        "<ce>                  chance to meet the great _scholar_.",
        "<ce>                    You're wasting your youth, %pct."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   Grand, just grand. Now, _scholar_",
        "<ce>                  is staying in ___scholar_ in a place",
        "<ce>                    called __scholar_ for just a few",
        "<ce>              days. The danger is the Necromancers. Those",
        "<ce>               reprobate spellslingers are interested in",
        "<ce>                      getting to _scholar_ and %g3",
        "<ce>            research. I will give you =queston_ days to get",
        "<ce>                         to _scholar_ and back",
        "<ce>                 before I send someone else. Good luck."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>              Oh, this is brilliant stuff. I guess those",
        "<ce>               damned Necromancers were not too difficult",
        "<ce>               to handle, at least, not for you. Spiffing",
        "<ce>                               job, %pct."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Maybe that _scholar_ is a celebrity to scholar types, but %g's just a =scholar_.",
        "<--->",
        "It's an honor for ___scholar_ to host the renowned _scholar_'s visit to %reg."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Necromancers will be the dominant magical power in Tamriel in a few years.",
        "<--->",
        "The Mages Guild is unable to defend itself against the Necromancers."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_scholar_'s research will help the Mages Guild in a number of ways.",
        "<--->",
        "The Necromancers didn't seem to get their hands on _scholar_ ... or did they?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Well, if it isn't the %ra who brought us that manuscript. How are you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                 As you haven't got the manuscript you",
        "<ce>                 swore you would retrieve, I see little",
        "<ce>                   point in conversing with you. Take",
        "<ce>                        your business elsewhere."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Mages Guild of ___qgiver_",
        " has sent me to ___scholar_",
        " where _scholar_, a renowned",
        " scholar, is staying at a place",
        " called __scholar_. I am",
        " to avoid the agents of the Necromancers,",
        " get _scholar_'s research",
        " from %g2 and return to the Mages Guild in",
        " no more than =queston_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "                                __db_",
        "                                 ___db_",
        " ",
        " ",
        " ",
        " Dear Old %pcf,",
        " ",
        "     Well done, %pcf. _scholar_",
        " was characteristically pigheaded about giving",
        " us %g3 research notes, but %g'd be pleased",
        " as a pumpkin to give it to a \"representative\"",
        " of the right-minded Mages Guild.",
        " ",
        "     You'll have a lovely bit of gold waiting",
        " for you here in ___db_ when you",
        " get here with the notes.",
        " ",
        " ",
        " ",
        "                               Yours,",
        " ",
        " ",
        "                               _db_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%pcn,",
        " ",
        " ",
        "     Do not make an enemy of the Dark Brotherhood.",
        " We can be great help to one another, but you could",
        " not wish for a worse enemy. When you have",
        " _scholar_'s research paper, bring it to",
        " me here at __db_ in ___db_.",
        " ",
        "     Fail not, or the wrath of Mephala, Queen of",
        " Oblivion be on you.",
        " ",
        " ",
        "                             _db_"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                  You're the %ra the Mages Guild sent",
        "<ce>                over to protect my work, yes? Marvelous",
        "<ce>                to meet you, my child. Here's the bally",
        "<ce>                  thing. Good luck getting past those",
        "<ce>                    infernal Necromancers with it. I",
        "<ce>                          certainly couldn't."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                        Do you give _scholar_'s",
        "<ce>                          work to _db_ of the",
        "<ce>                           Dark Brotherhood?"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "The manner by which the diastolic pressure",
        " of any two scarce commodities (creating a",
        " type of propulsion with no moving parts",
        " and virtual silence) has been postulated",
        " by thyrionic mathematicians for many years.",
        " In conventional thinking, the default",
        " parameters of any formula (objectively",
        " speaking, it is essential to remember that",
        " objectivity is indeed subjective) will",
        " always return to what Mornthaur called the",
        " \"back medium.\" However, starting with a",
        " grid of complex numbers that more than covers",
        " the unit circle and three cube roots of one,",
        " we can backtrace, by uptracking the negative",
        " \"half numbers,\" and create an infinite basin",
        " with dual natures of blackness and whiteness.",
        " The rate of adiabatic cooling or warming in",
        " unsaturated air can thus be made directly",
        " proportional to the fourth power of its",
        " absolute temperature."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "When white light is passed through a gas",
        " under a medium dense gas at a high temperature,",
        " a dynamic thermal instability occurs. Since",
        " magicka is usually a very faint source of",
        " illumination, gases, under much greater",
        " pressure, are forced to combine with degenerated",
        " matter, creating dual forces, beyond and",
        " beneath. The end result is a quasi-horizontal",
        " chonolith composed of anastomosing ductoliths,",
        " whose distal ends curl like a harpolith, thin",
        " like a sphenolith, or bulge discordantly like",
        " an akmolith or ethmolith. There are thus five",
        " elements that must be contributed towards a",
        " universal confederation of what Galerion",
        " Vanus called \"gray matter\" -- perception,",
        " evidence, essense, morality, and extraction."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "_scholar_ is only one of the most-respected scholars in Tamriel.",
        "<--->",
        "_scholar_ is a =scholar_, a very well-respected scholar.",
        "<--->",
        "_scholar_ is only going to be visiting %reg for a short time.",
        "<--->",
        "One of the finest minds of the third era, so they say.",
        "<--->",
        "_scholar_ would definitely agree that %g's a genius.",
        "<--->",
        "_scholar_ is a typical intellectual: no idea of what's going on.",
        "<--->",
        "_scholar_'s very clever, but %g3 brains sometimes go to %g3 head.",
        "<--->",
        "Talk to _db_ over in ___db_ -- %g's been asking about _scholar_ too.",
        "<--->",
        "A =db_ in __db_ was asking about _scholar_ as well."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                  What a thoughtful gift. I hope your",
        "<ce>                Mages Guild pals aren't too upset about",
        "<ce>                 losing it. What would they know about",
        "<ce>                 practical application of dry research",
        "<ce>               anyhow? Here, take _dbgold_ gold for your",
        "<ce>                 trouble. Buy yourself something nice."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                 How kind. The Dark Brotherhood would",
        "<ce>               gratefully offer you _dbgold_ gold pieces",
        "<ce>                for your service. In addition, here's a",
        "<ce>                little something I whipped together that",
        "<ce>                should keep you from getting in trouble",
        "<ce>                      with _qgiver_ and the other",
        "<ce>                 Mages Guild members. All research notes",
        "<ce>                look alike anyhow. When they don't yield",
        "<ce>                results, the Guild will just throw more",
        "<ce>                assistants at it or give up the project",
        "<ce>                  in embarrassment. The Mages Guild is",
        "<ce>                  simply a tedious pack of researchers",
        "<ce>                   who don't have to worry about gold",
        "<ce>                  and thus are never happier than when",
        "<ce>                     they are doing pointless work."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I received a threatening letter from",
        " _db_ of the Dark Brotherhood,",
        " telling me to bring _scholar_'s",
        " research paper to __db_ in",
        " ___db_ instead of the Mages Guild."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " _db_ of the Dark Brotherhood",
        " sent me a letter, congratulating me on my",
        " guile, and telling me that %g would be at",
        " a place called __db_ in ___db_",
        " with a gold reward for bringing the",
        " research paper to %g2 instead of the",
        " Mages Guild."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                     A young lad with fierce eyes",
        "<ce>                      hands you a letter and runs",
        "<ce>                         away into the alleys."
      ]
    }
  ],
  "order": [
    "task:0",
    "task:1",
    "task:2",
    "task:3",
    "cast:_dbgold_",
    "cast:_gold_",
    "cast:_qgiver_",
    "cast:_db_",
    "cast:_scholar_",
    "cast:_queston_",
    "cast:_S.02_",
    "cast:_S.05_",
    "cast:_hunter_",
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
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22"
  ]
};
