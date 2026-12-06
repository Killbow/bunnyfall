// Translated from vendor/dfu-quests/Quests/$CUREVAM.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "$CUREVAM",
  "title": "Cure for Vampirism",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/$CUREVAM.txt",
  "sheet": {
    "objectives": [
      {
        "id": "ask",
        "text": "Ask _vamp1_ of ___vamp1_ where your bloodfather lies",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_S.08_"
            },
            {
              "task": "_S.09_"
            }
          ]
        },
        "mark": "_vamp1_"
      },
      {
        "id": "keeper",
        "text": "Take _vamp1_'s bracelet to _vamp2_, the Keeper of the Bloodline, at __vamp2_ in ___vamp2_",
        "open": {
          "task": "_S.09_"
        },
        "done": {
          "task": "_givetoken_"
        },
        "mark": "_vamp2_"
      },
      {
        "id": "slay",
        "text": "Slay your bloodfather, =bloodfather_, in his lair in ___fatherdung_",
        "open": {
          "task": "_givetoken_"
        },
        "done": {
          "task": "_S.00_"
        },
        "mark": "_fatherdung_"
      }
    ],
    "success": "cured",
    "outcomes": [
      {
        "id": "cured",
        "text": "=bloodfather_ is dead, and the curse of vampirism has lifted from you.",
        "on": {
          "task": "_S.00_"
        },
        "pay": "own"
      },
      {
        "id": "loyal",
        "text": "You showed _vamp1_ the hunter's letter and stood with %vam. You remain a vampire.",
        "on": {
          "task": "_S.08_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "_hunter_'s hunt came and went, and you are a vampire still.",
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
      "item": "letter used 1020"
    },
    "_token_": {
      "item": "bracelet"
    },
    "_vamp1_": {
      "person": "face 40 factiontype Vampire_Clan remote"
    },
    "_vamp2_": {
      "person": "face 4 factiontype Vampire_Clan male remote"
    },
    "_hunter_": {
      "person": "face 1 factiontype Knightly_Guard remote anyInfo 1011 rumors 1012"
    },
    "_fatherdung_": {
      "place": "remote dungeon8"
    },
    "_wrongdung_": {
      "place": "remote dungeon5"
    },
    "_S.10_": {
      "clock": "1.00:00 2.22:00"
    },
    "_S.13_": {
      "clock": "7.00:00 27.23:40"
    },
    "_huntstart_": {
      "clock": "00:00 0 flag 1 range 3 5"
    },
    "_bloodfather_": {
      "foe": "is Ancient_vampire"
    },
    "_vampire_": {
      "foe": "is Vampire"
    },
    "_F.02_": {
      "foe": "is Knight"
    },
    "_elder_": {
      "foe": "is Ancient_vampire"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _vamp2_ ",
        "dialog link for location _fatherdung_ person _vamp1_ ",
        "dialog link for person _hunter_ ",
        "_letter_ used do _readletter_ ",
        "have _letter_ set _S.19_ ",
        "give pc _letter_ notify 1045 ",
        "place foe _bloodfather_ at _fatherdung_ ",
        "create npc _vamp1_ ",
        "place foe _elder_ at _wrongdung_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "killed 1 _bloodfather_ ",
        "give pc nothing ",
        "cure vampirism ",
        "change repute with _vamp1_ by -20 ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _vamp1_ ",
        "have _letter_ set _S.06_ "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _hunter_ ",
        "add dialog for person _vamp1_ ",
        "log 1050 step 0 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "daily from 06:00 to 18:00 ",
        "clear _S.17_ "
      ]
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _S.06_ and _S.01_ ",
        "prompt 1021 yes _S.08_ no _S.09_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "hide npc _vamp2_ ",
        "hide npc _vamp1_ ",
        "say 1022 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "add dialog for person _vamp2_ ",
        "start timer _S.10_ ",
        "reveal _fatherdung_ ",
        "reveal _wrongdung_ ",
        "log 1051 step 1 ",
        "get item _token_ ",
        "say 1023 "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "hide npc _vamp1_ ",
        "hide npc _vamp2_ ",
        "change repute with _vamp1_ by -15 "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "injured _bloodfather_ saying 1032 ",
        "injured _elder_ saying 1030 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "killed 1 _elder_ saying 1031 ",
        "change repute with _vamp1_ by -20 "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_huntstart_ task:",
      "do": [
        "create foe _F.02_ every 60 minutes 30 times with 20% success ",
        "start timer _S.13_ ",
        "hide npc _vamp2_ ",
        "hide npc _vamp1_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "injured _F.02_ saying 1040 "
      ]
    },
    {
      "head": "_givetoken_ task:",
      "do": [
        "toting _token_ and _vamp2_ clicked ",
        "log 1052 step 2 ",
        "say 1024 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _S.10_ and not _S.04_ and not _givetoken_ ",
        "create foe _vampire_ every 60 minutes 10 times with 25% success "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "injured _vampire_ saying 1025 "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "start timer _huntstart_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error -- 1000 called"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error -- 1001 called"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error -- 1002 called"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         Error -- 1003 called"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>               As =bloodfather_ dies, you feel the curse",
        "<ce>                   of vampirism lift from your soul.",
        "<ce>                      You are no longer a vampire."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce> _hunter_ is leading a new crusade against vampires through %reg soon.",
        "<ce> Maybe then we'll be able to walk the streets at night again without fear."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>_hunter_ and %g3 men killed a lot of vampires in %reg, but I doubt they",
        "<ce>                             got them all.",
        "                                     <--->",
        "<ce> _hunter_ should have left well enough alone.  %G3 crusades just send",
        "<ce> the vampires into hiding, and when %g leaves, they come back stronger than ever."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>_hunter_ and %g3 men killed a lot of vampires in %reg, but I doubt they",
        "<ce>                             got them all.",
        "                                     <--->",
        "<ce> _hunter_ should have left well enough alone.  %G3 crusades just send",
        "<ce> the vampires into hiding, and when %g leaves, they come back stronger than ever."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error -- 1008 called"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error -- 1009 called"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_hunter_ searches out and destroys vampires all across Tamriel.",
        "<--->",
        "_hunter_ has devoted %g3 life to hunting vampires."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>They say that _hunter_'s own father was killed by vampires.  That's what",
        "<ce>               drove %g2 to %g3 fanatical hatred of them.",
        "                                     <--->",
        "<ce> _hunter_ killed %g3 own father after he became a vampire.  Now that's",
        "<ce>                       what I call a true zealot!"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "                       %qdt",
        " ",
        " Dear %pcn of %vam,",
        " ",
        "    Let me introduce myself.  I am _hunter_.",
        " You may have heard of me -- the renowned vampire",
        " hunter?  Do not be hasty in your judgment of me,",
        " however.  I am not your enemy, at least not yet.",
        " While I abhor vampirism with a passion, and have",
        " devoted my life to stamping out this dark plague",
        " from Tamriel, I understand that many are innocent",
        " victims like yourself.  The will to live is not",
        " of itself evil, and I always try to offer my quarry",
        " one chance to prove that their bloody work is based",
        " on necessity, not love for killing.",
        "    I am sure that your \"kinfolk\" have not told",
        " you this, but vampirism can be cured.  To do so,",
        " you must kill your \"bloodfather\", the ancient evil",
        " that created the line of vampires leading to you.",
        " In doing so, you will not only free yourself, but",
        " rid %reg of a cancer at its heart.",
        " ",
        "<ce>                              (continued)",
        " ",
        "    I myself do not know where to find your",
        " \"bloodfather,\" but my sources have revealed the name",
        " of one high in %vam who should have this information,",
        " _vamp1_ of ___vamp1_.  I will wait",
        " =huntstart_ days before moving against the vampires of %reg,",
        " to give you a chance to save yourself.",
        "    Consider my offer well, %pcn.  You have",
        " =huntstart_ days, then you and the rest of %vam",
        " will be hunted down like vermin.",
        " ",
        "<ce>                                _hunter_"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                      Do you want to show _vamp1_",
        "<ce>                       the letter from _hunter_?"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                You have done well to bring this to me,",
        "<ce>                   %pcn.  _hunter_ has been the bane",
        "<ce>             of %vam for years.  With this advance warning,",
        "<ce>             we can save the lives of many of our kinfolk.",
        "<ce>              Do not underestimate the danger you are in,",
        "<ce>               %pcf.  _hunter_ is ruthless and competent,",
        "<ce>              and %g3 spies are everywhere.  %G would make",
        "<ce>              an excellent addition to %vam -- perhaps %g",
        "<ce>              will yet.  Be that as it may, %g knows your",
        "<ce>              name, and do not doubt that %g will attempt",
        "<ce>                      to make good on %g3 threat.",
        "<ce>                      May the night keep you safe."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                  %pcn, isn't it?  I have heard good",
        "<ce>                things about you from the rest of %vam.",
        "<ce>               So, you want to find your bloodfather.  An",
        "<ce>           understandable urge, although this is a privilege",
        "<ce>               not usually granted to one of your youth.",
        "<ce>              However, you have made such progress in %vam",
        "<ce>            already, I believe I can make an exception.  Let",
        "<ce>          me see, he must be either =elder_ or =bloodfather_.",
        "<ce>                 You can find them at ___wrongdung_ and",
        "<ce>                 ___fatherdung_, respectively.  I would",
        "<ce>                 advise against intruding on an elder's",
        "<ce>             seclusion lightly, however.  It would be best",
        "<ce>                 if you looked up _vamp2_ of ___vamp2_.",
        "<ce>              %G is the Keeper of the Bloodline, and will",
        "<ce>              be able to tell you with certainty which of",
        "<ce>              %vam elders is your bloodfather.  Take this",
        "<ce>              bracelet to %g2 so %g will know I sent you."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>               Hmph.  You are very young to be entrusted",
        "<ce>               with such information.  However, since you",
        "<ce>              carry _vamp1_'s token, I will reveal to you",
        "<ce>            where your bloodfather, =bloodfather_, resides.",
        "<ce>            You will find him in his lair in ___fatherdung_.",
        "<ce>             Be aware that at this time of year, the elders",
        "<ce>                 do not like to be disturbed by anyone.",
        "<ce>          Intrude upon =bloodfather_'s solitude at your peril."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                Bloodtraitor!  We have learned of your",
        "<ce>             treachery.  You will never find =bloodfather_,",
        "<ce>                 although your days as one of %vam are",
        "<ce>                  about to end, do not worry. _hunter_",
        "<ce>                    will not need to hunt you down."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>               Stripling, do not disturb my meditations!",
        "<ce>                    Begone, or my hunger will force",
        "<ce>                            me to slay you!"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                        You have slain =elder_,",
        "<ce>                             Elder of %vam."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                     %pcn, your blood calls to me.",
        "<ce>                   Why do you strike your own father?",
        "<ce>                      %vam punishes patricide with",
        "<ce>                  death.  Do not force me to carry out",
        "<ce>                 this sentence myself.  Flee, my child!"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                   _hunter_ said I'd find you here.",
        "<ce>                           Die, nightstalker!"
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                   An unfamiliar object in your pack",
        "<ce>                   catches your eye.  It is a letter,",
        "<ce>                 addressed to you in an elegant flowing",
        "<ce>                    script.  How did that get there?"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "%qdt:",
        " The vampire hunter _hunter_",
        " has sent me a letter vowing to",
        " hunt me down unless I cure myself",
        " of vampirism by killing my bloodfather.",
        " _hunter_ does not know who or where",
        " my bloodfather is, but %g suggested",
        " that _vamp1_ of",
        " ___vamp1_ might know.",
        " I have =huntstart_ days before the vampire",
        " hunt begins."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "%qdt:",
        " _vamp1_ believes that my bloodfather",
        " lives either in ___wrongdung_ or",
        " ___fatherdung_, but advised that",
        " I take %g3 bracelet to _vamp2_ of",
        " __vamp2_, ___vamp2_, who can",
        " tell me for sure where to find him."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "%qdt:",
        " _vamp2_ told me that my bloodfather's",
        " name is =bloodfather_, and that he",
        " lives in ___fatherdung_."
      ]
    }
  ]
};
