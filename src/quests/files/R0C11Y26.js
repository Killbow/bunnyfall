// Translated from vendor/dfu-quests/Quests/R0C11Y26.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "R0C11Y26",
  "title": "The Mad Ripper",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/R0C11Y26.txt",
  "sheet": {
    "objectives": [
      {
        "id": "scholar",
        "text": "See the scholar _contact_ at _bookstore_ about the Ripper's letters",
        "done": {
          "any": [
            {
              "task": "_S.13_"
            },
            {
              "task": "_S.14_"
            }
          ]
        },
        "mark": "_bookstore_"
      },
      {
        "id": "witness",
        "text": "Find _hooker_ at _hookerhouse_ before the Ripper does",
        "open": {
          "any": [
            {
              "task": "_S.13_"
            },
            {
              "task": "_S.14_"
            }
          ]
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
        },
        "mark": "_hookerhouse_"
      },
      {
        "id": "ripper",
        "text": "Confront _rippername_ at _ripperhouse_. He may be the Ripper.",
        "open": {
          "any": [
            {
              "task": "_S.12_"
            },
            {
              "task": "_S.11_"
            }
          ]
        },
        "done": {
          "task": "_S.00_"
        },
        "mark": "_ripperhouse_"
      },
      {
        "id": "report",
        "text": "Return to _qgiver_ in ___qgiver_ for your gold",
        "open": {
          "task": "_S.00_"
        },
        "done": {
          "any": [
            {
              "task": "_pcgetsgold_"
            },
            {
              "task": "_qlaltpath_"
            }
          ]
        }
      }
    ],
    "branches": [
      {
        "id": "payment",
        "text": "_qgiver_ offers the promised gold, though the Ripper's victims have never been paid a copper.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the gold",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Give it to the women he hunted",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "The Ripper is dead, ___qgiver_ is at peace again, and the gold is yours.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "given",
        "text": "The Ripper is dead, and his bounty went to the women of ___qgiver_'s streets he hunted.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "The_Prostitutes": 5
        }
      },
      {
        "id": "failed",
        "text": "The Ripper was never caught, and ___qgiver_ turned into an angry mob.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Nobility"
  },
  "cast": {
    "_I.00_": {
      "item": "letter used 1011"
    },
    "_I.01_": {
      "item": "letter used 1012"
    },
    "_I.02_": {
      "item": "letter used 1013"
    },
    "_I.03_": {
      "item": "letter used 1014"
    },
    "_I.04_": {
      "item": "dead_body"
    },
    "_I.05_": {
      "item": "dead_body"
    },
    "_reward_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_contact_": {
      "person": "face 1 group Librarian local anyInfo 1025 rumors 1026"
    },
    "_hooker_": {
      "person": "face 1 faction The_Prostitutes local"
    },
    "_rippername_": {
      "person": "face 101 group Group_6.0 male local anyInfo 1040 rumors 1041"
    },
    "_bookstore_": {
      "place": "local house2"
    },
    "_hookerhouse_": {
      "place": "local house4"
    },
    "_ripperhouse_": {
      "place": "local house1"
    },
    "_1stparton_": {
      "clock": "00:05 02:00"
    },
    "_2ndparton_": {
      "clock": "00:20 12:00"
    },
    "_S.03_": {
      "clock": "01:40 1.00:00"
    },
    "_total_": {
      "clock": "2.00:00 0 flag 1 range 0 1"
    },
    "_murder_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "add dialog for location _bookstore_ person _contact_ ",
        "dialog link for location _ripperhouse_ person _rippername_ ",
        "dialog link for location _hookerhouse_ person _hooker_ ",
        "start timer _total_ ",
        "start timer _1stparton_ ",
        "log 1020 step 0 ",
        "say AcceptQuest ",
        "place npc _contact_ at _bookstore_ ",
        "place npc _rippername_ at _ripperhouse_ ",
        "place npc _hooker_ at _hookerhouse_ ",
        "have _I.04_ set _deadbody_",
        "have _I.05_ set _deadbody2_"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "killed 1 _murder_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "start timer _2ndparton_ "
      ]
    },
    {
      "head": "_2ndparton_ task:",
      "do": [
        "start timer _S.03_ ",
        "start task _S.06_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "start task _S.07_ "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "_I.02_ used do _S.14_ ",
        "place item _I.04_ at _bookstore_ ",
        "place item _I.02_ at _bookstore_ ",
        "place item _I.01_ at _bookstore_ ",
        "place item _I.00_ at _bookstore_ ",
        "hide npc _contact_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "_I.03_ used do _S.11_ ",
        "place item _I.05_ at _hookerhouse_ ",
        "place item _I.03_ at _hookerhouse_ ",
        "hide npc _hooker_ "
      ]
    },
    {
      "head": "_deadbody_ task:",
      "do": [
        "take _I.04_ from pc"
      ]
    },
    {
      "head": "_deadbody2_ task:",
      "do": [
        "take _I.05_ from pc"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _S.00_",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _qgclicked_ and _S.00_ ",
        "give pc _reward_ ",
        "unset _qgclicked_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.10_",
      "do": []
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "add dialog for person _rippername_ ",
        "log 1024 step 2 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "clicked npc _hooker_ ",
        "add dialog for location _ripperhouse_ ",
        "log 1023 step 2 ",
        "get item _I.03_ ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "clicked npc _contact_ ",
        "add dialog for location _hookerhouse_ person _hooker_ ",
        "log 1021 step 1 ",
        "get item _I.02_ ",
        "say 1010 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "add dialog for person _hooker_ ",
        "log 1022 step 1 "
      ]
    },
    {
      "head": "variable _S.15_",
      "do": []
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "hide npc _rippername_ ",
        "place foe _murder_ at _ripperhouse_ "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "pc at _ripperhouse_ set _S.16_ ",
        "when _S.12_ or _S.11_ "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "injured _murder_ saying 1050 "
      ]
    },
    {
      "head": "_total_ task:",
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
        "<ce>                       %pcn, a madman they call",
        "<ce>                    the ____qgiver_ Ripper is terrorizing",
        "<ce>                 the city of ___qgiver_, and my guards",
        "<ce>              and constabulary are helpless against him.",
        "<ce>            They have no clues to his identity whatsoever.",
        "<ce>               I know you have some resources and rather",
        "<ce>                nontraditional contacts. Can you try and",
        "<ce>                 help me in this matter, for the good",
        "<ce>             of all ____qgiver_ -- and a substantial sum of gold?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                 Not an uncommon response. Then I have",
        "<ce>                 little choice, but to call on some of",
        "<ce>                 my less-savoury contacts for help --",
        "<ce>                   an option I was hoping to avoid."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     You are a true friend, %pcf.",
        "<ce>                    The people of ____qgiver_ are becoming",
        "<ce>               anxious about the lack of progress in the",
        "<ce>          official investigations. The situation is becoming",
        "<ce>                explosive, with people afraid that the",
        "<ce>            Ripper is coming for them next. I fear that we",
        "<ce>            will have a mob situation soon, perhaps within",
        "<ce>           =total_ days or less. The only other person I've",
        "<ce>               unofficially hired on this is _contact_,",
        "<ce>              a local scholar who has been analyzing some",
        "<ce>                 of the letters I've been sent. Go to",
        "<ce>                   _bookstore_ to talk to %g2 first,",
        "<ce>               and check on %g3 progress. If you cannnot",
        "<ce>              solve this mystery, then %god help us all."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       The ____qgiver_ Ripper is still",
        "<ce>                at large. I have no time for chatting,",
        "<ce>                            nor should you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  ___qgiver_ is at peace again, %pcf,",
        "<ce>                  thanks to you. Here is the _reward_",
        "<ce>                    gold I promised -- gladly will",
        "<ce>                     I give it for the end of that",
        "<ce>                     maniac. %god truly blessed us",
        "<ce>                        when you came to ____qgiver_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "It isn't safe to walk the streets of ___qgiver_ anymore. Not with the ____qgiver_ Ripper.",
        "<--->",
        "I hear the ____qgiver_ Ripper isn't a man at all, but a daedra come to punish us all.",
        "<--->",
        "The last victim of the ____qgiver_ Ripper was found scattered in pieces over ___qgiver_.",
        "<--->",
        "Some folks are wondering if the ____qgiver_ Ripper might be a vampire or a werewolf."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The killings stopped without us needing a mob. Guess the Ripper moved on.",
        "<--->",
        "_qgiver_'s just lucky the ____qgiver_ Ripper decided to move on. Panic was setting in."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I can't believe _rippername_ was the ____qgiver_ Ripper -- %g was so nice and quiet.",
        "<--->",
        "%oth, they say they found a mountain of skulls buried under _rippername_'s house.",
        "<--->",
        "_rippername_, they say, was a loner who kept mostly to %g2-self. Typical."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I always have time for the %ra who solved the ____qgiver_ Ripper mystery, %pcf.",
        "<--->",
        "If it weren't for you, the ____qgiver_ Ripper would still terrorize us. What can I do?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                     Lucky for you the ____qgiver_ Ripper",
        "<ce>                moved on. Otherwise, I'd be very angry",
        "<ce>                with you. In fact, I am angry with you.",
        "<ce>                            Sod off, %pcf."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                       Good timing, %pcf. I was",
        "<ce>                  about to go out to meet someone at",
        "<ce>                    _hookerhouse_ who might be able",
        "<ce>                 to shed some light on this situation.",
        "<ce>                      A =hooker_ named _hooker_.",
        "<ce>                 Quite frankly, a prostitute, but one",
        "<ce>                     whose name was scratched off",
        "<ce>                     the top of a letter _qgiver_",
        "<ce>                   received. Perhaps the Ripper was",
        "<ce>                     writing a letter to _hooker_,",
        "<ce>                   and then changed his mind. If so,",
        "<ce>                   %g might have some idea about the",
        "<ce>               Ripper's identity. It's worth a try. Why",
        "<ce>                     don't you go to _hookerhouse_",
        "<ce>                       with the letter and see?"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                          _qgiver_, the last",
        " one was So Tasty, I eveN toke a bite. Yor",
        " WHole family looks juicy too -- may be the",
        "<ce>                           Ripper will visit",
        " you nexxt. Ripping and rippng and tHen a",
        "<ce>                   litle RIPPING to setle the scoor.",
        "<ce>                            Gracishly yors,",
        " The ____qgiver_ Rippr"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgiver_,",
        "    catsh me if you CAN",
        " may be now you care abut your ____qgiver_",
        " now its soked in BLOOD",
        " Yor freind,",
        "<ce>                            The ____qgiver_ Rippr"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_contact_,",
        " ",
        "   I would be happy to meet with you,",
        " either at your place or mine about",
        " that barmy admirer of mine. I have",
        " a letter I was sent that might be",
        " helpful.",
        " ",
        "<ce>                         Yours truly, _hooker_"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_hooker_,",
        " ",
        " You said you would be my freind, but",
        " when I saw you on the street, you",
        " pretended you didn't see me.",
        " ",
        " You don't want to make me angry",
        " again, do you",
        " ",
        " _rippername_"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                      You work with _contact_, do",
        "<ce>                        you, %pcf? Well, %g was",
        "<ce>               interested in this letter I was sent the",
        "<ce>                     other night. _rippername_ was",
        "<ce>               a client of mine, with some real tetched",
        "<ce>                ideas of a good time. Some real tetched",
        "<ce>               ideas in general. I kinda felt sorry for",
        "<ce>                 %g2, mostly I was afraid of %g2 so I",
        "<ce>              guess I let %g2 think I liked %g2. 'Course",
        "<ce>              now I'm getting letters like this. I think",
        "<ce>                   %g very much could be the ____qgiver_",
        "<ce>                 Ripper. He lives at _ripperhouse_ if",
        "<ce>                 you want to go see %g2 for real life."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "_hooker_ is a common prostitute. Just %di of here if you're interested.",
        "<--->",
        "Nothing more than a cheap prostitute, _hooker_ is. %di if you're looking."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "_hooker_ used to hang around with a character called _rippername_. Spooky one.",
        "<--->",
        "_hooker_ knows all about Rippers. Ask %g3 about _rippername_ -- nasty creep."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdat:",
        " I have arrived in ___qgiver_",
        " and met with _qgiver_ about",
        " the mystery of the ____qgiver_ Ripper.",
        " %G wants the Ripper caught in =total_",
        " days before all ___qgiver_ turns into an",
        " angry mob. My only lead is a scholar named",
        " _contact_ who has the letters",
        " the Ripper sent _qgiver_.",
        " _contact_ is working out of",
        " _bookstore_."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdat:",
        " _contact_ has sent me",
        " to _hookerhouse_ to meet with",
        " a prostitute named _hooker_,",
        " who might have some information about the Ripper."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdat:",
        " The ____qgiver_ Ripper had a meeting",
        " with _contact_ before I got there.",
        " One of the letters I found",
        " in __contact_ was from someone",
        " named _hooker_ who wanted to",
        " meet with _contact_ about a",
        " 'barmy admirer.' That's who I have to find next.",
        " And this time, I'll need to be there earlier."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%qdat:",
        " _hooker_ told me about",
        " a client %g had, crazy enough to be the Ripper.",
        " Someone named _rippername_, who lives",
        " at _ripperhouse_. I hope this won't",
        " be the last log I ever write."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "%qdat:",
        " _hooker_'s admirer apparently",
        " came calling before I did. In %g2",
        " house I did find a letter from someone named",
        " _rippername_. Sounded skittish",
        " enough to be our Ripper. Worth investigating,",
        " anyhow."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "_contact_ is quite a learned scholar over in _bookstore_, %di of here.",
        "<--->",
        "_contact_ is sometimes _qgiver_'s tutor on certain matters of the human mind."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "_contact_ is an old fool who's going to get in trouble one day pursuing the Ripper.",
        "<--->",
        "_contact_'s a sage at _bookstore_, dangerously involved in the Ripper business."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "_rippername_?  You'll probably find %g2 over at _ripperhouse_.",
        "<--->",
        "Don't know much about _rippername_. Keeps to himself mostly.",
        "<--->",
        "_rippername_ is that nice young man who lives in _ripperhouse_."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce> Well, he seems normal enough, but I've heard a few stories about him",
        "<ce>                 that might make you think otherwise.",
        "                                     <--->",
        "<ce>He's nice, but a little weird, you know?  Makes you wonder sometimes if",
        "<ce>                    he's playing with a full deck."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>            I seen you with my girlfriend!  Now you and she",
        "<ce>             are gonna get Ripped together since you like",
        "<ce>                          each other so much!"
      ]
    }
  ]
};
