// Translated from vendor/dfu-quests/Quests/S0000005.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000005",
  "title": "Concern for Nulfaga",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000005.txt",
  "sheet": {
    "objectives": [
      {
        "id": "visit",
        "text": "Find Nulfaga in her castle, Shedungent of Wrothgaria, and speak with her",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.01_"
        },
        "fail": {
          "clockDone": "_2shedungent_"
        },
        "mark": "_huntstart_"
      },
      {
        "id": "report",
        "text": "Report Nulfaga's condition to Queen Aubk-i",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "fail": {
          "clockDone": "_2shedungent_"
        }
      }
    ],
    "success": "alive",
    "outcomes": [
      {
        "id": "alive",
        "text": "Queen Aubk-i knows Nulfaga still lives, mad as she is, and rewarded you for the news.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You declined to look in on Nulfaga.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "Queen Aubk-i never learned how Nulfaga fares.",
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
    "_magicitem_": {
      "item": "magic_item"
    },
    "_nulfaga_": {
      "person": "named Nulfaga atHome"
    },
    "_aubki_": {
      "person": "named Queen_Aubk-i atHome"
    },
    "_huntstart_": {
      "place": "permanent Shedungent2"
    },
    "_2shedungent_": {
      "clock": "150.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2shedungent_ ",
        "log 1010 step 0 ",
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "_2shedungent_ task:",
      "do": [
        "drop _aubki_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _nulfaga_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _S.03_ and _S.01_ ",
        "give pc _magicitem_ ",
        "start quest 107 107 ",
        "stop timer _2shedungent_ ",
        "repute with _aubki_ exceeds 15 do _S.11_ ",
        "change repute with _aubki_ by +10 ",
        "mute npc _aubki_ ",
        "drop _aubki_ as questor "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked npc _aubki_ "
      ]
    },
    {
      "head": "variable _2letter_",
      "do": []
    },
    {
      "head": "variable _S.05_",
      "do": []
    },
    {
      "head": "variable _S.06_",
      "do": []
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "yes task:",
      "do": [
        "reveal _huntstart_ in province 16 at 50966 ",
        "say AcceptQuest ",
        "add _aubki_ as questor "
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say RefuseQuest ",
        "drop _aubki_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when _S.03_ and not _S.01_ ",
        "clear _S.03_ _clearclick_ "
      ]
    },
    {
      "head": "variable _S.11_",
      "do": []
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "when _S.11_ and _pcgetsgold_ ",
        "start quest 13 13 ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                My husband's poor grandmother, Nulfaga,",
        "<ce>                is rumored to be in very frail health,",
        "<ce>                her once-brilliant mind almost utterly",
        "<ce>                 destroyed. She has locked herself in",
        "<ce>                her castle in the Wrothgarian Mountains",
        "<ce>                and experiments in magical studies with",
        "<ce>                 no regard for her own safety. I would",
        "<ce>              know of her condition, but few possess the",
        "<ce>               bravery to face the horrors of her castle",
        "<ce>              and speak with her. My reward for a report",
        "<ce>                    on her health is a magical _magicitem_.",
        "<ce>                   Will you be my champion in this?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  A common enough response. But very",
        "<ce>                      disappointing nevertheless."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                    %oth, I am glad to have found a",
        "<ce>                  champion. The name of her castle is",
        "<ce>                Shedungent, and it should not take you",
        "<ce>              longer than =2shedungent_ days to go there",
        "<ce>              and return. If she is insane, Shedungent",
        "<ce>               may be a very dangerous place indeed.",
        "<ce>           Be very careful. May Kynareth and Mara protect you."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  Until you have spoken with Nulfaga,",
        "<ce>                 I am not interested in conversation."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>               I confess I doubted I would ever see you",
        "<ce>                again. Your news that Nulfaga is still",
        "<ce>               among the living does my heart much good.",
        "<ce>                       Here is your _magicitem_."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Why has the Queen developed this sudden affection for crazy old Nulfaga?",
        "<--->",
        "Nulfaga is nothing but an insane witch. Why does Queen Aubk-i care if she dies?"
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Queen has sent yet another mercenary after that %ra failed to find Nulfaga.",
        "<--->",
        "Queen Aubk-i couldn't wait for that %ra any longer. She sent another mercenary."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It is nice to see Queen Aubk-i happy at last. She has a very pretty smile.",
        "<--->",
        "Queen Aubk-i seems more than happy lately. She seems almost ... relieved."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Thank you once again for taking that dangerous trip to Shedungent to look in on Nulfaga for me."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Ah, %pcn. The %ra that refused to visit my husband's grandmother."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Aubk-i, the Queen of Daggerfall has asked",
        " me to check on the condition of her",
        " grandmother-in-law, Nulfaga. I am to go",
        " to Nulfaga's castle, Shedungent of Wrothgaria,",
        " and talk to her to see if she is well.",
        " I have =2shedungent_ days to report her condition",
        " to Aubk-i and get my reward."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>               United thoughts and counsels, equal hope",
        "<ce>              and hazard in the once glorious enterprise",
        "<ce>              joined with me once, now misery hath joined",
        "<ce>               in equal ruin! Eternal, eternal, eternal",
        "<ce>               ruin. I tell the door to my soul to shut",
        "<ce>                up. Oh, my child, why wouldst thou not",
        "<ce>              listen, thy ear, thy glorious mortal face,",
        "<ce>                 thy throat, and the arrow. Oh misery.",
        "                                     <--->",
        "<ce>                 Choosing out few words most horrible,",
        "<ce>               let none them read! Verses, verses frame",
        "<ce>               which with and other spells like terrible",
        "<ce>                curses Heaven! Curse Oblivion! My boy!",
        "<ce>                My boy is dead and let Tamriel tremble",
        "<ce>                 until he and I findeth peace denied.",
        "<ce>               Shut up the door to his tomb and my home.",
        "                                     <--->",
        "<ce>            Say, what strange motive, Goddess! could compel",
        "<ce>             an arrow to my beloved Lysandus' bare throat?",
        "<ce>              Did he die there mourned and blessed or are",
        "<ce>              my pretty birdies all turned to graywings?",
        "<ce>             Oh doorway to my heart, shut up lest I sunder",
        "<ce>            thee. I search the afterworld, the underworld,",
        "<ce>             and the world-between and no where do I find",
        "<ce>              the lightness of my son. Oh, madness to thy",
        "<ce>                       breast I cling suckling!",
        "                                     <--->",
        "<ce>                We are only like dead walls or vaulted",
        "<ce>               graves, that, ruined, yield no echo. Oh,",
        "<ce>                this gloomy world, in what a shadow or",
        "<ce>                deep pit of darkness doth, womanish and",
        "<ce>               fearful, mankind live. How came Lysandus",
        "<ce>               by his death? In a mist, I know not how.",
        "<ce>             Oblivion not come yet? Shut up mine door and",
        "<ce>             keep out its gray skies. I'll move it nearer",
        "<ce>             by a perspective, or make a glass that shall",
        "<ce>              set all the world on fire upon an instant.",
        "<ce>               I cannot sleep; my pillow is stuffed with",
        "<ce>                        a litter of porcupines."
      ]
    }
  ]
};
