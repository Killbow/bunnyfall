// Translated from vendor/dfu-quests/Quests/P0B00L06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "P0B00L06",
  "title": "Deadly Knowledge",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/P0B00L06.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet _vamp_ at __vamp_ in ___vamp_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "step": 2
            }
          ]
        }
      },
      {
        "id": "guild",
        "text": "Call on _mg_ at __mg_ in ___mg_",
        "optional": true,
        "open": {
          "task": "_S.14_"
        },
        "done": {
          "any": [
            {
              "task": "_S.05_"
            },
            {
              "step": 3
            }
          ]
        }
      },
      {
        "id": "notes",
        "text": "Take _mage_'s notes from ___mondung_",
        "open": {
          "any": [
            {
              "task": "_vampclicked_"
            },
            {
              "task": "_S.05_"
            }
          ]
        },
        "done": {
          "any": [
            {
              "item": "research1"
            },
            {
              "task": "_S.09_"
            },
            {
              "task": "_S.11_"
            },
            {
              "task": "_S.12_"
            }
          ]
        },
        "mark": "_mondung_"
      },
      {
        "id": "tovamp",
        "text": "Bring the notes to _vamp_ at __vamp_",
        "any": "deliver",
        "open": {
          "task": "_vampclicked_"
        },
        "done": {
          "any": [
            {
              "task": "_S.12_"
            },
            {
              "task": "_S.11_"
            }
          ]
        }
      },
      {
        "id": "toguild",
        "text": "Bring the notes to _mg_ in ___mg_",
        "any": "deliver",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "any": [
            {
              "task": "_S.11_"
            },
            {
              "task": "_S.12_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "notes",
        "text": "Whose hands will _mage_'s notes reach?",
        "choices": [
          {
            "id": "clan",
            "text": "Bring them to _vamp_ of %vam",
            "sets": "_S.12_"
          },
          {
            "id": "guild",
            "text": "Bring them to _mg_ of the Mages Guild",
            "sets": "_S.11_"
          }
        ]
      }
    ],
    "success": "clan",
    "outcomes": [
      {
        "id": "clan",
        "text": "_mage_'s notes are in _vamp_'s hands, and the secrets of %vam stay kept.",
        "on": {
          "task": "_S.12_"
        },
        "pay": "standard"
      },
      {
        "id": "guild",
        "text": "You sold _mage_'s notes to the Mages Guild, and %vam know whose hands carried them.",
        "on": {
          "task": "_S.11_"
        },
        "pay": "betrayal",
        "standing": {
          "The_Mages_Guild": 2
        }
      },
      {
        "id": "failed",
        "text": "_mage_'s notes never left ___mondung_ in your hands.",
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
    "_letter_": {
      "item": "letter used 1010"
    },
    "_mggold_": {
      "item": "gold"
    },
    "_vamp_": {
      "person": "factiontype Vampire_Clan local"
    },
    "_mg_": {
      "person": "faction The_Mages_Guild local"
    },
    "_mage_": {
      "person": "face 1 group Group_5.1 remote"
    },
    "_mondung_": {
      "place": "remote dungeon9"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_2ndparton_": {
      "clock": "00:10 00:30 flag 9 range 0 0"
    },
    "_sorceror_": {
      "foe": "is Sorceror"
    }
  },
  "stages": [
    {
      "head": "Item letter37 letter used 1013",
      "do": []
    },
    {
      "head": "Item research1 letter used 1020",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for person _vamp_ ",
        "dialog link for location _mondung_ person _mg_ ",
        "repute with _mg_ exceeds 15 do _S.04_ ",
        "give item research1 to _sorceror_ ",
        "letter37 used do _S.14_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.15_ ",
        "give pc _letter_ notify 1023 ",
        "place foe _sorceror_ at _mondung_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "change repute with _vamp_ by -10 ",
        "end quest "
      ]
    },
    {
      "head": "_vampclicked_ task:",
      "do": [
        "clicked npc _vamp_ ",
        "reveal _mondung_ ",
        "log 1021 step 2 ",
        "say 1012 "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "give pc letter37 notify 1014 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "start timer _2ndparton_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _mg_ ",
        "reveal _mondung_ ",
        "log 1019 step 3 ",
        "say 1015 "
      ]
    },
    {
      "head": "_contact_ task:",
      "do": [
        "injured _sorceror_ "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _contact_ and _S.05_ ",
        "prompt 1017 yes _S.09_ no _S.10_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "get item research1 ",
        "say 1018 ",
        "restrain foe _sorceror_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _contact_ and not _S.05_ ",
        "say 1016 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "toting research1 and _mg_ clicked ",
        "get item _mggold_ ",
        "say 1022 ",
        "make _mggold_ permanent ",
        "change repute with _vamp_ by -20 ",
        "change repute with _mg_ by +10 ",
        "end quest "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "toting research1 and _vamp_ clicked ",
        "give pc nothing ",
        "end quest "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _vamp_ ",
        "log 1011 step 0 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "add dialog for person _mg_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "start timer _queston_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error: Questtext 1000 Called"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error: Questtext 1001 Called"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error: Questtext 1002 Called"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "Error: Questtext 1003 Called"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Lovely. Did you read this? Of",
        "<ce>                  course you did. What rot. There was",
        "<ce>                   another mage who had similar views",
        "<ce>                    of the vampiric tribes, I cannot",
        "<ce>                   recall his name. You've done well,",
        "<ce>                      young one. Very well indeed."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_mage_ is involved in terrifically important work down in ___mondung_.",
        "<--->",
        "___mondung_ is a grim place, but good for _mage_ to get %g3 work done in peace."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=mage_'s work on vampires apparently has reached the Mages Guild's attention.",
        "<--->",
        "The Archmagister of the Mages Guild himself is studying _mage_'s work."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Tamriel may never know just what poor _mage_ had been working so hard on.",
        "<--->",
        "_mage_ was murdered, they say because %g was working on a charm against daedra."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error: Questtext 1008 Called. Whoopsy"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error: Questtext 1009 Called. My Bad"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "                      __vamp_",
        "                       ___vamp_",
        " ",
        " ",
        " Dear %pcn,",
        " ",
        "      Those doddering, unenlightened",
        " barbarians who call themselves the Mages",
        " Guild are involved in yet another rather-",
        " pointless endeavor. This time, they may,",
        " though accidentally, be on a path toward",
        " breaking the shade and exposing %vam.",
        " It seems inconceivable that the Mages Guild",
        " actually accomplish anything, but we must",
        " make provision for such an eventuality.",
        " ",
        "       Come see me as soon as possible at",
        " the address above.",
        " ",
        "                      Yours in Death,",
        " ",
        " ",
        "                      _vamp_"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I received a letter",
        " from _vamp_ of",
        " %vam in ___vamp_.",
        " I am to meet %g2 in a place",
        " called __vamp_ as",
        " soon as possible."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>               Good evening, kin. The fools at the Mages",
        "<ce>               Guild have blindly stumbled on a few bare",
        "<ce>               facts in their aimless dissections. It is",
        "<ce>               unlikely that they will get anywhere, but",
        "<ce>               the mage who is leading the research is at",
        "<ce>              least wise enough to hide. That, in itself,",
        "<ce>                is enough for our concern. Of course, it",
        "<ce>                     is pointless to hide from %vam",
        "<ce>                        anywhere in %reg. _mage_",
        "<ce>                    is in ___mondung_, a laboratory",
        "<ce>               of sorts. I want you to get the notes for",
        "<ce>                this research and bring them back to me.",
        "<ce>                      _mage_, I understand, keeps",
        "<ce>              the notes on %g3 person under the laughable",
        "<ce>                misconception that they are safe there.",
        "<ce>                Go point out the error in %g3 thinking,",
        "<ce>                                 %pcf."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "My Dear Old %pcn,",
        " ",
        "    Whenever you might find yourself in the",
        " vicinity of ___mg_, your",
        " ubiety at __mg_ would be",
        " most efficacious to our present needs. In",
        " return for your support in an endeavor, I can",
        " offer you the gratification of personal",
        " economonic prosperity and the more sublime",
        " pleasure of aiding your Mages Guild compeers.",
        " ",
        "     I hope to see you very soon.",
        " ",
        " ",
        " ",
        "     Yours and all that,",
        " ",
        " ",
        "     _mg_"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                    A courier dressed in deep blue",
        "<ce>                   robes hands you a letter and, with",
        "<ce>                           a bow, disappears."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                      Oh, oh, %oth, %pcn, is it?",
        "<ce>                   I, ah, understand that you are the",
        "<ce>                 right one for this, being sufficiently",
        "<ce>                 mettlesome, thewy, in short, puissant",
        "<ce>                            to aid _mage_, a",
        "<ce>                  sorcerer who fears that %g3 research",
        "<ce>                  has attracted the, ah, inquisitorial",
        "<ce>                attention of a local tribe of vampires.",
        "<ce>                  Too much work had made the poor old",
        "<ce>                 sorcerer, well, oversensitive. If you",
        "<ce>                   would just pop on over to %g3 lab,",
        "<ce>                       ___mondung_, and get these",
        "<ce>                 precious notes, I would be very, very,",
        "<ce>                  ah, beholden. Just watch out for old",
        "<ce>                         _mage_ -- %g's a mite,",
        "<ce>                      ah, agitated, I understand."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                       %oth! My precious notes!",
        "<ce>                        Away, bloodsucker! Away!"
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                      Wait a minute! Are you the",
        "<ce>                           %ra I was supposed",
        "<ce>                         to give the notes to?"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                      My sincere apologies, %pcn.",
        "<ce>                  I've been very nervous lately. Here",
        "<ce>                   are the notes. Be careful, though.",
        "<ce>                           Trust no one. %vam",
        "<ce>                       vampires could be anyone."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%qdt:",
        " _mg_ of",
        " __mg_ in ___mg_",
        " wants me to go to ___mondung_",
        " to take _mage_'s",
        " work out of %g3 hands and bring it",
        " safely to ___mg_.",
        " Even though _mage_",
        " is expecting me, %g may be a little",
        " nervous ... after all, anyone might",
        " be a vampire ..."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%vam are the dominant",
        " tribe of %reg, though they are",
        " by no means the dominant tribe of the",
        " whole Iliac Bay region. (Fill in this",
        " about the Montalion, Vrasethi, Ghulari,",
        " Selenu, et cetera, blah, blah, blah",
        " Different powers but basically same",
        " internal structure, blah, blah, blah).",
        " How is one cured of vampirism (find",
        " that Vampires of the Iliac Bay book,",
        " references to a society of former",
        " vampires)? Slaying the preeminent member",
        " of the same bloodline, from what I can",
        " gather from personal interviews and",
        " whatnot. (Note to me: that rather",
        " =vamp_ in ___vamp_ has",
        " expressed interest in my work. Possible",
        " interviewee or trap?) Vampires infiltrating",
        " royal courts, Dark Brotherhood, even the",
        " Mages Guild in %reg and else",
        " where. Is the %t of %reg under",
        " influence of %vam or perhaps",
        " more than under the influence? Run the",
        " standard test (pend that patent) and see",
        " what's what. Need Nymph Hair, holy symbol,",
        " et cetera, et cetera, fresh this time for",
        " %god's sake. Talk to _mg_",
        " about increasing funding. Going nowhere."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " A sorcerer named _mage_",
        " has come close to major",
        " discoveries about %vam",
        " and _vamp_ has sent me",
        " to the laboratory, ___mondung_",
        " to retrieve the notes. It is likely that",
        " _mage_ has them on",
        " %g3 body, as if that is protection",
        " against me."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                      Is this what _mage_ wanted",
        "<ce>                  to protect? The meandering drivel of",
        "<ce>                   a madman. Still, not your fault I",
        "<ce>                  suppose. Here's _mggold_ gold pieces",
        "<ce>                    for your propitious conveyance."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                     A pale young boy hands you a",
        "<ce>                  letter and scampers away like a rat."
      ]
    }
  ],
  "order": [
    "cast:_letter_",
    "task:0",
    "task:1",
    "cast:_mggold_",
    "cast:_vamp_",
    "cast:_mg_",
    "cast:_mage_",
    "cast:_mondung_",
    "cast:_queston_",
    "cast:_2ndparton_",
    "cast:_sorceror_",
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
    "task:17",
    "task:18"
  ]
};
