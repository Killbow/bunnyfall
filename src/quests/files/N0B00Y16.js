// Translated from vendor/dfu-quests/Quests/N0B00Y16.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "N0B00Y16",
  "title": "Open a Chest",
  "switch": "quests.mages",
  "from": "vendor/dfu-quests/Quests/N0B00Y16.txt",
  "sheet": {
    "objectives": [
      {
        "id": "open",
        "text": "Open _merchant_'s old chest at _shop_ in __shop_. Only the standard Open spell will work.",
        "done": {
          "task": "_S.08_"
        },
        "mark": "_shop_"
      },
      {
        "id": "return",
        "text": "Give the opened chest back to _merchant_",
        "open": {
          "task": "_S.08_"
        },
        "done": {
          "task": "_S.11_"
        },
        "mark": "_shop_"
      },
      {
        "id": "report",
        "text": "Return to _questgiver_ at the Mages Guild of ___questgiver_",
        "open": {
          "task": "_S.11_"
        },
        "done": {
          "task": "_success_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "_mage_'s trick box is open, and the Guild has a little good publicity.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_merchant_'s trick box stayed shut.",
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
    "_crn_": {
      "item": "item class 1 subclass 8"
    },
    "_I.01_": {
      "item": "wand"
    },
    "_questgiver_": {
      "person": "face 86 group Questor"
    },
    "_merchant_": {
      "person": "face 87 group Pawnbroker female"
    },
    "_mage_": {
      "person": "face 1 group Spellcaster remote"
    },
    "_shop_": {
      "place": "local pawnshop"
    },
    "_qtime_": {
      "clock": "2.00:00 0 flag 1 range 0 1"
    },
    "_mage2_": {
      "foe": "is Battle_mage"
    },
    "_mage3_": {
      "foe": "is Sorceror"
    },
    "_imp_": {
      "foe": "is Imp"
    },
    "_rats_": {
      "foe": "is Giant_rat"
    },
    "_bats_": {
      "foe": "is Giant_bat"
    },
    "_mage4_": {
      "foe": "is Mage"
    },
    "_skeleton_": {
      "foe": "is Skeletal_warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _qtime_ ",
        "log 1020 step 0 ",
        "place npc _merchant_ at _shop_ "
      ]
    },
    {
      "head": "_qtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_clickqgiver_ task:",
      "do": [
        "clicked npc _questgiver_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "toting _crn_ and _merchant_ clicked "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _merchant_ ",
        "cast Open spell do _S.07_ ",
        "get item _crn_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_a3_ task:",
      "do": [
        "create foe _imp_ every 0 minutes 1 times with 100% success ",
        "say 1040 "
      ]
    },
    {
      "head": "_a4_ task:",
      "do": [
        "_I.01_ used do _S.09_ ",
        "get item _I.01_ ",
        "say 1041 "
      ]
    },
    {
      "head": "_a5_ task:",
      "do": [
        "create foe _rats_ every 0 minutes 1 times with 100% success ",
        "create foe _bats_ every 0 minutes 1 times with 100% success ",
        "say 1042 "
      ]
    },
    {
      "head": "_a6_ task:",
      "do": [
        "say 1043 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "have _crn_ set _S.08_"
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "pick one of _a3_ _a4_ _a5_ _a6_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "create foe _skeleton_ every 0 minutes 1 times with 100% success ",
        "make _I.01_ permanent "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _S.08_ and _S.10_ ",
        "say 1050 "
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.11_ and _clickqgiver_ ",
        "give pc nothing ",
        "unset _clickqgiver_ ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _clickqgiver_ and not _S.11_",
        "say 1003",
        "clear _clearclick_ _clickqgiver_"
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.10_ and not _S.08_ ",
        "get item _crn_ ",
        "say 1051 ",
        "clear _S.10_",
        "clear _S.13_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                   %pct, I need someone who can cast",
        "<ce>                    the Open spell.  Please tell me",
        "<ce>                     you have learned this by now."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Really, you need to devote yourself",
        "<ce>                    to your studies if you expect to",
        "<ce>                         advance in the Guild."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 Well, that's a start.  The job I need",
        "<ce>                 you for is quite simple.  Even a child",
        "<ce>                could probably do it, but here you are.",
        "<ce>                  A local merchant, _merchant_, bought",
        "<ce>                an antique chest, but has been unable to",
        "<ce>                  get it open.  The best locksmiths in",
        "<ce>                     __shop_ have tried and failed,",
        "<ce>                so %g has asked us if we can help.  Now,",
        "<ce>              we really don't have time for such trifling",
        "<ce>                  matters, but the Guild could use %g3",
        "<ce>                patronage, so I agreed to send someone.",
        "<ce>                From what I am told, it sounds like one",
        "<ce>                   of _mage_'s trick boxes.  %G made",
        "<ce>                 hundreds of them in %g3 day, mainly as",
        "<ce>                 gifts for %g3 friends, and they still",
        "<ce>               turn up from time to time, as the workman-",
        "<ce>               ship really is outstanding... where was I?",
        "<ce>                Oh yes, well, the secret to these boxes",
        "<ce>               is that they are almost impossible to open",
        "<ce>              in any way except by the use of the simple,",
        "<ce>               standard Open spell.  %G specifically made",
        "<ce>             them resistant to the fancy alternative spells",
        "<ce>              %g3 friends liked to use.  Yes, %g tended to",
        "<ce>              waste %g3 considerable talents on jokes like",
        "<ce>                 this.  A real shame.  Well, run along."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                %pct, leave me in peace and run along.",
        "<ce>                    I have work to do and so do you,",
        "<ce>                          if I'm not mistaken."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Eh?  What do you want?  Oh yes, the",
        "<ce>                   trick box.  I trust it didn't give",
        "<ce>                   you any difficulty.  A little good",
        "<ce>                     publicity for the Mages Guild",
        "<ce>                     and all that rot.  Jolly good."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>        Did you hear about _merchant_?  %G bought an old chest",
        "<ce>                and now %g can't open it.  What a hoot!"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>_merchant_ finally gave up on his magic box and sold it to someone else."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>  _merchant_ got the Mages Guild to open %g3 trick box, and it turned",
        "<ce>            out to be empty!  At least that's what I heard."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Hullo, %pcn.  I remember you.  _mage_'s magic box, yes?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>         For heaven's sake, what do you want now?  You're the",
        "<ce>      fool that couldn't even open that trick box of _merchant_'s."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _questgiver_ of ___questgiver_'s",
        " Mages Guild has asked me to open",
        " an old chest for _merchant_,",
        " a local merchant.  _questgiver_",
        " believes it is probably a trick",
        " box that only a standard Open",
        " spell will open.  I suppose",
        " I should return to see %g2 when",
        " I am done."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                 The Mages Guild sent you?  Very good.",
        "<ce>                   I knew my old friend _questgiver_",
        "<ce>                   wouldn't let me down.  Here is the",
        "<ce>                   box.  I hope you have some idea of",
        "<ce>                  how to open it.  I'm at my wit's end."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                  As you cast Open on the chest, the",
        "<ce>                 lid springs open and an imp flies out.",
        "<ce>                                    ",
        "<ce>                \"Happy birthday, =mage2_ you old fart!\"",
        "<ce>                   the imp cackles in an unnaturally",
        "<ce>                          deep gravelly voice."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                  You hear the lock click as you cast",
        "<ce>                  Open on the chest.  Inside is a wand",
        "<ce>                  inscribed: \"To =mage3_ on your 110th",
        "<ce>                   birthday.  Use me for a preview of",
        "<ce>                         your 120th birthday!\""
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                Smoke pours from the chest as you cast",
        "<ce>               Open on it.  The lid pops open, revealing",
        "<ce>                           an engraved card:",
        "<ce>                                    ",
        " Dear =mage4_,",
        " ",
        " Hope you like the new place.  Did",
        " you remember to call the exterminator",
        " before you moved in?",
        " ",
        " Your friend,",
        " ",
        " _mage_"
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                    The lid of the chest pops open.",
        "<ce>                      Inside is nothing but a few",
        "<ce>                       scraps of faded confetti."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                    Tell _questgiver_ I appreciate",
        "<ce>                   %g2 sending you to help... I guess.",
        "<ce>                     Of course, if I had known what",
        "<ce>                      was inside, I might not have",
        "<ce>                       been so eager to open it!"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                     If you can't open it, you may",
        "<ce>                        as well keep it.  I have",
        "<ce>                         no use for it anymore."
      ]
    }
  ]
};
