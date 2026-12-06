// Translated from vendor/dfu-quests/Quests/20C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "20C00Y00",
  "title": "Molag Bal's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/20C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Destroy the _monster_ =monster_ in ___mondung_ for drawing on Molag Bal's power without a contract",
        "done": {
          "task": "_mondead_"
        },
        "fail": {
          "task": "_S.10_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "search",
        "text": "=monster_ vanished in a thunderclap. Search ___mondung_ for where the mage fled.",
        "open": {
          "task": "_S.10_"
        },
        "done": {
          "any": [
            {
              "task": "_readmap_"
            },
            {
              "task": "_mondead_"
            }
          ]
        },
        "mark": "_mondung_"
      },
      {
        "id": "hunt",
        "text": "Hunt =monster_ down in ___hideout_ and finish the contract",
        "open": {
          "all": [
            {
              "task": "_S.10_"
            },
            {
              "task": "_readmap_"
            }
          ]
        },
        "done": {
          "task": "_mondead_"
        },
        "mark": "_hideout_"
      },
      {
        "id": "claim",
        "text": "Meet Molag Bal's agent _contact_ at _tavern_ in __tavern_ for the _artifact_",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "mark": "_tavern_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "=monster_ is dead, the contract is fulfilled, and Molag Bal paid in _artifact_.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The contract lapsed unfulfilled, and Molag Bal never forgets.",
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
      "item": "artifact Mace_of_Molag_Bal anyInfo 1013"
    },
    "_map_": {
      "item": "letter used 1060"
    },
    "_questgiver_": {
      "person": "face 112 named Molag_Bal anyInfo 1011"
    },
    "_contact_": {
      "person": "face 233 faction The_Cabal remote anyInfo 1012"
    },
    "_dummy_": {
      "person": "face 1 group Spellcaster remote"
    },
    "_mondung_": {
      "place": "remote dungeon9"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_hideout_": {
      "place": "remote dungeon11"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_S.08_": {
      "clock": "00:01 00:04"
    },
    "_monster_": {
      "foe": "is Mage"
    },
    "_monster1_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _map_ at _mondung_ ",
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "_map_ used do _readmap_ ",
        "place foe _monster_ at _mondung_ ",
        "place npc _contact_ at _tavern_ "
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
      "head": "variable _queston_",
      "do": []
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_",
        "killed 1 _monster1_ ",
        "say 1030 "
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
        "clear _qgclicked_ _clearclick_ "
      ]
    },
    {
      "head": "variable _S.08_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _monster_ ",
        "start timer _S.08_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _S.08_ and not _mondead_",
        "remove foe _monster_",
        "place foe _monster1_ at _hideout_",
        "say 1040"
      ]
    },
    {
      "head": "_readmap_ task:",
      "do": [
        "reveal _hideout_ readmap"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>             So you want power, %pcn. Power is a far more",
        "<ce>          tangible quantity than wisdom, don't you agree? Now",
        "<ce>          then, in order for us to judge your worth, we have a",
        "<ce>         bit of toil for you to undertake. Nothing unpleasant,",
        "<ce>              of course. You may rather enjoy it. A simple",
        "<ce>           assassination, for which you will be rewarded with",
        "<ce>              _artifact_. Then we can see if you're ready",
        "<ce>               for real power. Does this sound agreeable?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>             You have wasted our time. We are not pleased."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>            We thought it would appeal to you. Now, listen",
        "<ce>              carefully: your target is a _monster_ named",
        "<ce>                =monster_. This infernal sparkcaster has",
        "<ce>         been invoking our name, drawing on our power, without",
        "<ce>          a contract. Perhaps this is due to ignorance, but we",
        "<ce>              cannot be merciful. Look for the mage in %g3",
        "<ce>                laboratory, ___mondung_ and destroy %g2.",
        "<ce>          Then, before =1stparton_ days have passed, meet our",
        "<ce>                   agent, _contact_, a =contact_, in",
        "<ce>                 __tavern_ at a place called _tavern_.",
        "<ce>            There %g will give you _artifact_. Do not tarry,",
        "<ce>            time is short. We will be watching. Do not fail."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                Listen, %pcf, you and I both know that",
        "<ce>               =monster_'s still breathing. A contract is",
        "<ce>                a contract, and Molag Bal never forgets."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>             Hello, %pcf. You made it. Molag Bal sends his",
        "<ce>                compliments. And, of course, _artifact_.",
        "<ce>                      Enjoy it and fare thee well."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Everyone's whispering about the experiments going on in ___mondung_.",
        "<--->",
        "There's some weird stuff going on in that ___mondung_ to the %di."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That bright red star is said to be the anger of the daedra Molag Bal.",
        "<--->",
        "There was a crazy =contact_ running around here screaming about contracts."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Real quiet around ___mondung_ lately.",
        "<--->",
        "There was a lot of excitement around ___mondung_, but it's all calmed down."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "A regal Daedra Prince, said to be the most power-mad of all daedra.",
        "<--->",
        "Molag Bal is said to be obsessed with making Tamriel part of his realm."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "Some weird-acting =contact_ was in __tavern_, %di of here.",
        "<--->",
        "A =contact_ by that name was in __tavern_, %di of here, fairly recently."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "The Mace of Molag Bal steals magicka from its victims.",
        "<--->",
        "<ce>The Mace of Molag Bal, or the Vampire's Mace to the layman, is a conduit",
        "<ce>              for magical energy to flow into the bearer."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Daedra Prince Molag Bal has sent me to",
        " kill a spellcaster of some kind in dungeon",
        " ___mondung_. If the mage is dead",
        " within =1stparton_ days and I meet with his",
        " associate _contact_ in __tavern_",
        " at a place called _tavern_,",
        " I will be given _artifact_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                          =monster_ is dead.",
        "<ce>                           You have fulfilled",
        "<ce>                           your contract with",
        "<ce>                           Molag Bal.  Now to",
        "<ce>                          collect your reward."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                       =monster_ lifts %g3 staff",
        "<ce>                    and disappears in a thunderclap."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>              A map showing the location of ___hideout_,",
        "<ce>                       marked with the notation,",
        "<ce>                  \"Remind _dummy_ to lay in supplies.",
        "<ce>              Indications that Molag Bal has detected me.\""
      ]
    }
  ]
};
