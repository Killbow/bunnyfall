// Translated from vendor/dfu-quests/Quests/S0000010.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000010",
  "title": "Stronghold of the Blades",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000010.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet the Underking's agent, _agentuk_, at _agentplace_ of __agentplace_ in Sentinel",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.05_"
        },
        "mark": "_agentplace_"
      },
      {
        "id": "fetch",
        "text": "Take back the Underking's _reward_ from Castle Llugwych in Ykalon",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.06_"
        },
        "fail": {
          "clockDone": "_itemindung_"
        },
        "mark": "_llugwych_"
      },
      {
        "id": "return",
        "text": "Bring the _reward_ to _agentuk_",
        "open": {
          "task": "_S.06_"
        },
        "done": {
          "task": "_pcgetsgold_"
        },
        "fail": {
          "clockDone": "_itemindung_"
        }
      }
    ],
    "success": "returned",
    "outcomes": [
      {
        "id": "returned",
        "text": "The Underking's agent lifted the curse on the _reward_, let you keep it, and revealed Lysandus's true tomb in Menevia.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "standard"
      },
      {
        "id": "refused",
        "text": "You turned the Underking's agent away.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The _reward_ stayed with the Blades.",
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
      "item": "magic_item"
    },
    "_agentuk_": {
      "person": "face 1 faction Agents_of_The_Underking remote"
    },
    "_necromancer_": {
      "person": "face 1 faction The_Necromancers remote"
    },
    "_llugwych_": {
      "place": "permanent LlugwychCastle"
    },
    "_agentplace_": {
      "place": "remote house2"
    },
    "_lysandustomb_": {
      "place": "permanent LysandusTomb2"
    },
    "_S.04_": {
      "clock": "6.23:20 0 flag 1 range 0 1"
    },
    "_itemindung_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_F.00_": {
      "foe": "is Wraith"
    }
  },
  "stages": [
    {
      "head": "Item letter14 letter used 1021",
      "do": []
    },
    {
      "head": null,
      "do": [
        "repute with _agentuk_ exceeds 0 do _S.07_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "toting _reward_ and _agentuk_ clicked ",
        "give pc _reward_ ",
        "reveal _lysandustomb_ in province 33 at 210794 ",
        "change repute with _necromancer_ by -20 ",
        "change repute with _agentuk_ by +15 ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "injured _F.00_ saying 1010 "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "place item _reward_ at _llugwych_ marker 0",
        "start timer _itemindung_ ",
        "log 1008 step 0 ",
        "reveal _llugwych_ in province 40 at 26340 ",
        "say AcceptQuest ",
        "have _reward_ set _S.06_ "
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
      "head": "_S.04_ task:",
      "do": [
        "add dialog for location _agentplace_ person _agentuk_ ",
        "give pc letter14 notify 1022 ",
        "create npc at _agentplace_ ",
        "place npc _agentuk_ at _agentplace_ "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _agentuk_ ",
        "prompt QuestorOffer yes yes no _no_ "
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "send _F.00_ every 50 minutes 10 times with 5% success "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "level 8 completed "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "when _S.07_ and _S.08_ ",
        "start timer _S.04_ "
      ]
    },
    {
      "head": "_itemindung_ task:",
      "do": [
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                      Good day, %pcf. My name is",
        "<ce>                     _agentuk_. I must admit that",
        "<ce>              I am surprised to see you. Are you perhaps",
        "<ce>               able to help the Underking in an endeavor",
        "<ce>               against the Necromancers? We will reward",
        "<ce>              you liberally for this service, and provide",
        "<ce>               information you will probably not be able",
        "<ce>                          to find elsewhere."
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                         No. I see. Very well."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>              You will. Hmm. Remarkable. The Necromancers",
        "<ce>                have taken an item of ours, a _reward_",
        "<ce>               of some value. The value is of secondary",
        "<ce>             concern. The true problem is that they cursed",
        "<ce>              this item and gave it to the Blades. If you",
        "<ce>              are unaware, the Blades were once the honor",
        "<ce>             guard for Tiber Septim. Today they are loyal",
        "<ce>                to the empire and Tiber's code, but not",
        "<ce>             always to the current emperor. The Underking",
        "<ce>             has reason to not wish harm upon the Blades.",
        "<ce>               We want you to infiltrate Castle Llugwych",
        "<ce>                  in Ykalon and remove the _reward_.",
        "<ce>             Please have this done in =itemindung_ days if",
        "<ce>                 you want your information and reward."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                       No _reward_, as they say,",
        "<ce>                         no information, %pcf."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     Well done, %pcf. Let me cast",
        "<ce>                     this spell upon the _reward_",
        "<ce>                    ... there. The _reward_ is now",
        "<ce>                        safe and yours to keep.",
        "<ce>                                    ",
        "<ce>               Not even death can hide a true descendant",
        "<ce>               of Tiber Septim from the Underking. King",
        "<ce>                 Lysandus did not die in the battle of",
        "<ce>              Cryngaine. He was slain by treachery before",
        "<ce>              it. The monument to him in High Rock is an",
        "<ce>                 empty tomb. His remains were secretly",
        "<ce>              taken to an ancient tomb in Menevia, which",
        "<ce>                I will now reveal to you. I do not know",
        "<ce>               who betrayed Lysandus, nor why his spirit",
        "<ce>               haunts the city of Daggerfall and not the",
        "<ce>               battlefield of Cryngaine. I have kept my",
        "<ce>               part of the bargain, and you have earned",
        "<ce>                    the gratitude of the Underking."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The King of Worms and the Underking are supposed to be one and the same.",
        "<--->",
        "The Underking is supposedly dead, but his agents still carry out his goals."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Stealing from the Underking is a lunatic's profession. Ask that %ra mercenary.",
        "<--->",
        "Did you hear about the %ra who tried to steal from the Underking? Poor idiot."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Strange portents were in the stars last night. Angry passions of a demi-god.",
        "<--->",
        "Necromancers are supposedly scouring the countryside looking for a _reward_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "%qdt:",
        " An agent of the Underking has sent me to",
        " Castle Llugwych in Ykalon to find a certain",
        " _reward_ the Necromancers stole from",
        " the Underking. I have =itemindung_ days to find",
        " and return the _reward_."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>               You interfere with the plans of The King",
        "<ce>                 of Worms. Fear for your mortal life!",
        "                                     <--->",
        "<ce>                The King of Worms demands vengeance. You",
        "<ce>                stole what was rightfully his. Now you",
        "<ce>                  must join the kingdom of the dead.",
        "                                     <--->",
        "<ce>                 Foolish flesh and blood. Do not defy",
        "<ce>                the Lord of the Dead. The King of Worms",
        "<ce>                        will have his vengeance.",
        "                                     <--->",
        "<ce>                  You should never have touched that",
        "<ce>                     _reward_. It is a gateway to",
        "<ce>                the land of the dead. Now you must join",
        "<ce>                       us there. Prepare to die!"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Dear %pcn,",
        " ",
        "    Queen Akorithi of Sentinel spoke highly of you as a",
        " brave, able, and unprejudiced %ra. Her actual",
        " words were 'a hero.' For some time, we have been",
        " looking for someone like that.",
        "    I will not lie to you about our loyalties. We",
        " serve the Underking. If you are a believer in fairy",
        " tales and consider the Underking the ultimate force of",
        " evil, we apologize for misjudging you. Otherwise, we",
        " need your help. You can find me at _agentplace_",
        " of __agentplace_ in Sentinel. I will wait one month.",
        " ",
        " ",
        "<ce>                             -- _agentuk_"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>                   A young courier drily hands you a",
        "<ce>                  letter and then stalks off without",
        "<ce>                            saying a word."
      ]
    }
  ],
  "order": [
    "cast:_reward_",
    "task:0",
    "cast:_agentuk_",
    "cast:_necromancer_",
    "cast:_llugwych_",
    "cast:_agentplace_",
    "cast:_lysandustomb_",
    "cast:_S.04_",
    "cast:_itemindung_",
    "cast:_F.00_",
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
    "task:12"
  ]
};
