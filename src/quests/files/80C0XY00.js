// Translated from vendor/dfu-quests/Quests/80C0XY00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "80C0XY00",
  "title": "Malacath's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/80C0XY00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the treacherous daedra seducer =monster_ where she hides in ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "note",
        "text": "Take _qgfriend_'s note to the Palace of ___ruler_, where _murder_ was killed, or keep Malacath's secret",
        "optional": true,
        "open": {
          "task": "_readnote_"
        },
        "done": {
          "any": [
            {
              "task": "_S.09_"
            },
            {
              "task": "_school_"
            }
          ]
        }
      },
      {
        "id": "claim",
        "text": "Meet Malacath's subject _qgfriend_ at the Palace of ___qgfriend_ for the _artifact_",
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
        "id": "exposed",
        "text": "The seducer is dead, the _artifact_ is yours, and _ruler_ knows who had _murder_ killed.",
        "on": {
          "all": [
            {
              "task": "_S.09_"
            },
            {
              "task": "_pcgetsgold_"
            }
          ]
        },
        "pay": "own",
        "legal": 2
      },
      {
        "id": "done",
        "text": "=monster_ is dead, her secrets with her, and _qgfriend_ handed you Malacath's _artifact_.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The days ran out, and Malacath's hammer stayed in _qgfriend_'s keeping.",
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
      "item": "artifact Volendrung anyInfo 1013"
    },
    "_note_": {
      "item": "letter used 1030"
    },
    "_questgiver_": {
      "person": "face 112 named Malacath anyInfo 1012"
    },
    "_qgfriend_": {
      "person": "group Noble male remote anyInfo 1011"
    },
    "_murder_": {
      "person": "face 1 factiontype Province remote anyInfo 1050 rumors 1051"
    },
    "_ruler_": {
      "person": "group Noble remote anyInfo 1052 rumors 1053"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 2 5"
    },
    "_monster_": {
      "foe": "is Daedra_seducer"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _ruler_ ",
        "dialog link for person _murder_ ",
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "give item _note_ to _monster_ ",
        "_note_ used do _readnote_ ",
        "place foe _monster_ at _mondung_ "
      ]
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
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _npcclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1015 ",
        "create npc _qgfriend_ "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _npcclicked_ and not _mondead_",
        "say 1003",
        "clear _npcclicked_ _clearclick_"
      ]
    },
    {
      "head": "_readnote_ task:",
      "do": [
        "add dialog for person _murder_ "
      ]
    },
    {
      "head": "_rulerclicked_ task:",
      "do": [
        "toting _note_ and _ruler_ clicked ",
        "prompt 1041 yes _S.09_ no _school_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "say 1040 ",
        "change repute with _murder_ by +15 "
      ]
    },
    {
      "head": "_school_ task:",
      "do": [
        "get item _note_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              Yes, I know someone else who was interested",
        "<ce>              in power. A little panikosa in Oblivion who",
        "<ce>              dreamed of power, who asked me to supply it",
        "<ce>                with the beauty and grace it had always",
        "<ce>               desired. And when I made it beautiful, it",
        "<ce>               fought against me, resisting my will as if",
        "<ce>                 I had not made it. Perhaps you are the",
        "<ce>               same. If I made you strong and beautiful,",
        "<ce>                you would respect the gift I gave, would",
        "<ce>                                you not?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Witless %ra, don't you even",
        "<ce>                  know enough to lie? Do not waste my",
        "<ce>                   time with your pathetic yearnings."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                        I believe you, %pcn. In",
        "<ce>               exchange for the death of the treacherous",
        "<ce>              seducer I once trusted, I will give you the",
        "<ce>                 _artifact_, my most prized possession",
        "<ce>             in your world. It will make you most powerful",
        "<ce>               indeed. You will find the loathed creature",
        "<ce>                  in ___mondung_. Slay her and meet my",
        "<ce>                  dear and trusted subject, _qgfriend_",
        "<ce>                  in ___qgfriend_. I will tell %g2 to",
        "<ce>             meet you at the palace there for convenience.",
        "<ce>               I don't think the whole affair should take",
        "<ce>                 more than =1stparton_ days if done as",
        "<ce>               efficiently as it should be. Go then into the",
        "<ce>                     world and do my bidding, %pcn."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     Get lost you slobbering %ra.",
        "<ce>                 I'm looking for an actual human being."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                       So you're %pcn. Malacath",
        "<ce>                described you perfectly. Good work with",
        "<ce>                     old =monster_. She just didn't",
        "<ce>               know how to keep her mouth shut, you know?",
        "<ce>                  Anyhow, here's the _artifact_. Not a",
        "<ce>             half-bad smasher. And who knows? You might have",
        "<ce>                 to use it on Malacath himself one day.",
        "<ce>                             I'm joking ...",
        "<ce>                               of course."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "_murder_ was found dead, right in %g3 palace in ___ruler_.",
        "<--->",
        "Most daedra seducers have a mission. The one in ___mondung_ is just waiting."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I'm still thinking about that woman's laughter I heard coming from the sky.",
        "<--->",
        "Don't know where, but a lot of people saw her flying around some nights ago."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear that seducer was murdered by her master's agents for falling in love.",
        "<--->",
        "Made me nervous -- that seducer just sitting in that hole, waiting for something."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is a noble, rumored to have had a secret romance with a dark lady.",
        "<--->",
        "_qgfriend_ is a noble with a lot of secret allegiances."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Malacath is the Daedra Prince of Lies, Deception, and Hypocrisy.",
        "<--->",
        "Malacath breeds lies like a dead dog breeds maggots."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>      The _artifact_ is a war hammer of great power, able to sap",
        "<ce>                      the strength of its victims."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "=monster_ is dead."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I summoned the Daedra Prince Malacath",
        " who has offered the _artifact_ in exchange for",
        " the death of =monster_, a daedra seducer",
        " formerly affiliated with him. The seducer has sought",
        " refuge in a place called ___mondung_.",
        " If I can kill =monster_ and get to the Palace of",
        " ___qgfriend_ within =1stparton_ days,",
        " a =qgfriend_ named _qgfriend_ will give",
        " me the _artifact_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "=monster_,",
        " ",
        "      Malacath wishes _murder_ dead.",
        " %G3 agents have uncovered one too many of",
        " our plots.  %G must be stopped before all",
        " our plans for %reg are ruined.  You will",
        " find %g2 in the Palace of ___ruler_.  Make",
        " sure %g3 death cannot be traced back to us.",
        "     Once you have carried out the assassination,",
        " wait for me in ___mondung_.  I will bring",
        " your reward and your next assignment from",
        " Malacath.",
        " ",
        "<ce>                               _qgfriend_"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                     %oth!  _qgfriend_ was behind",
        "<ce>                    _murder_'s death?  And involved",
        "<ce>                   in a daedric plot as well?  We may",
        "<ce>                 never have solved this murder without",
        "<ce>                   your help, %pcn.  Your loyalty to",
        "<ce>                     the %rt will not be forgotten."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                       Do you give _qgfriend_'s",
        "<ce>                            note to _ruler_?"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>_murder_'s death is still a mystery.  _ruler_ is leading the investigation,",
        "<ce>                        but so far has no leads.",
        "                                     <--->",
        "<ce>I'm sure _murder_ was killed because of %g3 investigation of corruption",
        "<ce>                                in %reg."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>  _murder_ was investigating a plot to overthrow %rt %rn when %g was",
        "<ce> \"mysteriously\" killed.  _ruler_ is trying to find out who was responsible,",
        "<ce>                but %g'll never get to the bottom of it.",
        "                                     <--->",
        "<ce>_murder_ was found dead in the Palace of ___ruler_, and all %g3 notes on %g3",
        "<ce>    investigation into high-level treason were stolen.  _ruler_ was",
        "<ce>      sent to track down the killer, but %g has nothing to go on."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>      _ruler_ is leading the investigation into _murder_'s death,",
        "<ce>                        but so far has no leads.",
        "                                     <--->",
        "<ce> _ruler_ is investigating _murder_'s death at the Palace of ___ruler_."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>_ruler_ is trying to find out who was responsible for _murder_'s death,",
        "<ce>                but %g'll never get to the bottom of it.",
        "                                     <--->",
        "<ce>_ruler_ was sent to track down _murder_'s killer, but has nothing to go on."
      ]
    }
  ]
};
