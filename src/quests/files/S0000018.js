// Translated from vendor/dfu-quests/Quests/S0000018.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000018",
  "title": "Dust of Restful Death",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000018.txt",
  "sheet": {
    "objectives": [
      {
        "id": "gortwog",
        "text": "Ask Gortwog in Orsinium where the Dust of Restful Death can be found",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.02_"
        },
        "mark": "_orsinium_"
      },
      {
        "id": "dust",
        "text": "Take the Dust of Restful Death from ___crypt_ on the Isle of Balfiera",
        "open": {
          "task": "_S.02_"
        },
        "done": {
          "any": [
            {
              "item": "_spider_"
            },
            {
              "task": "_S.03_"
            }
          ]
        },
        "mark": "_crypt_"
      },
      {
        "id": "medora",
        "text": "Bring the Dust to Medora in Direnni Tower",
        "open": {
          "item": "_spider_"
        },
        "done": {
          "task": "_S.03_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "soothed",
        "text": "Medora has the Dust of Restful Death. Gortwog's torn letter showed his orcs died trying to save Lysandus.",
        "on": {
          "task": "_S.03_"
        },
        "pay": "none"
      },
      {
        "id": "failed",
        "text": "The Dust of Restful Death never reached Medora.",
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
    "_spider_": {
      "item": "lich_dust used 1016"
    },
    "_letter_": {
      "item": "letter used 1020"
    },
    "_medora_": {
      "person": "named Medora atHome"
    },
    "_gortwog_": {
      "person": "named Gortwog atHome"
    },
    "_orsinium_": {
      "place": "permanent OrsiniumCastle2"
    },
    "_crypt_": {
      "place": "remote dungeon0"
    },
    "_delay_": {
      "clock": "00:02 0 flag 1 range 0 1"
    },
    "_S.01_": {
      "clock": "00:02 0 flag 1 range 0 1"
    },
    "_S.06_": {
      "clock": "30.00:00 0 flag 1 range 0 1"
    },
    "_mummy_": {
      "foe": "is Mummy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for item _spider_ ",
        "dialog link for item _letter_ ",
        "start timer _S.06_ ",
        "reveal _crypt_ "
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "start timer _S.01_ ",
        "log 1010 step 0 ",
        "reveal _orsinium_ in province 26 at 146892 ",
        "say 1015 "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "drop _medora_ face "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "clicked npc _gortwog_ ",
        "log 1011 step 1 ",
        "give item _letter_ to _mummy_ ",
        "give item _spider_ to _mummy_ ",
        "say QuestorOffer ",
        "place foe _mummy_ at _crypt_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "toting _spider_ and _medora_ clicked ",
        "start quest 22 22 ",
        "say 1030 ",
        "change repute with _gortwog_ by +10 ",
        "change repute with _medora_ by +15 ",
        "end quest "
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "repute with _medora_ exceeds 0 do _S.04_ ",
        "level 10 completed "
      ]
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "when _S.06_ and _S.04_ and _S.05_ ",
        "start timer _delay_ ",
        "add _medora_ face "
      ]
    },
    {
      "head": "until _S.07_ performed:",
      "do": [
        "mute npc _medora_ ",
        "mute npc _gortwog_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>              So Medora wants the Dust of Restful Death.",
        "<ce>               Only because I respect the memory of King",
        "<ce>                Lysandus will I do this. The Dust can be",
        "<ce>                       found in ___crypt_ on her",
        "<ce>               own island. Tell Medora that the price is",
        "<ce>               her support of my claim to Tiber's heart.",
        "<ce>                       She'll know what it means."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Medora came to me in a vision and told me",
        " that Lysandus' ghost could be soothed if I",
        " can convince Gortwog, Warlord of the Orcs",
        " in Orsinium, to tell me where it is."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " I have spoken with Gortwog. He claims that",
        " the Dust of Restful Death can be found in",
        " ___crypt_ on the Isle of",
        " Balfiera. He also instructed me to tell",
        " Medora that she must support his claim to",
        " the heart of Tiber Septim, whatever that is."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                 Your vision hazes and the world grows",
        "<ce>                  dim. Out of the gray, a woman's face",
        "<ce>                            appears. Medora!",
        "<ce>                                    ",
        " \"%pcf. Your efforts to free me",
        " have not been in vain. I have discovered",
        " a powder that will soothe the ghost of",
        " my beloved Lysandus. However, it is in the",
        " hands of Gortwog, Warlord of the Orcs, in",
        " his steel citadel of Orsinium. Go to him",
        " in Orsinium and see if there is anything",
        " that can be done to persuade him to give",
        " it to you. Bring the powder to me in",
        " Direnni Tower once you have it.\"",
        "<ce>                                    ",
        "<ce>                 The vision clears. Sometimes you wish",
        "<ce>                sorceresses would just send letters like",
        "<ce>                            other folks do."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "A packet of midnight-black powder."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>               This parchment was used as a wrap for the",
        "<ce>                packet of powder. Some of its message is",
        "<ce>                             now illegible.",
        "<ce>                                    ",
        " Lady Med...",
        " ",
        " ...favor. They intend to slay him. I am",
        " sending ........ers to stop them. You must",
        " support me. If the empire finds I have",
        " attacked royal advisors of Wayr......ven",
        " if they are assassins, my people will never",
        " win the same status and respect as the",
        " Khaji................ians. However, with",
        " your support I c............. a hero of the",
        " empire, and win respect for my people.",
        " ",
        "<ce>                                Gortwog",
        "<ce>                                Warl..."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "This is indeed the Dust of Restful Death.",
        " As for that letter, it was from Gortwog",
        " to me, though I never got it. I heard from",
        " him later that his orc warriors were slain",
        " attempting to ambush the assassins. Gortwog",
        " and his orcs are not the villains most",
        " people see them as.",
        " ",
        " Eadwyre and the court of Wayrest have never",
        " been particularly loyal to the empire. To",
        " assassinate a king is treason. I will have",
        " my revenge, but first I must find out why",
        " Eadwyre would risk this.",
        " ",
        " I will need a month to prepare the Dust.",
        " Come back to me at that time and I will",
        " give it to you, along with instructions",
        " for its use."
      ]
    }
  ]
};
