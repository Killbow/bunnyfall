// Translated from vendor/dfu-quests/Quests/40C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "40C00Y00",
  "title": "Nocturnal's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/40C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Slay the _monster_ =monster_ in the stronghold of ___mondung_ and ease Nocturnal's pain",
        "done": {
          "task": "_S.05_"
        },
        "fail": {
          "task": "_S.17_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "bow",
        "text": "Find _bow_, the price of =monster_'s life, in ___bowdung_",
        "optional": true,
        "open": {
          "task": "_S.14_"
        },
        "done": {
          "task": "_S.11_"
        },
        "mark": "_bowdung_"
      },
      {
        "id": "ring",
        "text": "Find the _ring_, the price of =monster_'s life, in ___ringdung_",
        "optional": true,
        "open": {
          "task": "_S.15_"
        },
        "done": {
          "task": "_S.12_"
        },
        "mark": "_ringdung_"
      },
      {
        "id": "staff",
        "text": "Find the _staff_, the price of =monster_'s life, in ___staffdung_",
        "optional": true,
        "open": {
          "task": "_S.16_"
        },
        "done": {
          "task": "_S.13_"
        },
        "mark": "_staffdung_"
      },
      {
        "id": "claim",
        "text": "Meet Nocturnal's slave _qgfriend_ at __qgfriend_ in ___qgfriend_ for the _artifact_",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_S.06_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "both",
        "text": "You took =monster_'s bribe, killed the mage anyway, and still walked off with Nocturnal's _artifact_.",
        "on": {
          "all": [
            {
              "task": "_S.17_"
            },
            {
              "task": "_bonk_"
            }
          ]
        },
        "pay": "own"
      },
      {
        "id": "done",
        "text": "=monster_ is dead, Nocturnal rests easier, and her _artifact_ is yours.",
        "on": {
          "task": "_bonk_"
        },
        "pay": "own"
      },
      {
        "id": "bribed",
        "text": "You sold Nocturnal's bargain for =monster_'s bribe, and the mage lives on.",
        "on": {
          "all": [
            {
              "task": "_S.17_"
            },
            {
              "not": {
                "task": "_S.05_"
              }
            }
          ]
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The contract with Nocturnal lapsed unfulfilled.",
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
      "item": "artifact Skeletons_Key anyInfo 1014"
    },
    "_bow_": {
      "item": "artifact Auriels_Bow"
    },
    "_ring_": {
      "item": "artifact Warlocks_Ring"
    },
    "_staff_": {
      "item": "artifact Staff_of_Magnus"
    },
    "_letter_": {
      "item": "letter used 1016"
    },
    "_questgiver_": {
      "person": "face 112 named Nocturnal anyInfo 1013"
    },
    "_qgfriend_": {
      "person": "group Librarian anyInfo 1011 rumors 1012"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_bowdung_": {
      "place": "remote dungeon"
    },
    "_ringdung_": {
      "place": "remote dungeon"
    },
    "_staffdung_": {
      "place": "remote dungeon"
    },
    "_fakedung_": {
      "place": "remote dungeon"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_bonk_": {
      "clock": "01:00 0 flag 1 range 0 1"
    },
    "_S.22_": {
      "clock": "1.00:00 2.18:40"
    },
    "_betrayQuestor_": {
      "clock": "00:02 00:30"
    },
    "_monster_": {
      "foe": "is Mage"
    },
    "_monster1_": {
      "foe": "is Mage"
    },
    "_daedra_": {
      "foe": "is Frost_daedra"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "pick one of _S.08_ _S.09_ _S.33_ ",
        "pc at _mondung_ set _S.00_ ",
        "_letter_ used do _S.02_ ",
        "place foe _monster_ at _mondung_ "
      ]
    },
    {
      "head": "variable _S.00_",
      "do": []
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "when _S.00_ and not _S.05_ and not _S.17_ ",
        "log 1018 step 1 ",
        "say 1017 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "reveal _fakedung_ ",
        "log 1019 step 1 "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "killed 1 _monster_ ",
        "killed 1 _monster1_",
        "say 1035 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "when _S.04_ and _S.05_ ",
        "give pc _artifact_ ",
        "start timer _bonk_ ",
        "unset _S.04_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.04_ and not _S.05_",
        "say 1003",
        "clear _S.04_ _clearclick_"
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _monster_ ",
        "place item _letter_ at _mondung_ "
      ]
    },
    {
      "head": "variable _S.08_",
      "do": []
    },
    {
      "head": "variable _S.09_",
      "do": []
    },
    {
      "head": "variable _betrayQuestor_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "clicked item _bow_ ",
        "clear _S.08_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "clicked item _ring_ ",
        "clear _S.09_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "clicked item _staff_ ",
        "clear _S.33_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.17_ and _S.19_ ",
        "place item _bow_ at _bowdung_ ",
        "reveal _bowdung_ ",
        "log 1021 step 2 ",
        "say 1040 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _S.17_ and _S.20_ ",
        "place item _ring_ at _ringdung_ ",
        "reveal _ringdung_ ",
        "log 1022 step 2 ",
        "say 1041 "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "when _S.17_ and _S.21_ ",
        "place item _staff_ at _staffdung_ ",
        "reveal _staffdung_ ",
        "log 1023 step 2 ",
        "say 1042 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "place item _letter_ at _mondung_ ",
        "dialog link for location _fakedung_ ",
        "start timer _S.22_ ",
        "rumor mill 1015 ",
        "change repute with _questgiver_ by -20 ",
        "remove foe _monster_",
        "place foe _monster1_ at _fakedung_"
      ]
    },
    {
      "head": "variable _S.18_",
      "do": []
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.07_ and _S.08_ ",
        "prompt 1030 yes _S.17_ no _S.18_ "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _S.07_ and _S.09_ ",
        "prompt 1031 yes _S.17_ no _S.18_ "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when _S.07_ and _S.33_ ",
        "prompt 1032 yes _S.17_ no _S.18_ "
      ]
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "create foe _daedra_ every 3 minutes 4 times with 100% success "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "injured _daedra_ ",
        "say 1050 "
      ]
    },
    {
      "head": "_S.24_ task:",
      "do": [
        "when _betrayQuestor_ and _S.14_ ",
        "place item _bow_ at _fakedung_ ",
        "say 1045 "
      ]
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "when _betrayQuestor_ and _S.15_ ",
        "place item _ring_ at _fakedung_ ",
        "say 1046 "
      ]
    },
    {
      "head": "_S.26_ task:",
      "do": [
        "when _betrayQuestor_ and _S.16_ ",
        "place item _staff_ at _fakedung_ ",
        "say 1047 "
      ]
    },
    {
      "head": "_S.27_ task:",
      "do": [
        "when _S.11_ and not _S.05_ ",
        "start timer _betrayQuestor_ "
      ]
    },
    {
      "head": "_S.28_ task:",
      "do": [
        "when _S.12_ and not _S.05_ ",
        "start timer _betrayQuestor_ "
      ]
    },
    {
      "head": "_S.29_ task:",
      "do": [
        "when _S.13_ and not _S.05_ ",
        "start timer _betrayQuestor_ "
      ]
    },
    {
      "head": "_S.30_ task:",
      "do": [
        "when _S.11_ and _S.05_ ",
        "make _bow_ permanent "
      ]
    },
    {
      "head": "_S.31_ task:",
      "do": [
        "when _S.12_ and _S.05_ ",
        "make _ring_ permanent "
      ]
    },
    {
      "head": "_S.32_ task:",
      "do": [
        "when _S.13_ and _S.05_ ",
        "make _staff_ permanent "
      ]
    },
    {
      "head": "variable _S.33_",
      "do": []
    },
    {
      "head": "_bonk_ task:",
      "do": [
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      You wish, %pcn, for power.",
        "<ce>                 With it you can thrash at shadows and",
        "<ce>                  have a hope. If I brought you this",
        "<ce>                 hope, what would you bring me? Would",
        "<ce>                  you destroy one who brings me pain?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                As I thought, no heart at all. We shall",
        "<ce>                have no contract then, you and I, and,",
        "<ce>                   disappointed, return I to my cold",
        "<ce>                palace. The souls within are no kinder",
        "<ce>               than those here, but there, they follow."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Would you? You would be my anesthesia?",
        "<ce>               You will go to the lair of the _monster_",
        "<ce>                =monster_ at ___mondung_ and slay %g2?",
        "<ce>                    Ah, %pcf, for that I would give",
        "<ce>                     to you my _artifact_ which I",
        "<ce>                have entrusted to my slave _qgfriend_.",
        "<ce>                      After =monster_ lies dead,",
        "<ce>                    go to ___qgfriend_ and meet my",
        "<ce>                    slave at __qgfriend_. You will",
        "<ce>                 recognize %g2 easily - a =qgfriend_.",
        "<ce>                There you will receive the _artifact_.",
        "<ce>                   And now, I must return to my cold",
        "<ce>                palace of Oblivion. I will await news."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                      No. You must be looking for",
        "<ce>                        a different =qgfriend_.",
        "<ce>                       My name isn't _qgfriend_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                           So, you're %pcn,",
        "<ce>                        right? I'm _qgfriend_.",
        "<ce>               I must say, I was wondering what kind of",
        "<ce>                %ra it took to glide into a _monster_'s",
        "<ce>                stronghold, murder the owner, and trip",
        "<ce>                    right on out. Very impressive.",
        "<ce>                  Nocturnal is likewise intrigued by",
        "<ce>                   you, hence this gift: _artifact_.",
        "<ce>                       Be careful with it, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "=monster_ is a sneaky one -- %g brings the whole Mages Guild under suspicion.",
        "<--->",
        "I can't trust anyone at the Mages Guild, knowing =monster_ is a member.",
        "<--->",
        "Mages say =monster_ is hiding from Oblivion's wrath at ___fakedung_.",
        "<--->",
        "Mages are gathering to scour ___fakedung_ for that scoundrel =monster_.",
        "<--->",
        "I saw a bunch of mages heading out to ___fakedung_.",
        "<--->",
        "I heard that traitor =monster_ is now hiding out in ___fakedung_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I knew =monster_ was in some kind of trouble, why else would %g leave so quickly?",
        "<--->",
        "The Mages Guild must have decided =monster_ was a liability to their image."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Well, I can't say I'm surprised about =monster_; %g3 past caught up to %g2.",
        "<--->",
        "I don't even think the Archmagister is sad to hear of the death of =monster_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is one of the regulars at __qgfriend_, just %di of here.",
        "<--->",
        "_qgfriend_ is a =qgfriend_ who haunts __qgfriend_. That's to the %di."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgfriend_ is an agent of Nocturnal, operating out of __qgfriend_ %di of here.",
        "<--->",
        "_qgfriend_ is one of the slaves of Nocturnal, Daedra Lady of the Night."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Nocturnal is the mysterious Lady of the Night, one of the Daedric Regents.",
        "<--->",
        "Nocturnal is a Regent of Oblivion, whose sphere is darkness and mystery."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "The _artifact_ can open any lock."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "Mages say =monster_ is hiding from Oblivion's wrath at ___fakedung_.",
        "<--->",
        "Mages are gathering to scour ___fakedung_ for that scoundrel =monster_.",
        "<--->",
        "I saw a bunch of mages heading out to ___fakedung_.",
        "<--->",
        "I heard that traitor =monster_ is now hiding out in ___fakedung_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                           %oth!  =monster_,",
        "<ce>                     Oblivion's agent is upon us!",
        "<ce>                 I've moved the most valuable reagents",
        "<ce>                          to ___fakedung_ and",
        "<ce>                  plan to meet you there after you've",
        "<ce>                      dealt with that pesky %ra.",
        "<ce>                                    ",
        "<ce>                                  N."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                         A voice seems to echo",
        "<ce>                        in your ear: =monster_",
        "<ce>                      ...sure...special place...",
        "<ce>                                news..."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "%qdt:",
        " When I arrived at ___mondung_",
        " an echo mentioned a 'special",
        " place' inside."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%qdt:",
        " I found a note from =monster_ saying that %g is",
        " expected at ___fakedung_ after trying",
        " to bribe me."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I now have a contract with Nocturnal,",
        " one of the Daedric Princes of Oblivion. I have agreed",
        " to slay the _monster_ =monster_ in %g3 stronghold of",
        " ___mondung_ in exchange for Nocturnal's",
        " artifact, the _artifact_. I must have the deed",
        " done and meet her agent _qgfriend_",
        " in __qgfriend_ of ___qgfriend_",
        " in =1stparton_ days or I will have failed the contract.",
        " This may mean something worse than just me not getting",
        " the _artifact_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " =monster_ offered me _bow_",
        " in exchange for %g3 life, and I",
        " could not resist.  %G said that",
        " it is somewhere in ___bowdung_.",
        " Since I have already betrayed",
        " Nocturnal, I may as well try to",
        " find it."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " =monster_ offered me the _ring_",
        " in exchange for %g3 life, and I",
        " could not resist.  %G said that",
        " it is somewhere in ___ringdung_.",
        " Since I have already betrayed",
        " Nocturnal, I may as well try to",
        " find it."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%qdt:",
        " =monster_ offered me the _staff_",
        " in exchange for %g3 life, and I",
        " could not resist.  %G said that",
        " it is somewhere in ___staffdung_.",
        " Since I have already betrayed",
        " Nocturnal, I may as well try",
        " to find it."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                   Wait!  I know that Nocturnal has",
        "<ce>                  sent you, and that she has promised",
        "<ce>                   you the _artifact_.  But if it is",
        "<ce>                  truly power you seek, I can top her",
        "<ce>                  offer -- if you cease your attack,",
        "<ce>                 I will tell you where to find _bow_.",
        "<ce>                       Do you agree to my offer?"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                   Wait!  I know that Nocturnal has",
        "<ce>                  sent you, and that she has promised",
        "<ce>                   you the _artifact_.  But if it is",
        "<ce>                  truly power you seek, I can top her",
        "<ce>                  offer -- if you cease your attack,",
        "<ce>               I will tell you where to find the _ring_.",
        "<ce>                       Do you agree to my offer?"
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                   Wait!  I know that Nocturnal has",
        "<ce>                  sent you, and that she has promised",
        "<ce>                   you the _artifact_.  But if it is",
        "<ce>                  truly power you seek, I can top her",
        "<ce>                  offer -- if you cease your attack,",
        "<ce>              I will tell you where to find the _staff_.",
        "<ce>                       Do you agree to my offer?"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                       You have slain =monster_.",
        "<ce>                       Prince Nocturnal will now",
        "<ce>                             rest easier."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                      Excellent.  I knew you had",
        "<ce>                      a mercenary's heart.  _bow_",
        "<ce>                      lies hidden in ___bowdung_.",
        "<ce>                     You have only to find it and",
        "<ce>                       you will be a power to be",
        "<ce>                      reckoned with indeed.  Now,",
        "<ce>                     I bid you good day, lest you",
        "<ce>                      decide to claim both _bow_",
        "<ce>                         and the _artifact_ by",
        "<ce>                    killing me.  A mercenary heart",
        "<ce>                      such as yours should not be",
        "<ce>                           trusted too far!"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                      Excellent.  I knew you had",
        "<ce>                   a mercenary's heart.  The _ring_",
        "<ce>                     lies hidden in ___ringdung_.",
        "<ce>                     You have only to find it and",
        "<ce>                       you will be a power to be",
        "<ce>                      reckoned with indeed.  Now,",
        "<ce>                     I bid you good day, lest you",
        "<ce>                    decide to claim both the _ring_",
        "<ce>                         and the _artifact_ by",
        "<ce>                    killing me.  A mercenary heart",
        "<ce>                      such as yours should not be",
        "<ce>                           trusted too far!"
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                      Excellent.  I knew you had",
        "<ce>                   a mercenary's heart.  The _staff_",
        "<ce>                     lies hidden in ___staffdung_.",
        "<ce>                     You have only to find it and",
        "<ce>                       you will be a power to be",
        "<ce>                      reckoned with indeed.  Now,",
        "<ce>                     I bid you good day, lest you",
        "<ce>                   decide to claim both the _staff_",
        "<ce>                         and the _artifact_ by",
        "<ce>                    killing me.  A mercenary heart",
        "<ce>                      such as yours should not be",
        "<ce>                           trusted too far!"
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                 Mocking laughter echoes in your mind,",
        "<ce>                                    ",
        "<ce>                  \"You should have known better than",
        "<ce>                   to trust me, %pcn.  Perhaps this",
        "<ce>                   shadow of power can satisfy your",
        "<ce>                     craving for a time, while you",
        "<ce>                     rage vainly against those who",
        "<ce>                 actually possess it.  Me for example.",
        "<ce>                  I do hope sweet Nocturnal won't be",
        "<ce>                 too displeased with your treachery.\"",
        "<ce>                                    ",
        "<ce>                 _bow_ crumbles to dust in your hand."
      ]
    },
    {
      "id": 1046,
      "lines": [
        "<ce>                 Mocking laughter echoes in your mind,",
        "<ce>                                    ",
        "<ce>                  \"You should have known better than",
        "<ce>                   to trust me, %pcn.  Perhaps this",
        "<ce>                   shadow of power can satisfy your",
        "<ce>                     craving for a time, while you",
        "<ce>                     rage vainly against those who",
        "<ce>                 actually possess it.  Me for example.",
        "<ce>                  I do hope sweet Nocturnal won't be",
        "<ce>                 too displeased with your treachery.\"",
        "<ce>                                    ",
        "<ce>               The _ring_ crumbles to dust in your hand."
      ]
    },
    {
      "id": 1047,
      "lines": [
        "<ce>                 Mocking laughter echoes in your mind,",
        "<ce>                                    ",
        "<ce>                  \"You should have known better than",
        "<ce>                   to trust me, %pcn.  Perhaps this",
        "<ce>                   shadow of power can satisfy your",
        "<ce>                     craving for a time, while you",
        "<ce>                     rage vainly against those who",
        "<ce>                 actually possess it.  Me for example.",
        "<ce>                  I do hope sweet Nocturnal won't be",
        "<ce>                 too displeased with your treachery.\"",
        "<ce>                                    ",
        "<ce>              The _staff_ crumbles to dust in your hand."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                 Nocturnal was most impressed at your",
        "<ce>                    daring, %pcn.  She asked me to",
        "<ce>                   kill you quickly as a reward for",
        "<ce>                       such audacious treachery."
      ]
    }
  ]
};
