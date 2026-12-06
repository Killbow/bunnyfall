// Translated from vendor/dfu-quests/Quests/T0C00Y00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "T0C00Y00",
  "title": "Lady Azura's Quest",
  "switch": "quests.daedra",
  "from": "vendor/dfu-quests/Quests/T0C00Y00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "slay",
        "text": "Silence the priest =monster_, who preaches against vanity in the deserted temple ___mondung_",
        "done": {
          "task": "_mondead_"
        },
        "mark": "_mondung_"
      },
      {
        "id": "claim",
        "text": "Scurry to Azura's darling _qgfriend_ at __qgfriend_ in ___qgfriend_ for her Star",
        "open": {
          "task": "_mondead_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The priest who mocked Azura is dead, and her _artifact_ is yours, though _qgfriend_ was hers first.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The days ran out, and Lady Azura no longer remembers your name.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Daedra"
  },
  "cast": {
    "_artifact_": {
      "item": "artifact Azuras_Star anyInfo 1014"
    },
    "_questgiver_": {
      "person": "face 112 named Azura anyInfo 1013"
    },
    "_qgfriend_": {
      "person": "group Librarian anyInfo 1011 rumors 1012"
    },
    "_mondung_": {
      "place": "remote dungeon4"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 1 range 2 5"
    },
    "_monster_": {
      "foe": "is Healer"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _1stparton_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "place foe _monster_ at _mondung_ "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "variable _2ndparton_",
      "do": []
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _npcclicked_ and _mondead_ ",
        "give pc _artifact_ ",
        "end quest "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 1 _monster_ ",
        "say 1030 "
      ]
    },
    {
      "head": "_npcclicked_ task:",
      "do": [
        "clicked npc _qgfriend_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _npcclicked_ and not _mondead_ ",
        "say 1003",
        "clear _npcclicked_ _clearclick_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              You dare summon forth Azura of the Crimson",
        "<ce>               Gate, pleading for power? I don't know if",
        "<ce>                you are worthy of such favor. In fact, I",
        "<ce>                doubt it very much. I suppose that if I",
        "<ce>               demanded that you murder a priest who has",
        "<ce>                been saying very, very rude things about",
        "<ce>                 me, you would refuse even that small,",
        "<ce>               simple request. Would you do that for me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                No! You're supposed to say yes! You're",
        "<ce>                 supposed to say: Yes, beautiful Azura,",
        "<ce>                  I would gladly murder at the snap of",
        "<ce>                          your ivory fingers.",
        "<ce>                                 Boor!",
        "<ce>                                 Bigot!",
        "<ce>                               Barbarian!",
        "<ce>                        Now, I must go before I",
        "<ce>                    forget that I am a lady and say",
        "<ce>                     something that I'll regret ..."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                 You would! Oh jolly good. Well, this",
        "<ce>                perfectly awful priest is also a Healer,",
        "<ce>                if that means anything. Isn't that just",
        "<ce>              typical?  As usual with these self-righteous",
        "<ce>                      types, =monster_ is secluded",
        "<ce>                       in ___mondung_, cleansing",
        "<ce>                or some such ridiculous thing.  Anyway,",
        "<ce>               why don't you hop on over there and stick",
        "<ce>                 a sword in %g2 or something. And then",
        "<ce>                      scurry over to ___qgfriend_",
        "<ce>                   and see my dear darling _qgfriend_",
        "<ce>                who will give you my Star. That's enough",
        "<ce>               power for anyone. I think =1stparton_ days",
        "<ce>                is time enough for this, don't you? Oh,",
        "<ce>                   good. Hurry along then, %pcf. And",
        "<ce>                     don't be a stranger. Say hi to",
        "<ce>                     _qgfriend_ for me. Okay, 'bye."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                              Hmm? What?",
        "<ce>                             Do I know you?"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                          Oh. Oh, %pcn! Have",
        "<ce>                  you been here long? I'm sorry, I was",
        "<ce>                  just day-dreaming about my mistress,",
        "<ce>                  the Lady Azura. That candle reminded",
        "<ce>                  me of the scintillation of her eyes,",
        "<ce>                 you see. How silly of me. Well, here's",
        "<ce>                  _artifact_. She doesn't give this to",
        "<ce>                  just anyone, but don't let it go to",
        "<ce>                     your bean. She was mine first."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Did you hear =monster_'s speech about the sin of vanity when %g came to town?",
        "<--->",
        "If you talk to =monster_, you'll recognize how egotism is the worst of sins."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "=monster_ has moved on, but %g3 message about the virtues of humility remain.",
        "<--->",
        "=monster_ has left %reg, still spreading %g3 messages about vanity, I hear."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It's not a real tragedy about =monster_ -- I mean, %g was a real goody-goody.",
        "<--->",
        "<ce>I'm not glad =monster_'s dead, but %g3 message was ... well, rather extreme,",
        " don't you think?"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_qgfriend_ is that =qgfriend_ I saw daydreaming at __qgfriend_ to the %di.",
        "<--->",
        "_qgfriend_ is that sleepy-eyed =qgfriend_ in __qgfriend_, %di of here."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_qgfriend_ is one of the Lady Azura's lovers and an agent of hers in %reg.",
        "<--->",
        "_qgfriend_ is a =qgfriend_ who Lady Azura has bewitched into a virtual slave."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "Azura is one of the Daedric Regents of Oblivion. Her sphere is vanity.",
        "<--->",
        "Lady Azura is the Daedra Prince of Vanity and Egotism."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_artifact_ can transform living creatures into statues forever."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have an arrangement with one of the",
        " Daedra Princes, Azura. If I will slay a",
        " monk who lives in a deserted temple,",
        " ___mondung_, and meet her contact,",
        " _qgfriend_ of ___qgfriend_",
        " within =1stparton_ days, I will be given",
        " _artifact_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                     You have killed the _monster_",
        "<ce>                   =monster_, as you promised Azura."
      ]
    }
  ]
};
