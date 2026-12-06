// Translated from vendor/dfu-quests/Quests/S0000006.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000006",
  "title": "Elysana's Robe",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000006.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Bring Princess Elysana's robe to Lord Castellian at _casfort_ in ___casfort_",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.03_"
        },
        "fail": {
          "clockDone": "_queston_"
        },
        "mark": "_casfort_"
      },
      {
        "id": "return",
        "text": "Return to Princess Elysana at Castle Wayrest",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "success": "delivered",
    "outcomes": [
      {
        "id": "delivered",
        "text": "Lord Castellian put on the robe and the daedra it summoned took him; Princess Elysana paid you well.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "unravelled",
        "text": "You found the daedric charm sewn into the robe and fought off what it called; Lord Castellian never wore it.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "refused",
        "text": "You declined Princess Elysana's errand.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The robe never reached Lord Castellian in time.",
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
    "_I.00_": {
      "item": "Formal_cloak anyInfo QuestorPostsuccess used QuestorPostfailure"
    },
    "_jewelry_": {
      "item": "trinket"
    },
    "_I.04_": {
      "item": "dead_body"
    },
    "_elysana_": {
      "person": "named Princess_Elysana atHome"
    },
    "_casfort_": {
      "place": "remote house1"
    },
    "_S.04_": {
      "clock": "04:00 01:40"
    },
    "_queston_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.16_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is Daedra_seducer"
    },
    "_F.01_": {
      "foe": "is 2 Knight"
    },
    "_F.02_": {
      "foe": "is 2 Spellsword"
    },
    "_F.03_": {
      "foe": "is Daedra_seducer"
    },
    "_F.04_": {
      "foe": "is Daedroth"
    },
    "_F.05_": {
      "foe": "is Daedroth"
    }
  },
  "stages": [
    {
      "head": "Person Castellian face 1 named Lord_Castellian anyInfo 1030",
      "do": []
    },
    {
      "head": null,
      "do": [
        "prompt QuestorOffer yes yes no _no_ ",
        "have _I.04_ set _deadbody_"
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _S.01_ and _S.03_ ",
        "give pc _jewelry_ ",
        "start task _S.07_ ",
        "change repute with _elysana_ by +10 ",
        "drop _elysana_ as questor "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _elysana_ "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting _I.00_ and Castellian clicked saying 1022 ",
        "pc at _casfort_ set _S.12_ ",
        "place item _I.04_ at _casfort_",
        "start timer _S.04_ ",
        "hide npc Castellian "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "create foe _F.02_ every 53 minutes 20 times with 15% success "
      ]
    },
    {
      "head": "_queston_ task:",
      "do": [
        "when _S.15_ and _S.02_ ",
        "drop _elysana_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_deadbody_ task:",
      "do": [
        "take _I.04_ from pc"
      ]
    },
    {
      "head": "UnknownElysanna _S.06_",
      "do": []
    },
    {
      "head": "ElysannaSatisfied _S.07_",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "_I.00_ used do _S.02_ ",
        "start timer _queston_ ",
        "log 1010 step 0 ",
        "get item _I.00_ ",
        "say AcceptQuest ",
        "add _elysana_ as questor ",
        "create npc at _casfort_ ",
        "place npc Castellian at _casfort_ "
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
      "head": "_S.10_ task:",
      "do": [
        "injured _F.03_ saying 1020 ",
        "injured _F.04_ ",
        "say 1020 "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.01_ and not _S.03_ ",
        "clear _S.01_ _clearclick_ "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "create foe _F.01_ every 2 minutes 4 times with 50% success "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "injured _F.00_ ",
        "injured _F.05_ ",
        "say 1023 ",
        "restrain foe _F.00_ "
      ]
    },
    {
      "head": "_greklith_ task:",
      "do": [
        "injured _F.01_ saying 1021 ",
        "injured _F.02_ saying 1021 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "killed 3 _F.03_ "
      ]
    },
    {
      "head": "variable _S.16_",
      "do": []
    },
    {
      "head": "UnknownHelseth _S.17_",
      "do": []
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when not _S.17_ and _S.02_ ",
        "create foe _F.03_ every 1 minutes 3 times with 20% success "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.17_ and _S.02_ ",
        "create foe _F.04_ every 1 minutes 3 times with 20% success "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when not _S.17_ and _S.12_ ",
        "create foe _F.00_ every 1 minutes 3 times with 50% success "
      ]
    },
    {
      "head": "_S.21_ task:",
      "do": [
        "when _S.17_ and _S.12_ ",
        "create foe _F.05_ every 1 minutes 32768 times with 100% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      Hello, %pcf. I am Elysana,",
        "<ce>               King Eadwyre's child and heir apparent to",
        "<ce>                Wayrest. Perhaps you could help me out",
        "<ce>               of a bit of an embarrassing predicament.",
        "<ce>                The senior member of the elder council,",
        "<ce>               my father's good friend Lord Castellian,",
        "<ce>                has left court on holiday and I forgot",
        "<ce>                to return a cloak I borrowed from him.",
        "<ce>                If it isn't too much of a bore to you,",
        "<ce>                 would you mind bringing it to him in",
        "<ce>                    ___casfort_? I could offer you",
        "<ce>                    a lovely _jewelry_ as payment."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                             No? Oh, %oth."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 How frightfully nice of you to help a",
        "<ce>               silly girl like myself. Here's the robe.",
        "<ce>                 Now, it's very important that milord",
        "<ce>                Castellian has the robe soon. He is at",
        "<ce>                     one of his houses, _casfort_",
        "<ce>               in ___casfort_. Lord Castellian shouldn't",
        "<ce>               be too hard to find, just ask around for",
        "<ce>                   him or for _casfort_ and give him",
        "<ce>                the robe. I do really appreciate this,",
        "<ce>                       %pcf. It really shouldn't",
        "<ce>              take you longer than =queston_ days to get",
        "<ce>                      to ___casfort_ and back, so",
        "<ce>                          I'll see you then."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                I know Lord Castellian doesn't have his",
        "<ce>                 robe yet, and he's not a patient man."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>             Oh, how marvelous you are. Here, let me give",
        "<ce>               you the _jewelry_ I promised you. I hope",
        "<ce>             Lord Castellian appreciates the extra work I",
        "<ce>               put into the robe. It is a real attention-",
        "<ce>              getter now. Let me give you something more",
        "<ce>                  than the _jewelry_, %pcf. My father",
        "<ce>             is very interested in a certain ancient relic",
        "<ce>               called the Totem of Tiber Septim. He has",
        "<ce>             spies all over the place looking for it. When",
        "<ce>             they find it, my father will need someone to",
        "<ce>             secure it. Obviously, whoever he chooses will",
        "<ce>              be fabulously well-rewarded. I'll give him",
        "<ce>                your name. That is the least I can do."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Lord Castellian is backing legislation which will make Helseth heir apparent.",
        "<--->",
        "Princess Elysana is out of favor with the senior member of the elder council."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Lord Castellian returned to Castle Wayrest from _casfort_. Holiday's over.",
        "<--->",
        "Princess Elysana does not look happy to see Lord Castellian back from holiday."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Lord Castellian has disappeared from _casfort_ where he was on holiday.",
        "<--->",
        "King Eadwyre is suspecting foul play in the disappearance of Lord Castellian."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Beautiful robes. Nothing particularly unusual about them.",
        "<--->",
        "Excellent craftsmanship. Someone put a lot of heart into the embroidery."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Some kind of daedric incantations embroidered into the cloth.",
        "<--->",
        "A daedra summoning ritual has been embroidered into this robe."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Princess Elysana has asked me to bring a",
        " robe to the elder member of the Wayrest",
        " Elder Council, Lord Castellian at his",
        " manor in ___casfort_, _casfort_.",
        " I need to be back at Castle Wayrest",
        " in =queston_ days."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                     Fool! Some enterprising soul",
        "<ce>                       has given you a robe that",
        "<ce>                       summoned me to slay you.",
        "<ce>                            How delicious!"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                       Death to the traitor that",
        "<ce>                     assassinated Lord Castellian!",
        "                                     <--->",
        "<ce>                       You shall pay for killing",
        "<ce>                            my liege lord.",
        "                                     <--->",
        "<ce>                     Assassin! Lord Castellian was",
        "<ce>                    the best of men. You shall die",
        "<ce>                           for what you did."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                   \"A gift from Lady Elysana. Thank",
        "<ce>                         you, %pcn. It fits me",
        "<ce>                            like a glove.\"",
        "<ce>                                    ",
        "<ce>                    You feel a tearing sound, as if",
        "<ce>                   the fabric of reality were being",
        "<ce>                             ripped open."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>                     Leave this place, little %ra.",
        "<ce>                      We have come to claim Lord",
        "<ce>                    Castellian. You have done your",
        "<ce>                    part by delivering his funeral",
        "<ce>                       shroud which summoned us."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "Lord Castellian is the most powerful council member of Wayrest.",
        "<--->",
        "They say that Princess Elysana has little love for Lord Castellian.",
        "<--->",
        "Lord Castellian makes no secret of his desire to wed Princess Elysana."
      ]
    }
  ],
  "order": [
    "cast:_I.00_",
    "cast:_jewelry_",
    "cast:_I.04_",
    "cast:_elysana_",
    "task:0",
    "cast:_casfort_",
    "cast:_S.04_",
    "cast:_queston_",
    "cast:_S.16_",
    "cast:_F.00_",
    "cast:_F.01_",
    "cast:_F.02_",
    "cast:_F.03_",
    "cast:_F.04_",
    "cast:_F.05_",
    "task:1",
    "task:2",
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
    "task:15",
    "task:16",
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22",
    "task:23",
    "task:24"
  ]
};
