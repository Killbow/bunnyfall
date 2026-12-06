// Translated from vendor/dfu-quests/Quests/S0000004.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000004",
  "title": "Morgiah's Wedding",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000004.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver Princess Morgiah's letter to the _necs_ in Scourg Barrow, in the Dragontail Mountains",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.03_"
        },
        "fail": {
          "clockDone": "_2ndgo_"
        },
        "mark": "_scourgbarrow_"
      },
      {
        "id": "reply",
        "text": "Bring the _necs_'s reply to Princess Morgiah within the month",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.02_"
        },
        "fail": {
          "clockDone": "_2ndgo_"
        }
      }
    ],
    "success": "engaged",
    "outcomes": [
      {
        "id": "engaged",
        "text": "Princess Morgiah has the necromancers' answer, and told you Gortwog the Orc holds the Emperor's letter.",
        "on": {
          "task": "_S.02_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You turned down Princess Morgiah.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "Princess Morgiah's letter went unanswered in time.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "MainQuest"
  },
  "cast": {
    "_reward_": {
      "item": "trinket"
    },
    "_morgiah_": {
      "person": "named Princess_Morgiah"
    },
    "_necs_": {
      "person": "named King_of_Worms atHome"
    },
    "_scourgbarrow_": {
      "place": "permanent ScourgBarrow1"
    },
    "_2ndgo_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_S.01_": {
      "clock": "7.00:00 14.00:00"
    },
    "_letterdelay_": {
      "clock": "1.00:00"
    }
  },
  "stages": [
    {
      "head": "Item letter44 letter used 1010",
      "do": []
    },
    {
      "head": "Item letter13 letter used 1011",
      "do": []
    },
    {
      "head": "Item engagement letter used 1014",
      "do": []
    },
    {
      "head": null,
      "do": [
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "_2ndgo_ task:",
      "do": [
        "drop _morgiah_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "repute with _morgiah_ exceeds 10 do _S.07_ ",
        "rumor mill 1013 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "have engagement set _S.10_ ",
        "give pc engagement notify 1015 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting letter13 and _morgiah_ clicked ",
        "give pc _reward_ ",
        "start timer _S.01_ ",
        "stop timer _2ndgo_ ",
        "remove log step 0 ",
        "start task _S.08_ ",
        "change repute with _morgiah_ by +10 ",
        "drop _morgiah_ as questor "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting letter44 and _necs_ clicked saying 1016 ",
        "get item letter13 ",
        "change repute with _necs_ by +10 "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "yes task:",
      "do": [
        "start timer _2ndgo_ ",
        "log 1012 step 0 ",
        "get item letter44 ",
        "reveal _scourgbarrow_ in province 1 at 450958 ",
        "say AcceptQuest ",
        "add _morgiah_ as questor "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say RefuseQuest ",
        "end quest "
      ]
    },
    {
      "head": "MorgiahSatisfied _S.08_",
      "do": []
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.01_ and not _S.07_",
        "start quest 21 21 ",
        "end quest "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "start timer _letterdelay_"
      ]
    },
    {
      "head": "_letterdelay_ task:",
      "do": [
        "start quest 21 21 ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                You're trying to track down that letter",
        "<ce>               of the Emperor's, yes? There are very few",
        "<ce>               scandals in the Bay of which I am totally",
        "<ce>             ignorant. I could give you some information,",
        "<ce>              but nothing is without a price, that I know",
        "<ce>               well. I need a champion who doesn't fear the",
        "<ce>                 fire of Oblivion. Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>              Pity. I will find someone else to help me.",
        "<ce>             But who will you find to help you, I wonder?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               %oth, that is a relief to me. Do not ask",
        "<ce>             any questions -- get this letter to a certain",
        "<ce>               high-level sorcerer at the Necromancers'",
        "<ce>                crypt, Scourg Barrow in the Dragontail",
        "<ce>               Mountains. Avoid the rift. If you see it,",
        "<ce>                        you have gone too far.",
        "<ce>                                    ",
        "<ce>                  They will not be expecting you and",
        "<ce>               will not wait for any introductions. The",
        "<ce>               necromancers feel that death is a reward",
        "<ce>              for the living, not a punishment. Once you",
        "<ce>              have delivered the letter, they would feel",
        "<ce>                no need to guarantee your safety. It is",
        "<ce>                their way. I need the letter delivered",
        "<ce>                     and a response from _necs_ in",
        "<ce>              my hand one month from now at the absolute",
        "<ce>                   latest. The risks are very high,",
        "<ce>                       %pcf, please do not fail."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    I need a response to my letter",
        "<ce>                          from _necs_, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                It's done! I'll be queen of Firsthold!",
        "<ce>            Although I'm sure the engagement will be quite",
        "<ce>            lengthy. Now, I promised you information about",
        "<ce>                         the Emperor's letter.",
        "<ce>                                    ",
        "<ce>            The letter you seek is in the hands of Gortwog,",
        "<ce>            the Warlord of the Orcs. He bought it from the",
        "<ce>            Thieves Guild of Daggerfall after one of their",
        "<ce>                  number stole it from Queen Aubk-i.",
        "<ce>                                    ",
        "<ce>            I confess I don't know why the Emperor sent it",
        "<ce>            to Aubk-i. The girl is innocent to a fault, and",
        "<ce>             everyone knows that Gothryd is not the loyal",
        "<ce>           empire toady that Lysandus was. Of course my own",
        "<ce>           family... well enough of this boring court gossip.",
        "<ce>                                    ",
        "<ce>              If you really want to find this letter, you",
        "<ce>             should get in good with Mynisera, the former",
        "<ce>               Queen of Daggerfall, and Queen Mother to",
        "<ce>              Gothryd. I wouldn't directly approach her.",
        "<ce>                 Start with someone of lower station."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "If it weren't for Morgiah's reputation, Wayrest would embrace her brother.",
        "<--->",
        "How could we crown the brother of a manipulative witch like Princess Morgiah?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Princess Morgiah's mood has worsened. And no one has as bad a temper as she.",
        "<--->",
        "I suppose it is time that Princess Morgiah married. But who would want her?"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Princess Morgiah is engaged to the King of Firsthold. A miracle of %god indeed.",
        "<--->",
        "What could've possessed the King of Firsthold to propose marriage to Morgiah?",
        "<--->",
        "Morgiah has a three-year engagement! Royals are a strange lot."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  You've failed me, %pcf. I required an answer from _necs_ within one month.",
        "<ce>                  Now you dare return to me so late? Begone!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "_necs_,",
        "<ce>                                    ",
        "<ce>                I agree to your terms. I will give you",
        "<ce>              my first and you will exert your influence",
        "<ce>              on the King of Firsthold on Sumurset Isle.",
        "<ce>               Only you can let him speak with his dead",
        "<ce>              son. For that, he would even marry Nulfaga!",
        "<ce>                                    ",
        "<ce>                                 -- M"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Princess,",
        "<ce>                                    ",
        " Done.",
        "<ce>                                    ",
        "<ce>                               -- _necs_"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " Princess Morgiah of Wayrest has",
        " asked me to deliver a letter to the",
        " _necs_ of the Necromancers",
        " of Scourg Barrow in the Dragontail",
        " Mountains. She said to avoid the rift,",
        " whatever that is. If I see it, I have",
        " gone too far. She wants a reply back",
        " in a month."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Princess Morgiah has left Wayrest for Sumurset Isle and the King of Firsthold.",
        "<--->",
        "Wayrest has cemented relations with the High Elves of Firsthold by marriage.",
        "<--->",
        "Firsthold has a new queen, and Wayrest has lost a princess.",
        "<--->",
        "Morgiah will be happy being Karoodil's queen in Firsthold.",
        "<--->",
        "Morgiah will be the first queen of Firsthold who isn't a High Elf."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                           King Eadwyre and",
        "<ce>                           Queen Barenziah,",
        "<ce>                       Sovereigns of the Kingdom",
        "<ce>                              of Wayrest",
        "<ce>                 Are Proud to Announce The Engagement",
        "<ce>                   of Morgiah, Princess of Wayrest,",
        "<ce>                             to Karoodil,",
        "<ce>                           King of Firsthold",
        "<ce>                       in the Isle of Sumurset."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>           A young lad with the Rose of Wayrest embroidered",
        "<ce>           on his surcoat appears at your side, hands you an",
        "<ce>                    engraved card, and disappears."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>                  Very good. If you are not rewarded",
        "<ce>                   with death by the loyal servants",
        "<ce>                   of the Barrow, give this note to",
        "<ce>                       Princess Morgiah, please."
      ]
    }
  ],
  "order": [
    "task:0",
    "task:1",
    "cast:_reward_",
    "task:2",
    "cast:_morgiah_",
    "cast:_necs_",
    "cast:_scourgbarrow_",
    "cast:_2ndgo_",
    "cast:_S.01_",
    "cast:_letterdelay_",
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
    "task:15"
  ]
};
