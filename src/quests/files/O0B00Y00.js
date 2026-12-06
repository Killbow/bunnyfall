// Translated from vendor/dfu-quests/Quests/O0B00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0B00Y00",
  "title": "A Hot Stone",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0B00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "swap",
        "text": "Give _contact_ the _metal_ in exchange for the _gems_, at __contact_ in ___contact_",
        "done": {
          "task": "_npcclicked_"
        },
        "mark": "_contact_"
      },
      {
        "id": "return",
        "text": "Bring the _gems_ back to _questgiver_ in ___questgiver_ before the guards move in",
        "open": {
          "task": "_npcclicked_"
        },
        "done": {
          "task": "_qgclicked_"
        }
      }
    ],
    "branches": [
      {
        "id": "knight",
        "text": "A knight knows you carry the _gems_ _contact_ stole, and will let you go unharmed if you hand it over.",
        "choices": [
          {
            "id": "surrender",
            "text": "Hand over the _gems_",
            "sets": "_S.05_"
          },
          {
            "id": "refuse",
            "text": "Keep the stone and fight your way clear",
            "sets": "_S.06_"
          }
        ]
      }
    ],
    "outcomes": [
      {
        "id": "defied",
        "text": "You stared down a knight, kept the hot stone and brought it home. The family remembers that sort of thing.",
        "on": {
          "all": [
            {
              "task": "_qgclicked_"
            },
            {
              "task": "_S.06_"
            }
          ]
        },
        "pay": "greater",
        "standing": {
          "The_Thieves_Guild": 3
        },
        "legal": -2
      },
      {
        "id": "done",
        "text": "The guards got a lump of _metal_ and an apology; the Guild got its stone.",
        "on": {
          "task": "_qgclicked_"
        },
        "pay": "standard"
      },
      {
        "id": "surrendered",
        "text": "You handed the stolen _gems_ to the law and walked away. The Guild does not forget a rat.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "none",
        "standing": {
          "The_Thieves_Guild": -3
        },
        "legal": 2,
        "failure": true
      },
      {
        "id": "failed",
        "text": "The days ran out, and the hot stone never came home.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "ThievesGuild"
  },
  "cast": {
    "_reward_": {
      "item": "gold"
    },
    "_metal_": {
      "item": "element"
    },
    "_gems_": {
      "item": "gem"
    },
    "_questgiver_": {
      "person": "face 72 group Questor"
    },
    "_contact_": {
      "person": "face 80 group Innkeeper remote"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 18 range 1 4"
    },
    "_guards_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "log 1015 step 0 ",
        "get item _metal_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "toting _gems_ and _questgiver_ clicked ",
        "give pc _reward_ ",
        "end quest "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "toting _metal_ and _contact_ clicked ",
        "create foe _guards_ every 173 minutes 3 times with 25% success ",
        "get item _gems_ ",
        "say 1010 "
      ]
    },
    {
      "head": "_qgtalk_ task:",
      "do": [
        "clicked npc _questgiver_"
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _qgtalk_ and not _qgclicked_",
        "say 1003",
        "clear _clearclick_ _qgtalk_"
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "have _metal_ set _keptmetal_ ",
        "have _gems_ set _keptgems_ ",
        "end quest "
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _guards_ ",
        "prompt 1020 yes _S.05_ no _S.06_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "take _gems_ from pc ",
        "change repute with _questgiver_ by -40 ",
        "restrain foe _guards_ ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_keptmetal_ task:",
      "do": [
        "make _metal_ permanent "
      ]
    },
    {
      "head": "_keptgems_ task:",
      "do": [
        "make _gems_ permanent "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _npcclicked_ and _1stparton_ ",
        "change repute with _questgiver_ by -20 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Listen, %pcf, we got one",
        "<ce>                    of our family who's in trouble.",
        "<ce>                     You got a couple days to help",
        "<ce>                        out one of the family?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Alright then. Guess you're",
        "<ce>                      countin' on not bein' in a",
        "<ce>                        fix yourself some day."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Good %ra. One of our best",
        "<ce>                      catburglars in ___contact_",
        "<ce>                   is holed up in a rat-trap called",
        "<ce>                       __contact_. On %g3 person",
        "<ce>                     is a hot stone %g lifted from",
        "<ce>                   the palace. Now the word is that",
        "<ce>                    someone saw it on %g2, and the",
        "<ce>                   guards are casing the place. Out",
        "<ce>                      of respect for the owner of",
        "<ce>                      __contact_, they're waiting",
        "<ce>                    =1stparton_ days before moving",
        "<ce>                      in. Get over to __contact_",
        "<ce>                          and give _contact_",
        "<ce>                 this hunk of _metal_ in exchange for",
        "<ce>                    the _gems_, and then you bring",
        "<ce>                     it back here. You understand?",
        "<ce>                  Good. Now, hurry, there ain't time."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                        Good to see you, %pcf,",
        "<ce>                     but you ain't supposed to be",
        "<ce>                     empty-handed. You're supposed",
        "<ce>                      to have a _gems_, remember?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                      Good job, %pcf. I hear that",
        "<ce>                         _contact_ showed the",
        "<ce>               guards the piece of _metal_ they thought",
        "<ce>                   was a _gems_, and they bought %g2",
        "<ce>                  a drink as an apology. I tell you,",
        "<ce>                   ain't no life like the life of a",
        "<ce>                  scoundrel. Here's your share of the",
        "<ce>                  _gems_ -- _reward_ gold. You earned",
        "<ce>                               it, %pcf."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Well, everyone knows that _contact_ stole that jewel. Why don't they get %g2?",
        "<--->",
        "There's a lot of posses at __contact_. Guards aren't wanted in there."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The guards finally got _contact_. Guess %g couldn't hold 'em off forever.",
        "<--->",
        "Yeah, they found the %t's _gems_ and arrested that =contact_ alright."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "They had to let _contact_ go after all. Turns out %g was innocent.",
        "<--->",
        "Now how do you mistake _metal_ for a _gems_? They're both rocks, but come on!"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "What is it, %pcf? Want that _gems_ back? I bet you do!"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                      Don't you remember that you",
        "<ce>                 were s'posed to get that _gems_ from",
        "<ce>                      _contact_, and give %g2 the",
        "<ce>                       _metal_ I gave you? %oth!",
        "<ce>                   You'd think it was hard science."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>                   %oth, %pcf, you're a life saver.",
        "<ce>                    Turns out someone saw me with a",
        "<ce>                _gems_ and they figure it's the stolen",
        "<ce>                   gem. This hunk of _metal_ will be",
        "<ce>                  my ticket out of here. Remind me to",
        "<ce>                  buy you a drink sometime. Now hurry",
        "<ce>                         back to _questgiver_.",
        "<ce>                  They're gonna be real suspicious if",
        "<ce>                 you're not back in =1stparton_ days."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _questgiver_ of",
        " the Thieves Guild in ___questgiver_",
        " has sent me to ___contact_",
        " to a dive called __contact_.",
        " I have a _metal_ I am",
        " supposed to give _contact_",
        " in exchange for the stolen rock %g",
        " was seen with. I have =1stparton_",
        " days to get this done."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                      I have it on good authority",
        "<ce>                       that you have the _gems_",
        "<ce>                         that _contact_ stole.",
        "<ce>                       Hand it over and I'll let",
        "<ce>                           you go unharmed."
      ]
    }
  ]
};
