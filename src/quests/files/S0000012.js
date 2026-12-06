// Translated from vendor/dfu-quests/Quests/S0000012.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000012",
  "title": "The Emperor's Courier",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000012.txt",
  "sheet": {
    "objectives": [
      {
        "id": "dispatcher",
        "text": "Ask for _dispatcher_ at _location_ in __location_, who can find the Emperor's messenger",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.03_"
        },
        "mark": "_location_"
      },
      {
        "id": "messenger",
        "text": "Show Mynisera's signet ring to _messenger_ at _palace_ in __palace_",
        "open": {
          "step": 1
        },
        "done": {
          "task": "_S.05_"
        },
        "fail": {
          "task": "_S.07_"
        },
        "mark": "_palace_"
      },
      {
        "id": "report",
        "text": "Bring _messenger_'s word, and the _jewelry_, back to Queen Mynisera",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_S.10_"
        }
      }
    ],
    "success": "told",
    "outcomes": [
      {
        "id": "told",
        "text": "Mynisera knows why the Emperor's letter went to Aubk-i: it was sent to the Queen of Daggerfall, and the crown had passed.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You turned down Queen Mynisera.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The Emperor's messenger came and went, and Mynisera learned nothing.",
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
    "_jewelry_": {
      "item": "trinket"
    },
    "_Mynisera_": {
      "person": "face 96 named Mynisera atHome"
    },
    "_messenger_": {
      "person": "face 1 faction The_Knights_of_the_Dragon remote"
    },
    "_dispatcher_": {
      "person": "faction The_Knights_of_the_Dragon remote"
    },
    "_aubki_": {
      "person": "named Queen_Aubk-i atHome"
    },
    "_location_": {
      "place": "remote random"
    },
    "_palace_": {
      "place": "remote palace"
    },
    "_2palace_": {
      "clock": "00:00 0 flag 1 range 0 2"
    },
    "_S.07_": {
      "clock": "2.00:00 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is Nightblade"
    }
  },
  "stages": [
    {
      "head": "Item signetRing ring anyInfo 1019",
      "do": []
    },
    {
      "head": "Item letter47 letter used 1017",
      "do": []
    },
    {
      "head": null,
      "do": [
        "dialog link for item signetRing ",
        "add _Mynisera_ as questor "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc _Mynisera_ ",
        "prompt QuestorOffer yes _yes_ no _no_ ",
        "add _aubki_ as questor "
      ]
    },
    {
      "head": "_yes_ task:",
      "do": [
        "add dialog for item signetRing ",
        "log 1010 step 0 ",
        "get item signetRing ",
        "say AcceptQuest ",
        "create npc at _location_ ",
        "place npc _dispatcher_ at _location_ "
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
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _dispatcher_ ",
        "start timer _2palace_ ",
        "log 1011 step 1 ",
        "say 1020 "
      ]
    },
    {
      "head": "_2palace_ task:",
      "do": [
        "start timer _S.07_ ",
        "place npc _messenger_ at _palace_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting signetRing and _messenger_ clicked ",
        "stop timer _S.07_ ",
        "get item _jewelry_ ",
        "get item signetRing ",
        "say 1021 "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "drop _aubki_ as questor ",
        "drop _Mynisera_ as questor ",
        "end quest ",
        "destroy _messenger_ "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "clicked npc _aubki_ "
      ]
    },
    {
      "head": "_preventspawn_ task:",
      "do": [
        "when _S.08_ and not _yes_",
        "clear _S.08_ _preventspawn_"
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "injured _F.00_ saying 1016 ",
        "give item letter47 to _F.00_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "toting _jewelry_ and _Mynisera_ clicked ",
        "give pc _jewelry_ ",
        "start quest 20 20 ",
        "take signetRing from pc ",
        "change repute with _aubki_ by -10 ",
        "change repute with _Mynisera_ by +20 ",
        "drop _Mynisera_ as questor ",
        "drop _aubki_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.11_ task:",
      "do": [
        "when _yes_ and _S.08_ ",
        "say 1015 ",
        "change repute with _aubki_ by -10 ",
        "send _F.00_ every 500 minutes 10 times with 50% success "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Hello %pcn. I have heard",
        "<ce>                much about you. Now you come to me with",
        "<ce>               a very interesting tale of deception. So",
        "<ce>               Cyndassa the maid says that Aubk-i opened",
        "<ce>              a letter from the emperor addressed to me.",
        "<ce>                  I can tell you %pcf, that she never",
        "<ce>                    delivered such a letter to me.",
        "<ce>                                    ",
        "<ce>                    I would like you to investigate",
        "<ce>                    this further, %pcn. It could be",
        "<ce>                   risky to poke into the affairs of",
        "<ce>                 Aubk-i without enraging King Gothryd,",
        "<ce>                     even though he is my own son.",
        "<ce>                           Are you willing?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               Aubk-i must have you tightly wound around",
        "<ce>                       her finger, %pcn. I hope",
        "<ce>              you survive to benefit from her patronage."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>               Good. I have long had my suspicions about",
        "<ce>               Aubk-i's loyalty to the emperor. She is a",
        "<ce>             daughter of the late King Camaron, who ruled",
        "<ce>               Hammerfell from his citadel in Sentinel.",
        "<ce>                                    ",
        "<ce>                My husband King Lysandus, %god rest his",
        "<ce>             soul, died at Cryngaine, as did King Camaron.",
        "<ce>              Lysandus' body was not recovered, so he has",
        "<ce>              a monument erected there rather than a true",
        "<ce>                      tomb. Ah... my mind wanders.",
        "<ce>                                    ",
        "<ce>                  The emperor uses _messenger_ as his",
        "<ce>             messenger in Daggerfall. %G could be anywhere",
        "<ce>              in the region delivering missives. However,",
        "<ce>                    _messenger_ is a member of the",
        "<ce>              Knights of the Dragon. Go to _location_ in",
        "<ce>                 __location_ and ask for _dispatcher_.",
        "<ce>                %G may know where to find _messenger_.",
        "<ce>               Try to find out why a letter addressed to",
        "<ce>                      me was delivered to Aubk-i."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>            Ah! Now it makes sense. Uriel Septim addressed",
        "<ce>            the message to the Queen of Daggerfall. When he",
        "<ce>             sent it, I was queen. By the time it arrived,",
        "<ce>            my dear Lysandus was dead and Aubk-i was queen.",
        "<ce>           We must find out what was in that letter. I have",
        "<ce>                         never trusted Aubk-i.",
        "<ce>                                    ",
        "<ce>              Yesterday I received a letter from Princess",
        "<ce>             Morgiah of Wayrest claiming to know something",
        "<ce>            of the emperor's letter. Now there is a family",
        "<ce>              that seethes under the rule of the Emperor.",
        "<ce>               Return to me if you find out who has the",
        "<ce>                           emperor's letter.",
        "<ce>                                    ",
        "<ce>                For now, you have proven yourself to me",
        "<ce>                  %pcn. Keep the _jewelry_ as a token",
        "<ce>               of my gratitude. I have no desire to own",
        "<ce>                     anything of Aubk-i's anymore."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Mynisera, Queen Mother to Gothryd, has asked",
        " me to investigate why a letter from the",
        " emperor addressed to her ended up in the hands",
        " of Queen Aubk-i. The emperor's messenger,",
        " _messenger_, can only be reached",
        " through _dispatcher_ of __location_.",
        " Both are members of the Knights of the Dragon.",
        " She has given me a signet ring to prove my",
        " trustworthiness to them."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " Mynisera's signet ring bought the trust of",
        " _dispatcher_. %G told me that _messenger_",
        " would be in __palace_ at",
        " _palace_ in =2palace_ days' time."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>              The letter from the Emperor? Actually, %pcf,",
        "<ce>              this is rather embarrassing. The letter was",
        "<ce>             stolen from me the same day I received it. I",
        "<ce>              never did read it. I have been hoping that",
        "<ce>             the letter would turn up, or the Emperor",
        "<ce>              would send another letter. If you find the",
        "<ce>             letter, I would be most grateful if you would",
        "<ce>               let me personally deliver it to Mynisera."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>              You should never have tried to investigate",
        "<ce>                    the Emperor's letter %pcn. Now",
        "<ce>              you will have to pay for it with your life."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "Kill the %ra. An ambush on the way",
        " to __location_ is your best",
        " chance. The fool intends to question",
        " _dispatcher_ there.",
        "<ce>                                    ",
        "<ce>                                --- A."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "A signet ring emblazoned with the Daggerfall crest and Lysandus' personal crest."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                          I am _dispatcher_.",
        "<ce>              I would not normally tell anyone who is not",
        "<ce>           a Knight of the Dragon where to find _messenger_.",
        "<ce>             However, I am loyal to Queen Mynisera. I also",
        "<ce>                   know that _messenger_ disemboweled",
        "<ce>               the last person that tried to ambush %g2.",
        "<ce>             In =2palace_ days %g is due to be at _palace_",
        "<ce>                     in __palace_. Try %g2 there."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>              Ho! You should be warned that I am a Knight",
        "<ce>              of the Dragon in the service of the Emperor",
        "<ce>              himself. If this is some ruse to ambush me,",
        "<ce>                you will surely not live to regret it.",
        "<ce>                                    ",
        "<ce>                  Hmmm. Yes, I am _messenger_. This",
        "<ce>             signet ring proves that you are indeed in the",
        "<ce>            service of Mynisera. Some time ago I delivered",
        "<ce>              a letter from the Emperor addressed to the",
        "<ce>              Queen of Daggerfall. If I am not mistaken,",
        "<ce>             Aubk-i is Queen of Daggerfall, not Mynisera.",
        "<ce>               Tell Mynisera that I take my duties quite",
        "<ce>             seriously. I would never knowingly deliver a",
        "<ce>             missive to the wrong party. Queen Aubk-i gave",
        "<ce>              me this _jewelry_ in gratitude. Show it to",
        "<ce>              Mynisera so that she may know I am a loyal",
        "<ce>                   servant and faithful to my Order."
      ]
    }
  ],
  "order": [
    "task:0",
    "task:1",
    "cast:_jewelry_",
    "cast:_Mynisera_",
    "cast:_messenger_",
    "cast:_dispatcher_",
    "cast:_aubki_",
    "cast:_location_",
    "cast:_palace_",
    "cast:_2palace_",
    "cast:_S.07_",
    "cast:_F.00_",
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
    "task:15"
  ]
};
