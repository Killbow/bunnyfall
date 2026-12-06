// Translated from vendor/dfu-quests/Quests/S0000002.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "S0000002",
  "title": "Prince Helseth's Blackmail",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/S0000002.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet Prince Helseth at Castle Wayrest tomorrow for the letter",
        "open": {
          "step": 0
        },
        "done": {
          "task": "_S.03_"
        }
      },
      {
        "id": "deliver",
        "text": "Deliver Prince Helseth's letter to Lord Castellian at _castfort_ in __castfort_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.02_"
        },
        "fail": {
          "clockDone": "_1stparton_"
        },
        "mark": "_castfort_"
      },
      {
        "id": "reply",
        "text": "Bring Lord Castellian's reply back to Prince Helseth",
        "open": {
          "task": "_S.20_"
        },
        "done": {
          "task": "_S.04_"
        },
        "fail": {
          "clockDone": "_1stparton_"
        }
      }
    ],
    "success": "sealed",
    "outcomes": [
      {
        "id": "sealed",
        "text": "Lord Castellian's reply reached Prince Helseth unread; the Prince was pleased, and spoke of you to his mother.",
        "on": {
          "task": "_S.23_"
        },
        "pay": "standard"
      },
      {
        "id": "opened",
        "text": "Prince Helseth got his reply, but knew you had read it. He will not trust you again soon.",
        "on": {
          "task": "_S.22_"
        },
        "pay": "standard"
      },
      {
        "id": "overtaken",
        "text": "Princess Elysana's marriage made the letter needless, and Prince Helseth paid you 100 gold for your trouble.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "own"
      },
      {
        "id": "caught",
        "text": "Lord Castellian found his letter opened and set his guards on you.",
        "on": {
          "task": "_S.19_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "eadwyre",
        "text": "You took Prince Helseth's letter to King Eadwyre, and the Prince's errand died there.",
        "on": {
          "all": [
            {
              "task": "_S.05_"
            },
            {
              "not": {
                "task": "_S.04_"
              }
            }
          ]
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "refused",
        "text": "You turned down Prince Helseth's errand.",
        "on": {
          "task": "_no_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The letter was not delivered and answered in time.",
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
    "_I.06_": {
      "item": "gold range 100 to 100"
    },
    "_helseth_": {
      "person": "named Prince_Helseth atHome"
    },
    "_castfort_": {
      "place": "remote house1"
    },
    "_S.00_": {
      "clock": "1.00:00 0 flag 1 range 0 1"
    },
    "_1stparton_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_S.15_": {
      "clock": "3.00:00 7.00:00"
    },
    "_F.00_": {
      "foe": "is Knight"
    },
    "_battlemage_": {
      "foe": "is Battle_mage"
    }
  },
  "stages": [
    {
      "head": "Item letter39 letter used 1010",
      "do": []
    },
    {
      "head": "Item letter41 letter used 1024",
      "do": []
    },
    {
      "head": "Item letter42 letter used 1026",
      "do": []
    },
    {
      "head": "Item letter43 letter used 1040",
      "do": []
    },
    {
      "head": "Person Castellian face 1 named Lord_Castellian anyInfo 1050",
      "do": []
    },
    {
      "head": "Person Eadwyre face 80 named King_Eadwyre atHome",
      "do": []
    },
    {
      "head": null,
      "do": [
        "start timer _S.00_ ",
        "log 1019 step 0 ",
        "prompt QuestorOffer yes yes no _no_ ",
        "pick one of _S.13_ _S.24_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "create npc at _castfort_ ",
        "place npc Castellian at _castfort_ "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _helseth_ "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "toting letter42 and Castellian clicked ",
        "toting letter39 and Castellian clicked "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "when _S.01_ and _S.00_ ",
        "add dialog for person Castellian ",
        "start timer _1stparton_ ",
        "log 1020 step 1 ",
        "remove log step 0 ",
        "say 1027 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "toting letter41 and _helseth_ clicked ",
        "give pc _magicitem_ ",
        "change repute with _helseth_ by +10 ",
        "drop Eadwyre as questor ",
        "drop _helseth_ as questor "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "toting letter42 and Eadwyre clicked ",
        "toting letter39 and Eadwyre clicked ",
        "say 1014 ",
        "change repute with Eadwyre by +5 "
      ]
    },
    {
      "head": "ElysannaSatisfied _S.06_",
      "do": [
        "start timer _S.15_ "
      ]
    },
    {
      "head": "variable _S.07_",
      "do": []
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "injured _F.00_ saying 1025 ",
        "injured _battlemage_ saying 1025 "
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
      "head": "yes task:",
      "do": [
        "dialog link for person Castellian ",
        "say AcceptQuest ",
        "add _helseth_ as questor ",
        "add Eadwyre as questor "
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
      "head": "_S.12_ task:",
      "do": [
        "when _S.03_ and _S.13_ ",
        "letter39 used do _S.07_ ",
        "get item letter39 "
      ]
    },
    {
      "head": "variable _S.13_",
      "do": []
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when _S.03_ and _S.24_ ",
        "letter42 used do _S.07_ ",
        "get item letter42 "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "get item letter43 ",
        "get item _I.06_ ",
        "say 1018 ",
        "make letter43 permanent ",
        "make _I.06_ permanent ",
        "drop Eadwyre as questor ",
        "drop _helseth_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_1stparton_ task:",
      "do": [
        "drop Eadwyre as questor ",
        "drop _helseth_ as questor ",
        "end quest "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "when _S.04_ and _S.06_ ",
        "say 1012 "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _S.04_ and not _S.06_ ",
        "say 1011 "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.02_ and _S.07_ ",
        "create foe _F.00_ every 4 minutes 6 times with 100% success ",
        "create foe _battlemage_ every 7 minutes 2 times with 100% success ",
        "say 1030 ",
        "change repute with Castellian by -10 "
      ]
    },
    {
      "head": "_S.20_ task:",
      "do": [
        "when _S.02_ and not _S.07_ ",
        "letter41 used do _S.21_ ",
        "get item letter41 ",
        "say 1028 "
      ]
    },
    {
      "head": "variable _S.21_",
      "do": []
    },
    {
      "head": "_S.22_ task:",
      "do": [
        "when _S.04_ and _S.21_ ",
        "say 1031 ",
        "change repute with _helseth_ by -25 "
      ]
    },
    {
      "head": "_S.23_ task:",
      "do": [
        "when _S.04_ and not _S.21_ ",
        "start quest 11 11 "
      ]
    },
    {
      "head": "variable _S.24_",
      "do": []
    },
    {
      "head": "_S.25_ task:",
      "do": [
        "when _S.22_ or _S.23_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    I need a courier, %pcf, but no",
        "<ce>          common, jelly-armed, gas-headed pox of a mercenary",
        "<ce>           will do. I have a letter of utmost importance to",
        "<ce>             be delivered to a high dignitary who will be",
        "<ce>            defended against unwelcome intrusion. In return",
        "<ce>              for this, I will not only reward you with a",
        "<ce>                _magicitem_, but also put in a positive",
        "<ce>           word for you with the king and queen of Wayrest,",
        "<ce>          and I will give you some information on the affair",
        "<ce>         with Daggerfall I doubt you would receive elsewhere.",
        "<ce>            Does this sound like an agreeable arrangement?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>               Dullard. Why did you let me waste my time",
        "<ce>                        with the likes of you?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>            Excellent. Meet me here this time tomorrow and",
        "<ce>              I will give you the letter, and the name and",
        "<ce>                      location of the recipient."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                The letter needs to be delivered, %pcf.",
        "<ce>                        Do not fail me in this."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   Anyway, here is the _magicitem_ I",
        "<ce>              promised. Never let it be said that Prince",
        "<ce>                   Helseth is not a man of his bond.",
        "<ce>                                    ",
        "<ce>              Oh yes, I promised to tell you something of",
        "<ce>               the situation in Daggerfall. I suspect my",
        "<ce>            family has more to do with it than is commonly",
        "<ce>             known. We sent advisors to urge King Lysandus",
        "<ce>             and King Camaron to mend their differences on",
        "<ce>               the eve of the Battle of Cryngaine Field.",
        "<ce>            Lysandus was disgustingly loyal to the emperor,",
        "<ce>             where Camaron was fighting for more autonomy.",
        "<ce>            According to the advisors' report, they arrived",
        "<ce>            too late because they were waylaid by the orcs",
        "<ce>              of Gortwog en route. However, I have heard",
        "<ce>              stories that at least some of our advisors",
        "<ce>              arrived at Lysandus' tent and spoke to him",
        "<ce>             briefly. At this time, I cannot say more. If",
        "<ce>            I receive more information or if the situation",
        "<ce>              progresses, I will certainly send you word."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "Lord Castellian is admitting no visitors while on holiday in __castfort_.",
        "<--->",
        "The question of succession has been distracting Lord Castellian terribly."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Lord Castellian seems to be favoring Princess Elysana in the succession.",
        "<--->",
        "The Elder Council seems inclined to uphold the venerable law of succession."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Lord Castellian is constantly in Prince Helseth's company since his holiday.",
        "<--->",
        "The Elder Council is talking earnestly about eliminating the law of succession."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Yes, %pcf? Our stars seem to be rising in syndesis. What would you need?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                I had an important assignment for you,",
        "<ce>                    %pcf, if you recall. Having to",
        "<ce>               do with Lord Castellian? Well, now it is",
        "<ce>                too late, and I am not the most patient",
        "<ce>                    man in Tamriel. Pray, leave me",
        "<ce>                       before I become brusque."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "My Dear Lord Castellian,",
        " ",
        "      Sorry about the necessity of delivering this",
        " letter by the roughest possible service, but it",
        " would be unthinkable to approach you at the castle",
        " on such a delicate matter. I have long admired your",
        " loyalty to the crown and neutrality in internal",
        " affairs. Understand that I only want to save your",
        " dignity from a possibly embarrassing scenario.",
        "      The problem rests in your sister, the Lady",
        " Pasipha, who though she resides abroad still",
        " communicates regularly with members of court.",
        " I understand and respect the depth of your sibling",
        " love and affection for one another, for, in",
        " response to a curious inquiry of mine, Lady",
        " Pasipha sent me several touching letters penned",
        " in your hand.",
        "      \"Have you ever espied with delight a red berry",
        " half-drowned in cream? So I dreamed of you, my",
        " dearest love, pouring my soul into you, sweet,",
        " for your touch, dear, my soul is quite forfeit.\"",
        "      While you and I know the innocence of your",
        " fondness for the lady, the more prurient minds at",
        " court, as you are aware, are inclined toward",
        " grotesque misinterpretation. Her husband, I",
        " understand, is famous for his jealous rages. I am",
        " of several minds on the matter, how to best avoid",
        " possible negative reaction, and would appreciate",
        " your response at the soonest possible opportunity.",
        " I will await you at Castle Wayrest.",
        " ",
        "<ce>                               Helseth,",
        "<ce>                           Prince of Wayrest"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                            Well done, %pcn.",
        "<ce>            Your budding reputation appears to be deserved.",
        "<ce>                 Lord Castellian is quite pliable now."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>             It is really too bad that you were not a bit",
        "<ce>                   faster, %pcf. My sister Elysana is",
        "<ce>             betrothed. Without her opposition, it was not",
        "<ce>            truly necessary to deliver that letter to Lord",
        "<ce>             Castellian. However, I'm sure I can turn this",
        "<ce>                       to my advantage somehow."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>               Why that conniving, manipulative weasel.",
        "<ce>                  You did well by bringing this to my",
        "<ce>                      attention, %pcf. Thank you."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>               A page wearing the colors and pale yellow",
        "<ce>            rose of Wayrest appears silently at your side.",
        "<ce>                He hands you a letter and disappears as",
        "<ce>                        quietly as he arrived."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>              A breathless courier shoves a leather pouch",
        "<ce>            into your hands. A cautious examination reveals",
        "<ce>                      a letter and a sum of gold."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "%qdt:",
        " Prince Helseth wants me",
        " to meet him tomorrow at the Castle",
        " for the details of a quest. I will",
        " be acting as a courier."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " Prince Helseth wants me to deliver a letter",
        " to Lord Castellian, leader of the elder",
        " council of Wayrest, in his holiday manor,",
        " _castfort_ in __castfort_.",
        " I have =1stparton_ days to deliver the letter and",
        " return."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "Prince Helseth,",
        "    I appreciate your kindness, and I",
        " will meet with you very shortly at",
        " your convenience.",
        " ",
        "<ce>                            Lord Castellian"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                   Lord Castellian has ordered your",
        "<ce>                    death. He wanted me to tell you",
        "<ce>                        that you know too much."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "My Dear Lord Castellian,",
        " ",
        "      Forgive this rough delivery, but it",
        " would have been impolitic to approach you",
        " at the palace with this potential problem.",
        " Unfortunately, your much-deserved vacation",
        " will have to be temporarily suspended until",
        " this matter is settled.",
        " ",
        "      I refer to your sister, Lady Pasipha.",
        " For years, she has been one of the most",
        " glamorous figures at the Wayrest court,",
        " the darling of all who appreciate beauty",
        " and grace. Rather recently, rumors have",
        " circulated that the gold she has spent on",
        " her gowns and jewels could not have possibly",
        " come from her husband, who is at present,",
        " impecunious. Distasteful conjectures followed,",
        " none of which worth the ink I would use for",
        " recitation.",
        " ",
        "      To be quite blunt, a person, who must",
        " remain anonymous, postulated to me that you",
        " were borrowing funds from the royal treasury",
        " to support your sister's extravagance. Of",
        " course, I defended your honor, but copies of",
        " the Royal books were produced that seemed to",
        " support the allegation. I am thus uncertain",
        " of the best procedure to take next.",
        " ",
        "      Do not doubt, sir, that I am convinced",
        " of your integrity as senior member of the",
        " Elder Council of Wayrest. I only wish for the",
        " matter of the financial records to be straightened",
        " so if they are brought to Eadwyre's attention,",
        " they can be confidently defended.",
        " ",
        "      Please send a reply with this trusted",
        " courier. I would prefer to meet with you as",
        " soon as possible, of course.",
        " ",
        "<ce>                           Very truly yours,",
        " ",
        "<ce>                                Helseth"
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce>                  Ah, hello again, %pcf. Here is the",
        "<ce>           letter. It is to be given to Lord Castellian, the",
        "<ce>            head of the elder council, who is currently at",
        "<ce>                 his house _castfort_ in __castfort_.",
        "<ce>             I need the letter delivered and you back here",
        "<ce>             in no later than =1stparton_ days -- that is",
        "<ce>               essential. Like I mentioned before, Lord",
        "<ce>              Castellian values his privacy to an excess.",
        "<ce>                Be prepared for some resistance at your",
        "<ce>                  arrival in _castfort_. I would ask",
        "<ce>             that you not read the letter as it is private",
        "<ce>             correspondence. If word of its contents gets",
        "<ce>                        out, I will blame you."
      ]
    },
    {
      "id": 1028,
      "lines": [
        "<ce>               You wait while Lord Castellian reads the",
        "<ce>               letter. His skin grows pale and his hand",
        "<ce>                           begins to shake.",
        "<ce>                                    ",
        "<ce>                   \"I see. Please wait while I pen a",
        "<ce>                     response to Prince Helseth.\"",
        "<ce>                  It only takes him a minute to write",
        "<ce>                the response, which he then hands you."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                     This letter has been opened.",
        "<ce>                      You exceed the bounds of a",
        "<ce>                            courier, %pcn."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                   So you like to read the missives",
        "<ce>                   of your betters. Don't expect me",
        "<ce>                   to trust you again anytime soon."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "Dear %pcn,",
        " ",
        " Due to the recent marriage of my sister Elysana,",
        " I shall not be needing your services with regard",
        " to the delivery of the letter to Lord Castellian.",
        " Since you have acted on my behalf with honor, I",
        " have instructed the courier to give you 100 gold",
        " pieces for your time and effort so far.",
        " ",
        "<ce>                                Helseth",
        "<ce>                           Prince of Wayrest"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "Lord Castellian is the most powerful of Wayrest's councilors.",
        "<--->",
        "I hear that Lord Castellian has the backing to block Prince Helseth's war plans."
      ]
    }
  ],
  "order": [
    "task:0",
    "cast:_magicitem_",
    "task:1",
    "task:2",
    "task:3",
    "cast:_I.06_",
    "cast:_helseth_",
    "task:4",
    "task:5",
    "cast:_castfort_",
    "cast:_S.00_",
    "cast:_1stparton_",
    "cast:_S.15_",
    "cast:_F.00_",
    "cast:_battlemage_",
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
    "task:24",
    "task:25",
    "task:26",
    "task:27",
    "task:28",
    "task:29",
    "task:30",
    "task:31",
    "task:32"
  ]
};
