// Translated from vendor/dfu-quests/Quests/S0000015.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000015",
  "title": "Lysandus' Revenge",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000015.txt",
  "sheet": {
    "objectives": [
      {
        "id": "woodborne",
        "text": "Bring down Lord Woodborne, Lysandus's murderer, by his death or his disgrace",
        "open": {
          "step": 2
        },
        "done": {
          "task": "_S.08_"
        },
        "mark": "WoodbourneHall1"
      },
      {
        "id": "diary",
        "text": "Show Woodborne's diary to someone who will see him punished",
        "optional": true,
        "open": {
          "step": 3
        },
        "done": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "task": "_S.04_"
            }
          ]
        },
        "fail": {
          "any": [
            {
              "task": "_S.05_"
            },
            {
              "task": "_S.06_"
            },
            {
              "task": "_S.07_"
            }
          ]
        }
      }
    ],
    "outcomes": [
      {
        "id": "slain",
        "text": "Lord Woodborne is dead by your hand, and Lysandus's ghost has its vengeance.",
        "on": {
          "task": "_S.00_"
        },
        "pay": "none"
      },
      {
        "id": "tried",
        "text": "Wayrest's crown has Woodborne's diary; he will die a traitor, and Lysandus's ghost has its vengeance.",
        "on": {
          "task": "_S.03_"
        },
        "pay": "own"
      },
      {
        "id": "claimed",
        "text": "Woodborne's diary reached those who loved Lysandus, and things from beyond the grave carried Woodborne off.",
        "on": {
          "task": "_S.04_"
        },
        "pay": "none"
      },
      {
        "id": "sold",
        "text": "You sold Woodborne's diary for gold; Lysandus's murderer went unpunished and his ghost still walks.",
        "on": {
          "task": "_S.07_"
        },
        "pay": "betrayal"
      },
      {
        "id": "accused",
        "text": "You showed Woodborne's diary to Daggerfall's crown, and Gothryd's guards turned on you.",
        "on": {
          "task": "_S.06_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "dismissed",
        "text": "Queen Akorithi called Woodborne's diary trash, and Lysandus's murderer went unpunished.",
        "on": {
          "task": "_S.05_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "Lord Woodborne went unpunished.",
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
      "item": "gold range 10000 to 20000"
    },
    "_gold_": {
      "item": "gold"
    },
    "_medora_": {
      "person": "named Medora atHome"
    },
    "_helseth_": {
      "person": "named Prince_Helseth atHome"
    },
    "_aubki_": {
      "person": "named Queen_Aubk-i atHome"
    },
    "_akorithi_": {
      "person": "named Queen_Akorithi atHome"
    },
    "_gortwog_": {
      "person": "named Gortwog atHome"
    },
    "_mynisera_": {
      "person": "named Mynisera atHome"
    },
    "_nulfaga_": {
      "person": "named Nulfaga atHome"
    },
    "_F.01_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": "Item WoodborneDiary letter used 1011",
      "do": []
    },
    {
      "head": "Person Barenziah face 8 named Queen_Barenziah atHome",
      "do": []
    },
    {
      "head": "Person Eadwyre named King_Eadwyre atHome",
      "do": []
    },
    {
      "head": "Person Gothryd face 152 named King_Gothryd atHome",
      "do": []
    },
    {
      "head": "Person KingOfWorms0 named King_of_Worms atHome",
      "do": []
    },
    {
      "head": "Place WoodbourneHall2 permanent WoodbourneHall4",
      "do": []
    },
    {
      "head": "Place WoodbourneHall1 permanent WoodbourneHall5",
      "do": []
    },
    {
      "head": "Foe Woodborne is Knight",
      "do": []
    },
    {
      "head": null,
      "do": [
        "place item WoodborneDiary at WoodbourneHall2 marker 1",
        "log 1019 step 2 ",
        "reveal WoodbourneHall1 in province 23 at 194859 ",
        "WoodborneDiary used do _S.01_ ",
        "place foe Woodborne at WoodbourneHall1 marker 2"
      ]
    },
    {
      "head": "_grabdiary_ task:",
      "do": [
        "clicked item WoodborneDiary",
        "say 1010"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "killed 1 Woodborne ",
        "say 1045 "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "log 1018 step 3 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured Woodborne ",
        "say 1040 ",
        "cast Spell_Reflection spell on Woodborne ",
        "cast Heal spell on Woodborne ",
        "cast Shield spell on Woodborne "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting WoodborneDiary and Eadwyre clicked ",
        "toting WoodborneDiary and _helseth_ clicked ",
        "toting WoodborneDiary and Barenziah clicked ",
        "get item _reward_ ",
        "rumor mill 1021 ",
        "say 1031 ",
        "make _reward_ permanent ",
        "change repute with Eadwyre by +50 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "toting WoodborneDiary and _nulfaga_ clicked ",
        "toting WoodborneDiary and _medora_ clicked ",
        "toting WoodborneDiary and _mynisera_ clicked ",
        "rumor mill 1022 ",
        "say 1032 ",
        "change repute with _nulfaga_ by +25 ",
        "change repute with _medora_ by +25 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting WoodborneDiary and _akorithi_ clicked ",
        "say 1030 "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "toting WoodborneDiary and _aubki_ clicked ",
        "toting WoodborneDiary and Gothryd clicked ",
        "create foe _F.01_ every 1 minutes 5 times with 100% success ",
        "say 1034 ",
        "change repute with Gothryd by -40 ",
        "change repute with Eadwyre by -40 ",
        "legal repute -50 "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "toting WoodborneDiary and _gortwog_ clicked ",
        "toting WoodborneDiary and KingOfWorms0 clicked ",
        "get item _gold_ ",
        "say 1033 ",
        "make _gold_ permanent ",
        "change repute with _gortwog_ by +20 ",
        "change repute with KingOfWorms0 by +20"
      ]
    },
    {
      "head": "LiftedCurse _S.08_",
      "do": [
        "when _S.03_ or _S.04_ or _S.00_ ",
        "play video 13",
        "remove log step 2",
        "remove log step 3"
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.05_ or _S.07_ or _S.06_ ",
        "end quest "
      ]
    },
    {
      "head": "MyniseraSatisfied _S.10_",
      "do": []
    },
    {
      "head": "GothrydGotTotem _S.11_",
      "do": []
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "when _S.08_ and _S.10_ and _S.12_ ",
        "start quest 8 8 ",
        "end quest "
      ]
    },
    {
      "head": "KingOfWormsSatisfied _S.12_",
      "do": []
    }
  ],
  "messages": [
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There were some strange men here asking about a %ra named %pcn.",
        "<--->",
        "Didn't like the look of those thugs. Thank %god they moved on."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The stars foretell dreams that will never come true.",
        "<--->",
        "There are dangerous portents the oracles of %reg have foreseen."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "I hear things are getting kind of rocky in Wayrest.",
        "<--->",
        "I heard that they found the body of King Lysandus!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "That looks like Lord Woodborne's private journal.",
        "<--->",
        "Lord Woodborne's private journal."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Page 7",
        " ",
        " from childhood. I know that Gothryd would not refuse",
        " his aid, but I must bide my time to ask. After all,",
        " Elysana is still heiress of Wayrest and I am her",
        " betrothed. So it should be that when Eadwyre dies",
        " (which he is bound to do, sooner rather than later)",
        " I will be king.",
        "    If it weren't for that bitch queen and her brats,",
        " I would and could be patient. Never trust a dark elf,",
        " the old saying goes, for you cannot read truth in",
        " their eyes. If Barenziah has her way, Helseth will",
        " be heir and Elysana will be married off to some far-",
        " off kingdom. Morgiah is already promised to the",
        " heir of Firsthold, but they keep her around to spread",
        " the poison against Elysana, and especially, me.",
        "    Barenziah doesn't trust me, this I can tell.",
        " I will deal with her just as I did with Lysandus.",
        " The fool should have agreed to support me. Gortwog",
        " and his orcs almost saved him. I'll deal with those",
        " sub-humans once I sit upon the throne of Wayrest.",
        "    First it is important to solidify my power base.",
        " I can (almost certainly) rely on Gothryd to support",
        " my bid for the throne, if Helseth is made heir. I",
        " have a spy network equaling that of Eadwyre, Gothryd,",
        " Akorithi, or the Emperor. Perhaps the Necromancers",
        " and the Underking's networks are more extensive, but",
        " I doubt it. The problem is raw physical power. I do",
        " not have a standing army. I need the gold to raise"
      ]
    },
    {
      "id": 1018,
      "lines": [
        "%qdt:",
        " I found a most-damning couple of pages",
        " in Woodborne Hall. I'm sure Lord Woodborne",
        " would be quite livid if they were to fall",
        " into the wrong hands."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%qdt:",
        " Lysandus' ghost appeared to me and told me",
        " that only the death or humiliation of his",
        " murderer, Lord Woodborne, would lay his soul",
        " to rest. Lord Woodborne is a noble of Wayrest",
        " and betrothed to Princess Elysana. He has a",
        " castle in the wilderness of Wayrest."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "I hear Lord Woodborne was beheaded for treason.",
        "<--->",
        "They caught Lord Woodborne and tried him for treason."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "I heard a flock of Daedra descended upon Lord Woodborne and carried him off.",
        "<--->",
        "Things from beyond the grave rose and assaulted Woodborne Hall!",
        "--added \"and\" to fix poor grammar",
        "<--->",
        "I hear Lord Woodborne cheated the Mages Guild. They sent demons to kill him.",
        "--added \"to\" to fix poor grammar"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "I heard that Lord Woodborne will be marrying Princess Elysana.",
        "<--->",
        "Lord Woodborne is in high favor these days at Castle Wayrest."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>             This means little to me. It is trash fit only",
        "<ce>            for being burnt. Gothryd and Woodborne plotting",
        "<ce>                  to kill Lysandus. Really! Go away."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>             This is atrocious! After all the affection we",
        "<ce>          showered on that fool Woodborne! We nearly married",
        "<ce>           that villainous swine to Elysana -- nearly handed",
        "<ce>          the throne of Wayrest to a cad of the first order!",
        "<ce>           Good %pcf, it was the right thing to do to bring",
        "<ce>             this to our attention. Rest assured that Lord",
        "<ce>            Woodborne will be arrested and executed for his",
        "<ce>           treason, his name barred from the books of honor,",
        "<ce>              his acquaintances interrogated, his fortune",
        "<ce>            confiscated. As a gift, please allow me to give",
        "<ce>             you _reward_ gold pieces as your share of his",
        "<ce>                        property confiscations."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>                Lord Woodborne is the slayer of my dear",
        "<ce>               Lysandus. There shall be justice, and it",
        "<ce>              shall come from my hand! You would do best",
        "<ce>              to stay clear of Woodborne Hall and Wayrest",
        "<ce>                          for some time, %pcn."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>               This information is quite valuable, %pcf.",
        "<ce>              Let me gift you with _gold_ gold for giving",
        "<ce>               it to me. This will be quite handy in the",
        "<ce>                           coming conflict."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>               You were completely correct to bring this",
        "<ce>               to me. Otherwise, it might have gotten out",
        "<ce>               where it could do Lord Woodborne damage.",
        "<ce>                        Guards! Kill this %ra!"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                      You! You're that %ra %pcn.",
        "<ce>              You have been a thorn in my side for a long",
        "<ce>                 time now. A wiser %ra would have let",
        "<ce>              sleeping kings lie. Especially when I have",
        "<ce>             gone to such great lengths to kill them. Yes",
        "<ce>               %pcf, I killed King Lysandus. And now it",
        "<ce>               will be a pleasure to slay you. En garde!"
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                  \"I am...done in. It is up...to...to",
        "<ce>                  Gothryd now. May you...rot in hell",
        "<ce>                   %pcn. I most...certainly shall.\"",
        "<ce>                                    ",
        "<ce>                        Lord Woodborne is dead."
      ]
    }
  ],
  "order": [
    "task:0",
    "cast:_reward_",
    "cast:_gold_",
    "task:1",
    "task:2",
    "cast:_medora_",
    "cast:_helseth_",
    "task:3",
    "cast:_aubki_",
    "cast:_akorithi_",
    "task:4",
    "cast:_gortwog_",
    "cast:_mynisera_",
    "cast:_nulfaga_",
    "task:5",
    "task:6",
    "task:7",
    "cast:_F.01_",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22",
    "task:23"
  ]
};
