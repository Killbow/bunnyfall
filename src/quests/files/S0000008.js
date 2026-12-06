// Translated from vendor/dfu-quests/Quests/S0000008.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000008",
  "title": "Who Gets the Totem",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000008.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet Lady Brisienna at _tavern_ in __tavern_",
        "open": {
          "task": "_brisiennafirstletter_"
        },
        "done": {
          "task": "_meetladyb_"
        },
        "mark": "_tavern_"
      },
      {
        "id": "totem",
        "text": "Find the Totem of Tiber Septim in the treasury of Castle Daggerfall",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_clicktotem_"
        },
        "mark": "_daggerfall_"
      },
      {
        "id": "escape",
        "text": "Escape Castle Daggerfall with the Totem",
        "open": {
          "task": "_clicktotem_"
        },
        "done": {
          "task": "_activatechoice_"
        }
      },
      {
        "id": "wielder",
        "text": "Choose who shall hold the Totem, and put it in their hands",
        "open": {
          "task": "_delay_"
        },
        "done": {
          "task": "_deliveredtotem_"
        },
        "fail": {
          "task": "_oneyear_"
        }
      },
      {
        "id": "nulfaga",
        "text": "Answer Nulfaga's summons at ___shedungent_",
        "open": {
          "task": "_totemspeaks_"
        },
        "done": {
          "task": "_advancequest_"
        },
        "mark": "_shedungent_"
      }
    ],
    "outcomes": [
      {
        "id": "emperor",
        "text": "Lady Brisienna holds the Totem for the Emperor, and gave you the Warlock's Ring.",
        "on": {
          "task": "_S.32_"
        },
        "pay": "own"
      },
      {
        "id": "sentinel",
        "text": "Queen Akorithi holds the Totem for Sentinel, and paid you 100,000 gold for it.",
        "on": {
          "task": "_S.30_"
        },
        "pay": "own"
      },
      {
        "id": "orsinium",
        "text": "Gortwog holds the Totem for the Orcs of Orsinium, and gave you Chrysamere.",
        "on": {
          "task": "_S.34_"
        },
        "pay": "own"
      },
      {
        "id": "underking",
        "text": "The Underking's agent took the Totem for his master, and gave you the Necromancer's Amulet.",
        "on": {
          "task": "_S.35_"
        },
        "pay": "own"
      },
      {
        "id": "daggerfall",
        "text": "King Gothryd holds the Totem for Daggerfall, and paid you 10,000 gold for your change of heart.",
        "on": {
          "task": "_givetogothryd_"
        },
        "pay": "own"
      },
      {
        "id": "worms",
        "text": "The King of Worms holds the Totem, and promised you the adoration of the world.",
        "on": {
          "task": "_S.33_"
        },
        "pay": "own"
      },
      {
        "id": "seized",
        "text": "You yielded the Totem to Daggerfall's knights, and King Gothryd holds it now.",
        "on": {
          "task": "_giventodaggerfall_"
        },
        "pay": "none"
      },
      {
        "id": "wayrest",
        "text": "King Eadwyre took the Totem for Wayrest, and set his battlemages on you rather than pay.",
        "on": {
          "task": "_S.36_"
        },
        "pay": "none"
      },
      {
        "id": "lost",
        "text": "A year and a day passed, and the Totem left you for a worthier hand.",
        "on": {
          "task": "_oneyear_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "refused",
        "text": "You refused Lady Brisienna, and the Totem was left to others.",
        "on": {
          "task": "_brisno_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The Totem never found its holder through you.",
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
    "_letter_": {
      "item": "letter used 1011"
    },
    "_totem_": {
      "item": "totem"
    },
    "_letter4_": {
      "item": "letter used 1022"
    },
    "_goldgoth_": {
      "item": "gold range 10000 to 10000"
    },
    "_artifact2_": {
      "item": "artifact Necromancers_Amulet"
    },
    "_artifact4_": {
      "item": "artifact Warlocks_Ring"
    },
    "_I.12_": {
      "item": "artifact Chrysamere"
    },
    "_Gothryd_": {
      "person": "named King_Gothryd atHome"
    },
    "_Akorithi_": {
      "person": "named Queen_Akorithi atHome"
    },
    "_Underking_": {
      "person": "face 1 faction Agents_of_The_Underking remote"
    },
    "_Kingoworms_": {
      "person": "named King_of_Worms atHome"
    },
    "_nulfaga_": {
      "person": "named Nulfaga atHome"
    },
    "_daggerfall_": {
      "place": "permanent DaggerfallCastle2"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_temple_": {
      "place": "remote temple"
    },
    "_newplace_": {
      "place": "remote house2"
    },
    "_shedungent_": {
      "place": "permanent Shedungent2"
    },
    "_brisiennafirstletter_": {
      "clock": "7.00:00 14.00:00"
    },
    "_delay_": {
      "clock": "00:02 0 flag 1 range 0 1"
    },
    "_oneyear_": {
      "clock": "366.00:00"
    },
    "_akorithiletter_": {
      "clock": "7.00:00 14.00:00"
    },
    "_eadwyreletter_": {
      "clock": "7.00:00 14.00:00"
    },
    "_orcletter_": {
      "clock": "3.00:00 9.00:00"
    },
    "_kowletter_": {
      "clock": "7.00:00 14.00:00"
    },
    "_underkingletter_": {
      "clock": "3.00:00 7.00:00"
    },
    "_brisiennasecondletter_": {
      "clock": "7.00:00 14.00:00"
    },
    "_knights_": {
      "foe": "is 3 Knight"
    },
    "_mage_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": "Item totemLetter1 letter used 1020",
      "do": []
    },
    {
      "head": "Item totemLetter3 letter used 1024",
      "do": []
    },
    {
      "head": "Item totemLetter4 letter used 1023",
      "do": []
    },
    {
      "head": "Item totemLetter5 letter used 1021",
      "do": []
    },
    {
      "head": "Item totemReward1 gold range 25000 to 25000",
      "do": []
    },
    {
      "head": "Item totemLetter6 letter used 1025",
      "do": []
    },
    {
      "head": "Item totemReward2 gold range 25000 to 25000",
      "do": []
    },
    {
      "head": "Item totemReward3 gold range 25000 to 25000",
      "do": []
    },
    {
      "head": "Item totemReward4 gold range 25000 to 25000",
      "do": []
    },
    {
      "head": "Person Brisienna face 1 named Lady_Brisienna",
      "do": []
    },
    {
      "head": "Person Eadwyre named King_Eadwyre atHome",
      "do": []
    },
    {
      "head": "Person Gortwog named Gortwog atHome",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _brisiennafirstletter_ ",
        "have _totem_ set _holdtotem_ ",
        "pc at _daggerfall_ set _indaggerfall_ "
      ]
    },
    {
      "head": "_brisiennafirstletter_ task:",
      "do": [
        "give pc _letter_ notify 1070 ",
        "place npc Brisienna at _tavern_ "
      ]
    },
    {
      "head": "_meetladyb_ task:",
      "do": [
        "clicked npc Brisienna ",
        "prompt QuestorOffer yes _brisyes_ no _brisno_ "
      ]
    },
    {
      "head": "_brisyes_ task:",
      "do": [
        "place item _totem_ at _daggerfall_ marker 5",
        "log 1010 step 0 ",
        "say AcceptQuest ",
        "add Brisienna as questor "
      ]
    },
    {
      "head": "_brisno_ task:",
      "do": [
        "say RefuseQuest ",
        "end quest "
      ]
    },
    {
      "head": "_clicktotem_ task:",
      "do": [
        "clicked item _totem_ ",
        "start timer _delay_ "
      ]
    },
    {
      "head": "_delay_ task:",
      "do": [
        "start timer _oneyear_ ",
        "log 1017 step 1 ",
        "say 1015 "
      ]
    },
    {
      "head": "variable _indaggerfall_",
      "do": []
    },
    {
      "head": "_activatechoice_ task:",
      "do": [
        "when not _indaggerfall_ and _clicktotem_ ",
        "create foe _knights_ every 1300 minutes 100 times with 100% success ",
        "start timer _brisiennasecondletter_ ",
        "repute with _Akorithi_ exceeds 5 do _happyakor_ ",
        "repute with Eadwyre exceeds 15 do _happyead_ ",
        "repute with Gortwog exceeds 10 do _happywog_ ",
        "repute with _Underking_ exceeds 0 do _happyunk_ ",
        "repute with _Kingoworms_ exceeds 0 do _happykow_ ",
        "add Gortwog as questor ",
        "add _Akorithi_ as questor ",
        "add _Gothryd_ as questor ",
        "add Eadwyre as questor ",
        "place npc Brisienna at _newplace_ "
      ]
    },
    {
      "head": "_oneyear_ task:",
      "do": [
        "take _totem_ from pc ",
        "say 1057"
      ]
    },
    {
      "head": "_happyakor_ task:",
      "do": [
        "start timer _akorithiletter_ "
      ]
    },
    {
      "head": "_akorithiletter_ task:",
      "do": [
        "give pc totemLetter1 notify 1030 "
      ]
    },
    {
      "head": "_akorithirevenge_ task:",
      "do": [
        "when not _happyakor_ and _activatechoice_ ",
        "start quest 100 100 "
      ]
    },
    {
      "head": "_happyead_ task:",
      "do": [
        "start timer _eadwyreletter_ "
      ]
    },
    {
      "head": "_eadwyreletter_ task:",
      "do": [
        "give pc totemLetter5 notify 1031 "
      ]
    },
    {
      "head": "_eadwyrerevenge_ task:",
      "do": [
        "when not _happyead_ and _activatechoice_ ",
        "start quest 101 101 "
      ]
    },
    {
      "head": "_happywog_ task:",
      "do": [
        "start timer _orcletter_ "
      ]
    },
    {
      "head": "_happyunk_ task:",
      "do": [
        "start timer _underkingletter_ "
      ]
    },
    {
      "head": "_happykow_ task:",
      "do": [
        "start timer _kowletter_ "
      ]
    },
    {
      "head": "_orcletter_ task:",
      "do": [
        "give pc _letter4_ notify 1032 "
      ]
    },
    {
      "head": "_kowletter_ task:",
      "do": [
        "give pc totemLetter4 notify 1033 "
      ]
    },
    {
      "head": "_underkingletter_ task:",
      "do": [
        "give pc totemLetter3 notify 1034 ",
        "place npc _Underking_ at _temple_ "
      ]
    },
    {
      "head": "_gortwogrevenge_ task:",
      "do": [
        "when not _happywog_ and _activatechoice_ ",
        "start quest 102 102 "
      ]
    },
    {
      "head": "_injknight_ task:",
      "do": [
        "injured _knights_ ",
        "prompt 1040 yes _surrenderchoice_ no _resistsurrender_  "
      ]
    },
    {
      "head": "_kowrevenge_ task:",
      "do": [
        "when not _happykow_ and _activatechoice_ ",
        "start quest 103 103 "
      ]
    },
    {
      "head": "_underkingrevenge_ task:",
      "do": [
        "when not _happyunk_ and _activatechoice_ ",
        "start quest 104 104 "
      ]
    },
    {
      "head": "variable _surrenderchoice_",
      "do": []
    },
    {
      "head": "_resistsurrender_ task:",
      "do": [
        "say 1041 "
      ]
    },
    {
      "head": "variable _holdtotem_",
      "do": []
    },
    {
      "head": "_completesurrender_ task:",
      "do": [
        "when _holdtotem_ and _surrenderchoice_ ",
        "start task _giventodaggerfall_",
        "start task _S.31_ ",
        "take _totem_ from pc",
        "say 1042"
      ]
    },
    {
      "head": "variable _giventodaggerfall_",
      "do": []
    },
    {
      "head": "_invalidsurrender_ task:",
      "do": [
        "when _surrenderchoice_ and not _holdtotem_ and not _giventodaggerfall_",
        "say 1043 "
      ]
    },
    {
      "head": "AkorithiGotTotem _S.30_",
      "do": [
        "toting _totem_ and _Akorithi_ clicked ",
        "get item totemReward4 ",
        "get item totemReward3 ",
        "get item totemReward2 ",
        "get item totemReward1 ",
        "say 1050 ",
        "make totemReward3 permanent ",
        "make totemReward2 permanent ",
        "make totemReward4 permanent ",
        "make totemReward1 permanent "
      ]
    },
    {
      "head": "GothrydGotTotem _S.31_",
      "do": []
    },
    {
      "head": "BrisiennaGotTotem _S.32_",
      "do": [
        "toting _totem_ and Brisienna clicked ",
        "get item _artifact4_ ",
        "say 1056 ",
        "make _artifact4_ permanent "
      ]
    },
    {
      "head": "KingOfWormsGotTotem _S.33_",
      "do": [
        "toting _totem_ and _Kingoworms_ clicked ",
        "start quest 106 106 ",
        "say 1054 "
      ]
    },
    {
      "head": "GortwogGotTotem _S.34_",
      "do": [
        "toting _totem_ and Gortwog clicked ",
        "get item _I.12_ ",
        "say 1052 ",
        "make _I.12_ permanent "
      ]
    },
    {
      "head": "UnderkingGotTotem _S.35_",
      "do": [
        "toting _totem_ and _Underking_ clicked ",
        "get item _artifact2_ ",
        "say 1055 ",
        "make _artifact2_ permanent "
      ]
    },
    {
      "head": "EadwyreGotTotem _S.36_",
      "do": [
        "toting _totem_ and Eadwyre clicked ",
        "create foe _mage_ every 0 minutes 5 times with 100% success ",
        "say 1051 "
      ]
    },
    {
      "head": "_brisiennasecondletter_ task:",
      "do": [
        "give pc totemLetter6 notify 1070 "
      ]
    },
    {
      "head": "_deliveredtotem_ task:",
      "do": [
        "when _S.30_ or _S.31_ or _S.32_ or _S.33_ or _S.34_ or _S.35_ or _S.36_",
        "clear _holdtotem_",
        "stop timer _oneyear_",
        "remove foe _knights_"
      ]
    },
    {
      "head": "_advancequest_ task:",
      "do": [
        "when _deliveredtotem_ and _activatechoice_ and _clicknulfaga_",
        "start quest 16 16 "
      ]
    },
    {
      "head": "_clicknulfaga_ task:",
      "do": [
        "clicked npc _nulfaga_"
      ]
    },
    {
      "head": "_clearnulfaga_ task:",
      "do": [
        "when _clicknulfaga_ and not _deliveredtotem_",
        "clear _clicknulfaga_ _clearnulfaga_"
      ]
    },
    {
      "head": "_totemspeaks_ task:",
      "do": [
        "when _deliveredtotem_ and _activatechoice_ ",
        "say 1060 ",
        "log 1061 step 1",
        "reveal _shedungent_"
      ]
    },
    {
      "head": "_questcleanup_ task:",
      "do": [
        "when _oneyear_ or _advancequest_ ",
        "drop _Akorithi_ as questor ",
        "drop Brisienna as questor ",
        "drop Eadwyre as questor ",
        "drop Gortwog as questor ",
        "drop _Gothryd_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_givetogothryd_ task:",
      "do": [
        "toting _totem_ and _Gothryd_ clicked",
        "get item _goldgoth_",
        "say 1053 ",
        "make _goldgoth_ permanent  ",
        "start task _S.31_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                     %pcf, I'm glad you could meet",
        "<ce>               me here. The Blades and your emperor need",
        "<ce>                you again. You may or may not be aware",
        "<ce>                that the Totem of Tiber Septim has been",
        "<ce>               found. For a brief time Lord Woodborne of",
        "<ce>                Wayrest had it. Where he got it from is",
        "<ce>                still a mystery. The Blades mounted an",
        "<ce>                assault upon Woodborne Hall to retrieve",
        "<ce>                it. Although the Hall fell, many of our",
        "<ce>                         number fell with it.",
        "<ce>                                    ",
        "<ce>                 We sacked the Woodborne Hall, but the",
        "<ce>               Totem was gone. I have reason to believe",
        "<ce>               that Gothryd has the Totem. The Blades no",
        "<ce>                longer have the men to mount an assault",
        "<ce>                 on Castle Daggerfall. You have shown",
        "<ce>                yourself to be quite adept at getting in",
        "<ce>               and out of these places. Would you go into",
        "<ce>               Castle Daggerfall and retrieve the Totem",
        "<ce>                           of Tiber Septim?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                These are dark times, indeed. If Gothryd",
        "<ce>                gets the Mantella as well, Tamriel will",
        "<ce>                      be thrown into a civil war."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                   I knew I could count on you, %pcf.",
        "<ce>              The Totem is most likely in the Daggerfall",
        "<ce>                  treasury. It is a huge room, quite",
        "<ce>                unmistakable. I am leaving in a couple",
        "<ce>                of days. I shall send word to you where",
        "<ce>               you can meet me after you get the Totem.",
        "<ce>                  Should you succeed, the Emperor has",
        "<ce>                    instructed me to gift you with",
        "<ce>                an artifact of great power and renown.",
        "<ce>                             _artifact4_!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " Lady Brisienna has asked me to bring her",
        " the Totem of Tiber Septim. It is hidden",
        " in the treasury of Castle Daggerfall.",
        " She fears that assassins are after her,",
        " and will send me a letter revealing her",
        " current whereabouts when I escape the",
        " castle. Whoever holds the Totem has the",
        " potential to control mighty Numidium and",
        " forge a new empire, just like Tiber Septim",
        " did so long ago."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        " ",
        " Come at once to __tavern_ in",
        " ____tavern_. I will be waiting at",
        " _tavern_ for you. The fate",
        " of the empire could be at stake.",
        " ",
        "<ce>                           -- Lady Brisienna"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                    A voice in your head intones...",
        "<ce>                                    ",
        "<ce>                     \"You are %pcn. You are my new",
        "<ce>            host. Know this now and resolutely. You are not",
        "<ce>            worthy to carry the Totem of Tiber Septim. Only",
        "<ce>             those of his blood line may carry me. I will",
        "<ce>            give you a year and a day to accomplish this.\""
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " The Totem of Tiber Septim spoke to me in my",
        " head! It claims that only those with royal",
        " blood can lay claim to the Totem. It has given",
        " me one year and one day to decide who shall",
        " be its true wielder."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%pcn,",
        " ",
        " You are on a quest to retrieve the Totem of",
        " Tiber Septim. Do not deny it. My spies have",
        " confirmed this. The Totem is not for commoners,",
        " and you cannot use it. Bring the Totem to me",
        " and I will pay you 100,000 gold pieces.",
        " It is a king's ransom by any measure.",
        " ",
        " You should be warned, neither Wayrest nor",
        " Daggerfall are loyal to the throne. I am the",
        " only regent on the Iliac Bay that can be trusted.",
        " The others will only use it to destroy me.",
        " ",
        "<ce>                               Akorithi",
        "<ce>                           Queen of Sentinel"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Noble %pcf,",
        " ",
        " My ears have picked up rumors that you are",
        " searching for the Totem of Tiber Septim. I",
        " too have hunted for this wondrous artifact",
        " for many years. Should you find it, I would",
        " pay you a healthy ransom, enough to buy your",
        " own ship. I will match or exceed any price",
        " that Gothryd or Akorithi might offer. Never",
        " forget your real friends.",
        " ",
        "<ce>                             King Eadwyre,",
        "<ce>                              of Wayrest"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%pcn,",
        " ",
        " You are not orcish. How could you possibly",
        " understand what it is like? My people are",
        " treated like barbarians. Slaughtered upon",
        " sight. Is it so unusual that we respond in",
        " kind? Violence begets violence.",
        " ",
        " I aspire to raise my race from the mire. I",
        " will bring them to equal standing with the",
        " other races of Tamriel. To do this I must",
        " have the Totem of Tiber Septim. I will not",
        " insult you by promising that no blood will",
        " be shed. I do swear by my crown and by my",
        " heirs I shall not attempt to hold sway",
        " beyond the borders of Orsinium. My goal is",
        " not to conquer Tamriel, but to create the",
        " orcish homeland. I am in possession of an",
        " artifact that I am sure you would want to",
        " possess. It is yours if you but give me",
        " the Totem of Tiber Septim.",
        " ",
        "<ce>                     -- Gortwog, Warlord and King"
      ]
    },
    {
      "id": 1023,
      "lines": [
        "%pcn,",
        " ",
        " You will soon have the Totem of Tiber Septim",
        " in your hands. It is foreseen in the stars,",
        " and I have read them. Know you this. All of",
        " mortal stature are filled with pride and greed.",
        " To give the Totem to any of them is to let",
        " loose mortal vanity upon this world. They will",
        " destroy the very thing they covet.",
        "    I have no earthly desires. I have no mortal",
        " pride, no petty greed. Only one such as I",
        " can wield the Totem safely, for I would take",
        " it into the Aetherius and leave behind this",
        " earthly shell. So long as the Totem exists,",
        " it is a danger to all on Tamriel. Bring me",
        " the Totem and I will safeguard the world.",
        "    I will not offer you gold or gems. I will",
        " offer you what only I can give. Fame. Your",
        " reputation throughout Tamriel will soar.",
        " ",
        "<ce>                       Lord of the Necromancers,",
        "<ce>                           King of the Worms"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "%pcn,",
        " ",
        " Centuries ago, Tiber Septim ruled the land",
        " and forged an empire with great Numidium. The",
        " secret of Numidium's power lies in its heart,",
        " carried within the Mantella. It is the heart",
        " of Tiber Septim's battlemage. It is my heart. It",
        " is my Mantella. It is my Totem. It belongs to",
        " me, and to none other.",
        " ",
        " I have won and lost an empire. I have no desire",
        " to tamper further with mortal affairs. I have in",
        " my possession the _artifact2_, one of the",
        " world's greatest artifacts. You may have it",
        " in exchange for the Totem.",
        " ",
        " My most loyal agent will await your arrival in",
        " __temple_ of ____temple_,",
        " at _temple_.",
        " ",
        "<ce>                               Underking"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "%pcn,",
        " ",
        " If you are reading this, you must have gotten",
        " the Totem and escaped from the dungeons of",
        " Castle Daggerfall. I am in __newplace_,",
        " of ____newplace_ at _newplace_.",
        " Bring the Totem there as soon as possible.",
        "<ce> ",
        "                      -- Lady Brisienna"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>            A page dressed in the livery of Sentinel hands",
        "<ce>                you a letter, and silently walks away."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>             A portly man bearing the standard of Wayrest",
        "<ce>               approaches you with a letter. His somber",
        "<ce>              expression never changes, and he speaks not",
        "<ce>             a word. He leaves as silently as he arrived."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>             A heavily-cloaked figure shuffles toward you.",
        "<ce>             As you prepare to defend yourself, a gnarled",
        "<ce>            green hand shoots forth with a letter. Stunned,",
        "<ce>              you do nothing as the figure shuffles away."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "<ce>            A hand grips your wrist from behind. Spinning,",
        "<ce>             you open your mouth to shout for the guards.",
        "<ce>           A skeletal hand stuffs a letter into your mouth.",
        "<ce>            The heavily-robed skeleton releases your wrist",
        "<ce>             and turns away, unnoticed by other passersby."
      ]
    },
    {
      "id": 1034,
      "lines": [
        "<ce>              A letter floats through the air toward you.",
        "<ce>              Strangely, nobody else seems to notice it.",
        "<ce>                The letter tucks itself into your pack."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>              Hand over the Totem, or we'll slaughter you",
        "<ce>             where you stand. Well? Are you going to give",
        "<ce>                it to us, or make us take it from you?"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                   Then we'll just have to take it."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                 Coward. Now get lost. Oh yeah. I was",
        "<ce>                    told you should go see Nalfuga,",
        "<ce>                           whoever that is."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>               You don't even have it?! Now I'm going to",
        "<ce>                   kill you just for the fun of it."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>             The Totem of Tiber Septim! It is a priceless",
        "<ce>             artifact. I shall guard it well and keep the",
        "<ce>              rebellious powers of Daggerfall and Wayrest",
        "<ce>                 in check. Take your reward, %pcf. You",
        "<ce>              have earned it tenfold. You must keep your",
        "<ce>              keen eyes open for the Mantella. Any rumors",
        "<ce>              must be hunted down with vigor. Without the",
        "<ce>                    Mantella, the Totem is useless."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>              Fool! Did you really think I would pay you",
        "<ce>                     for the Totem? Kill the %ra!"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>               A nation of Orcs is within my grasp. You",
        "<ce>               have given my people a chance at freedom,",
        "<ce>                     %pcn. Should you ever recover",
        "<ce>                the Mantella itself, I shall reward you",
        "<ce>                          thrice over for it."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>             I see you have come to your senses. I should",
        "<ce>           have you slain, but I have more honor than that.",
        "<ce>           Instead I shall reward you. Here, take _goldgoth_",
        "<ce>            gold pieces for your turnabout loyalty. Deliver",
        "<ce>             the Mantella to me, and my trust in you will",
        "<ce>                        be once again restored."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>               The Totem! At last it is within my grasp.",
        "<ce>                   You have done well, %pcf. I shall",
        "<ce>                remember this when I have transformed.",
        "<ce>               Search now for the Mantella. Without it,",
        "<ce>               the Totem is worthless. In the mean time,",
        "<ce>                   enjoy the adoration of the world."
      ]
    },
    {
      "id": 1055,
      "lines": [
        "<ce>                The Underking will be most pleased. He",
        "<ce>               has searched many lifetimes for this lost",
        "<ce>             item. I have been instructed to give you this",
        "<ce>             object. Use it wisely. Should you ever locate",
        "<ce>               the Mantella, the Underking would be most",
        "<ce>                             appreciative."
      ]
    },
    {
      "id": 1056,
      "lines": [
        "<ce>             Your Emperor will be most grateful. The Totem",
        "<ce>              could have started a civil war in the wrong",
        "<ce>                  hands. Thank you %pcf. Now you must",
        "<ce>               away to Nulfaga. She holds the key to the",
        "<ce>             Mantella. Free the Mantella, and the Emperor",
        "<ce>              controls Great Numidium through the Totem."
      ]
    },
    {
      "id": 1057,
      "lines": [
        "<ce>   You check among your belongings",
        "<ce>   and find that the Totem is gone."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>               The unmistakable voice of Nulfaga speaks",
        "<ce>              softly in your head, \"I see that the Totem",
        "<ce>              has found its way into the hands of someone",
        "<ce>               with royal blood. I think it is time you",
        "<ce>               paid me another visit here in Shedungent",
        "<ce>                   %pcn. Your work is not yet done.\""
      ]
    },
    {
      "id": 1061,
      "lines": [
        "%qdt:",
        " _nulfaga_ has summoned me to ___shedungent_",
        " in the ____shedungent_",
        " regarding the matter of the Totem."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>               A cheerful young woman hands you a letter",
        "<ce>                    and then walks away, whistling."
      ]
    }
  ],
  "order": [
    "cast:_letter_",
    "cast:_totem_",
    "task:0",
    "cast:_letter4_",
    "task:1",
    "task:2",
    "task:3",
    "task:4",
    "cast:_goldgoth_",
    "cast:_artifact2_",
    "task:5",
    "cast:_artifact4_",
    "cast:_I.12_",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "cast:_Gothryd_",
    "task:10",
    "cast:_Akorithi_",
    "task:11",
    "cast:_Underking_",
    "cast:_Kingoworms_",
    "cast:_nulfaga_",
    "cast:_daggerfall_",
    "cast:_tavern_",
    "cast:_temple_",
    "cast:_newplace_",
    "cast:_shedungent_",
    "cast:_brisiennafirstletter_",
    "cast:_delay_",
    "cast:_oneyear_",
    "cast:_akorithiletter_",
    "cast:_eadwyreletter_",
    "cast:_orcletter_",
    "cast:_kowletter_",
    "cast:_underkingletter_",
    "cast:_brisiennasecondletter_",
    "cast:_knights_",
    "cast:_mage_",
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
    "task:24",
    "task:25",
    "task:26",
    "task:27",
    "task:28",
    "task:29",
    "task:30",
    "task:31",
    "task:32",
    "task:33",
    "task:34",
    "task:35",
    "task:36",
    "task:37",
    "task:38",
    "task:39",
    "task:40",
    "task:41",
    "task:42",
    "task:43",
    "task:44",
    "task:45",
    "task:46",
    "task:47",
    "task:48",
    "task:49",
    "task:50",
    "task:51",
    "task:52",
    "task:53",
    "task:54",
    "task:55",
    "task:56",
    "task:57",
    "task:58"
  ]
};
