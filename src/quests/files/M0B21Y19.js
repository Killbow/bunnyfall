// Translated from vendor/dfu-quests/Quests/M0B21Y19.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B21Y19",
  "title": "Standard Protection",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B21Y19.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet your client, _victim_, at _victimhouse_",
        "done": {
          "task": "_insidespawn_"
        },
        "mark": "_victimhouse_"
      },
      {
        "id": "trail",
        "text": "Find out who had _victim_ killed",
        "open": {
          "task": "_insidespawn_"
        },
        "done": {
          "task": "_S.06_"
        }
      },
      {
        "id": "assassin",
        "text": "Kill the Dark Brotherhood's nightblade",
        "open": {
          "task": "_S.06_"
        },
        "done": {
          "task": "_S.07_"
        }
      },
      {
        "id": "daughter",
        "text": "Visit _daughter_ at _daughterhouse_ in __daughterhouse_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "task": "_S.08_"
        },
        "mark": "_daughterhouse_"
      },
      {
        "id": "escort",
        "text": "See _daughter_ safely to _safehouse_ in __safehouse_",
        "open": {
          "task": "_S.13_"
        },
        "done": {
          "any": [
            {
              "task": "_qlarrive_"
            },
            {
              "task": "_S.14_"
            }
          ]
        },
        "mark": "_safehouse_"
      }
    ],
    "branches": [
      {
        "id": "payment",
        "text": "_daughter_ offers you her father's heirloom.",
        "choices": [
          {
            "id": "keep",
            "text": "Take the heirloom",
            "sets": "_qlkeep_"
          },
          {
            "id": "alt",
            "text": "Refuse it, for she has lost enough",
            "sets": "_qlalt_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "kept",
        "text": "_daughter_ is safe, and her father's heirloom is yours.",
        "on": {
          "task": "_qlkeep_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "_daughter_ is safe, and she kept her father's heirloom.",
        "on": {
          "task": "_qlalt_"
        },
        "pay": "lesser",
        "standing": {
          "People_of_Sentinel": 5,
          "The_Fighters_Guild": 3
        }
      },
      {
        "id": "failed",
        "text": "The job ended without anyone kept safe.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_note_": {
      "item": "letter used 1030"
    },
    "_reward_": {
      "item": "magic_item"
    },
    "_I.02_": {
      "item": "dead_body"
    },
    "_letter_": {
      "item": "letter used 1031"
    },
    "_victim_": {
      "person": "face 5 faction People_of_Sentinel male remote"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_daughter_": {
      "person": "face 3 faction People_of_Sentinel female remote"
    },
    "_darkb_": {
      "person": "faction The_Dark_Brotherhood remote anyInfo 1015 rumors 1016"
    },
    "_victimhouse_": {
      "place": "local house4"
    },
    "_daughterhouse_": {
      "place": "remote house4"
    },
    "_safehouse_": {
      "place": "remote house3"
    },
    "_qtime_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_S.03_": {
      "clock": "3.00:00 5.00:00"
    },
    "_S.04_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_enemy_": {
      "foe": "is Assassin"
    },
    "_F.01_": {
      "foe": "is Nightblade"
    },
    "_F.02_": {
      "foe": "is 4 Assassin"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for location _daughterhouse_ person _daughter_ ",
        "dialog link for person _darkb_ ",
        "start timer _qtime_ ",
        "log 1020 step 0 ",
        "place npc _victim_ at _victimhouse_",
        "hide npc _victim_",
        "pc at _victimhouse_ set _S.05_ ",
        "_note_ used do _readnote_",
        "have _I.02_ set _deadbody_"
      ]
    },
    {
      "head": "variable _qtime_",
      "do": []
    },
    {
      "head": "_readnote_ task:",
      "do": [
        "add dialog for person _darkb_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _enemy_ ",
        "say 1035 "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "_letter_ used do _readletter_ ",
        "start timer _S.04_ ",
        "give pc _letter_ notify 1070 ",
        "place npc _daughter_ at _daughterhouse_ "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "start task _insidespawn_"
      ]
    },
    {
      "head": "_insidespawn_ task:",
      "do": [
        "create foe _enemy_ every 0 minutes 4 times with 100% success ",
        "place item _I.02_ at _victimhouse_ ",
        "place item _note_ at _victimhouse_ ",
        "log 1021 step 1 ",
        "rumor mill 1040 ",
        "hide npc _victim_ "
      ]
    },
    {
      "head": "_deadbody_ task:",
      "do": [
        "take _I.02_ from pc"
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _darkb_ ",
        "create foe _enemy_ every 3 minutes 5 times with 100% success ",
        "create foe _F.01_ every 0 minutes 1 times with 100% success ",
        "hide npc _darkb_ ",
        "say 1050 ",
        "start timer _S.03_ ",
        "log 1024 step 1"
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "killed 1 _F.01_ ",
        "rumor mill 1041 ",
        "change repute with _daughter_ by +10 ",
        "change repute with _darkb_ by -15 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _daughter_ ",
        "pc at _daughterhouse_ set _S.12_ ",
        "create foe _F.02_ every 0 minutes 1 times with 100% success ",
        "say 1051 ",
        "add _daughter_ face ",
        "hide npc _daughter_"
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "log 1022 step 1"
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "when _qtime_ and not _S.07_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "injured _F.02_ ",
        "say 1036 "
      ]
    },
    {
      "head": "variable _S.12_",
      "do": []
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "pc at _safehouse_ set _S.14_ ",
        "when _S.08_ and not _S.12_ ",
        "log 1023 step 1",
        "say 1052"
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "when _S.04_ and not _S.14_ ",
        "say 1071 "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgclicked_ and not _insidespawn_",
        "clear _qgclicked_ _clearclick_"
      ]
    },
    {
      "head": "_feedback_ task:",
      "do": [
        "when _qgclicked_ and _insidespawn_",
        "say 1003"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    How are you, %pcf?  If you need",
        "<ce>                   work, I've got somethin' for you.",
        "<ce>                 Standard protection job.  Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               Sure, you're lookin' for more high-class",
        "<ce>                        work these days, right?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   All right.  The client's name is",
        "<ce>                    _victim_, over at _victimhouse_",
        "<ce>                just up the street from here.  %G wants",
        "<ce>                   you over there right away.  Seemed",
        "<ce>                   very agitated, you know the type.",
        "<ce>                     %G'll give you all the details",
        "<ce>                          when you get there."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                Dead? That's bad. You've got to get to the bottom",
        "<ce>                   of this one way or another, so stick with it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                 I don't know how I can thank you for",
        "<ce>                  saving my life, as well as avenging",
        "<ce>                 my father's death.  Please accept this",
        "<ce>                _reward_.  It belonged to my father, and",
        "<ce>                      I would like you to have it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>     Too bad about _victim_, eh?  Apparently he was in more danger",
        "<ce>                           than he realized."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>     I know it wasn't your fault, but that business with _victim_",
        "<ce>        still makes me feel bad.  I shoulda taken the poor chap",
        "<ce>                        more seriously, I guess."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>   _darkb_ lives in ___darkb_, I think.  %G's always hanging around",
        "<ce>    with sinister types, though, so don't go looking for %g2 unless",
        "<ce>                      you're looking for trouble.",
        "                                     <--->",
        "<ce>              _darkb_ hangs around in ___darkb_, mainly."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>     _darkb_ is one of the leaders of the local Dark Brotherhood.",
        "<ce>             %G3 headquarters is in __darkb_ in ___darkb_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " The Fighters Guild of ___questgiver_",
        " has sent me to _victimhouse_",
        " to meet with a client, _victim_,",
        " who is in need of some protection.",
        " _victim_ will give me the full",
        " details himself."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I was too late.  I surprised the",
        " assassins at _victimhouse_, but",
        " _victim_ was already dead.",
        " "
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " I received a note from _daughter_,",
        " who says she is _victim_'s daughter.",
        " She asked me to come visit her at",
        " _daughterhouse_ in __daughterhouse_",
        " if I get the chance."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%qdt:",
        " I went to meet _daughter_, but",
        " it turned out to be an ambush.",
        " I fought my way free, and am now",
        " on my way to _safehouse_ in",
        " __safehouse_ with _daughter_."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "%qdt:",
        " _victim_ was slain by the Dark Brotherhood.",
        " The trail has gone cold for now."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "This is what happens",
        " to people who don't",
        " listen to my warnings.",
        " ",
        "<ce>                                _darkb_"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "Dear %pcn:",
        " ",
        "   My name is _daughter_, daughter",
        " of _victim_.  When I heard of your",
        " heroic action in avenging my father's",
        " death, I wanted to thank you myself.",
        " I would be grateful if you could come",
        " see me, if you have time.",
        " ",
        "<ce>                               _daughter_",
        "<ce>                            _daughterhouse_,",
        "<ce>                            __daughterhouse_"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>               Back off, mate, or we'll do you the same",
        "<ce>                    way we did _victim_ over there."
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce>                     You should spend as much time",
        "<ce>                     sharpening your wits as you do",
        "<ce>                         sharpening your blade,",
        "<ce>                       %pcn.  Nothing is simpler",
        "<ce>                       than laying an ambush for",
        "<ce>                       you Fighters Guild thugs."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>       Did you hear about _victim_?  Cut down in broad daylight",
        "<ce>                            in his own home.",
        "                                     <--->",
        "<ce>         Everyone knows the Dark Brotherhood killed _victim_,",
        "<ce>             but no one is willing to do anything about it."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>           The Dark Brotherhood is furious over some %ra who",
        "<ce>                    killed one of their higher-ups.",
        "                                     <--->",
        "<ce>         The Dark Brotherhood has vowed to track down whoever",
        "<ce>              broke into their headquarters in ___darkb_.",
        "<ce>                 I'm sure glad it's not me they're after."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>               Yes...?  Wait, you're that Fighters Guild",
        "<ce>                  musclehead poor old _victim_ thought",
        "<ce>                     could protect him, aren't you?",
        "<ce>                       Who let this %ra in here?!"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>                            %pcn, look out!",
        "<ce>                              It's a trap!"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                    Thank you from rescuing me from",
        "<ce>                     those assassins.  If you could",
        "<ce>                        get me to _safehouse_ in",
        "<ce>                      __safehouse_, I can make my",
        "<ce>                 escape from %reg on my own from there."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>                    A dusty courier flags you down.",
        "<ce>                      \"%pcn?  Thank %god, at last.",
        "<ce>                        This letter is for you.\""
      ]
    },
    {
      "id": 1071,
      "lines": [
        "<ce>                       Thank you for your help,",
        "<ce>                    but I'll go on my own from here."
      ]
    }
  ]
};
