// Translated from vendor/dfu-quests/Quests/Q0C00Y04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "Q0C00Y04",
  "title": "A Special Mixture",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/Q0C00Y04.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Carry the coven's potion to _mage_ at the Mages Guild of ___mguild_. Beware those who hunt it by night.",
        "done": {
          "task": "_S.02_"
        },
        "mark": "_mguild_"
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The potion reached the Mages Guild whole, and ==qgiver_ have the mages' regard.",
        "on": {
          "task": "_reward_"
        },
        "pay": "standard"
      },
      {
        "id": "drunk",
        "text": "You drank from the coven's potion, and _mage_ would not pay for a desecrated formula.",
        "on": {
          "task": "_S.04_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The potion never reached the Mages Guild, and the peace with the mages is broken.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Witches"
  },
  "cast": {
    "_potion_": {
      "item": "Pure_water"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mage_": {
      "person": "face 105 faction The_Mages_Guild remote"
    },
    "_mguild_": {
      "place": "remote magery"
    },
    "_queston_": {
      "clock": "00:00 0 flag 1 range 0 2"
    },
    "_vampire_": {
      "foe": "is Vampire"
    },
    "_werewolf_": {
      "foe": "is Werewolf"
    },
    "_wereboar_": {
      "foe": "is Wereboar"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _potion_ ",
        "_potion_ used do _S.03_ ",
        "place npc _mage_ at _mguild_ "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "make _potion_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "daily from 06:40 to 17:20 "
      ]
    },
    {
      "head": "until _S.01_ performed:",
      "do": [
        "create foe _werewolf_ every 19 minutes 12 times with 50% success msg 1013 ",
        "create foe _wereboar_ every 11 minutes 10 times with 40% success msg 1014 ",
        "create foe _vampire_ every 15 minutes 7 times with 70% success msg 1012 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting _potion_ and _mage_ clicked "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "say 1015 ",
        "cure vampirism ",
        "cure lycanthropy "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "when _S.02_ and _S.03_ ",
        "say 1017 ",
        "end quest "
      ]
    },
    {
      "head": "_reward_ task:",
      "do": [
        "when _S.02_ and not _S.03_ ",
        "give pc _gold_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     ==qgiver_ have been contacted",
        "<ce>                  by the Mages Guild and asked about a",
        "<ce>                 special potion, a very sacred formula",
        "<ce>                         much desired in %reg.",
        "<ce>                  They would be willing to pay _gold_",
        "<ce>                   gold pieces for it, which would be",
        "<ce>                  yours. All we want is the regard of",
        "<ce>                   the Mages Guild. The journey will",
        "<ce>                      not be an easy one. Are you",
        "<ce>                              interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                           I understand. I'm",
        "<ce>                          disappointed, but I",
        "<ce>                              understand."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     Very good, %pcf. Here is the",
        "<ce>                 potion. Now, you should be safe during",
        "<ce>                the day, for those who want it strictly",
        "<ce>                  travel by night. They are expecting",
        "<ce>                    the potion at the Mages Guild of",
        "<ce>                        ___mguild_ in =queston_",
        "<ce>                      days or less, so tarry not.",
        "<ce>                       Ask for a mage by the name",
        "<ce>                               of _mage_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Ah, a most rare and wondrous",
        "<ce>                   formula. Here are your _gold_ gold",
        "<ce>                      pieces. A bargain price for",
        "<ce>                              this potion."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The peace between the Mages Guild and ==qgiver_ is surprising.",
        "<--->",
        "It won't last, this peace between the mages and the witches."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "==qgiver_ went back on an agreement with the Mages Guild.",
        "<--->",
        "The Mages Guild is cutting off relations with ==qgiver_."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The potion ==qgiver_ gave the Mages Guild cures vampirism!",
        "<--->",
        "The potion ==qgiver_ gave the Mages Guild cures lycanthropy!"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "The Mages Guild tells us the transaction went through. Thank you, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  We have been working to strengthen",
        "<ce>                  relations with the Mages Guild, but",
        "<ce>                   thou hast destroyed all by failing",
        "<ce>                     to deliver that potion, %pcf.",
        "<ce>                    Get thee from my sight. I cannot",
        "<ce>                         stand to look on thee."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " ==qgiver_ has",
        " sent me to the Mages Guild of",
        " ___mguild_ with a",
        " mysterious potion. I am to look",
        " out at nighttime for those who",
        " might want the potion. The name",
        " of the mage who will pay me",
        " _gold_ gold pieces for the potion",
        " is _mage_. I have",
        " =queston_ days to accomplish this",
        " delivery."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                     A voice gritty with the dirt",
        "<ce>                    of the grave hisses, \"You! That",
        "<ce>                         potion belongs to us!\"",
        "                                     <--->",
        "<ce>                    \"Give me the potion,\" somebody",
        "<ce>                     snarls. \"It doesn't belong to",
        "<ce>                                 you!\"",
        "                                     <--->",
        "<ce>                       You hear someone howl an",
        "<ce>                    unnatural, savage cry of desire.",
        "<ce>                       \"The potion! The potion!\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                              The howl of",
        "<ce>                           a wolf sounds out.",
        "                                     <--->",
        "<ce>                          You hear something",
        "<ce>                          snarl a piteous cry",
        "<ce>                              of yearning.",
        "                                     <--->",
        "<ce>                       The cry of a wolf pierces",
        "<ce>                      the night. It is not a howl",
        "<ce>                      of hunger, but of yearning."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                           The high-pitched",
        "<ce>                            shriek of a boar",
        "<ce>                           pierces the night.",
        "                                     <--->",
        "<ce>                         You hear the guttural",
        "<ce>                      snarl of a boar, its timbre",
        "<ce>                        shaking in desperation.",
        "                                     <--->",
        "<ce>                       The still night suddenly",
        "<ce>                      breaks with the high-pitched",
        "<ce>                        snarl of an angry boar."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                           You feel strange."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "Error: Questtext 1016 Called."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>                     What's this? The formula has",
        "<ce>                   been desecrated! I am disappointed",
        "<ce>                   that you cannot do this one simple",
        "<ce>                             thing for me."
      ]
    }
  ]
};
