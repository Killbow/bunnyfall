// Translated from vendor/roleplay-realism/Quests/RRMSTARM2.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "RRMSTARM2",
  "title": "A Careless Price",
  "switch": "quests.mods",
  "from": "vendor/roleplay-realism/Quests/RRMSTARM2.txt",
  "sheet": {
    "objectives": [
      {
        "id": "wait",
        "text": "Keep watch. The Dark Brotherhood will send word of its price.",
        "done": {
          "task": "_dbLetterDel_"
        }
      },
      {
        "id": "pay",
        "text": "Pay _dbContact_ 100,000 gold at _dbFront_ in __dbFront_ within three weeks",
        "open": {
          "task": "_dbLetterDel_"
        },
        "done": {
          "task": "_dbContactPaid_"
        },
        "fail": {
          "any": [
            {
              "task": "_dbWindow_"
            },
            {
              "task": "_dbContactNoPay_"
            }
          ]
        },
        "mark": "_dbFront_"
      },
      {
        "id": "enforcers",
        "text": "Carry 200,000 gold for when the Brotherhood's enforcers find you",
        "open": {
          "any": [
            {
              "task": "_dbWindow_"
            },
            {
              "task": "_dbContactNoPay_"
            }
          ]
        },
        "done": {
          "task": "_dbPaid_"
        },
        "fail": {
          "task": "_dbEnforce_"
        }
      },
      {
        "id": "last",
        "text": "Carry 300,000 gold. The Brotherhood will offer one last chance to pay.",
        "open": {
          "task": "_dbEnforce_"
        },
        "done": {
          "task": "_dbPaid2_"
        },
        "fail": {
          "task": "_dbKillYou_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "paid",
        "text": "You paid the Brotherhood's price, and its enforcers were called off.",
        "on": {
          "task": "_dbContactPaid_"
        },
        "pay": "own"
      },
      {
        "id": "enforcers",
        "text": "The Brotherhood's enforcers took 200,000 gold, and the debt is settled.",
        "on": {
          "task": "_dbPaid_"
        },
        "pay": "own"
      },
      {
        "id": "last",
        "text": "You paid 300,000 gold at the last chance, and the Brotherhood let you live.",
        "on": {
          "task": "_dbPaid2_"
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "The Brotherhood stopped asking for gold.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Mods"
  },
  "cast": {
    "_letter1_": {
      "item": "letter used 1020"
    },
    "_dbFront_": {
      "place": "remote apothecary"
    },
    "_dbContact_": {
      "person": "faction The_Dark_Brotherhood male"
    },
    "_dbEnforcers_": {
      "foe": "is 6 Assassin"
    },
    "_dbKillSquad_": {
      "foe": "is 10 Assassin"
    },
    "_dbLetterDel_": {
      "clock": "3.00:00"
    },
    "_dbWindow_": {
      "clock": "26.00:00"
    },
    "_dbAngered_": {
      "clock": "10.00:00"
    },
    "_dbFurious_": {
      "clock": "30.00:00"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place npc _dbContact_ at _dbFront_",
        "change repute with _dbContact_ by -10",
        "start timer _dbLetterDel_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_notify_ task:",
      "do": [
        "when pc exits anywhere",
        "say 1021"
      ]
    },
    {
      "head": "_dbLetterDel_ task:",
      "do": [
        "give pc _letter1_ notify 1030",
        "start timer _dbWindow_"
      ]
    },
    {
      "head": "_dbWindow_ task:",
      "do": [
        "say 1022",
        "log 1011 step 1",
        "change repute with _dbContact_ by -30",
        "destroy _dbContact_",
        "start timer _dbAngered_"
      ]
    },
    {
      "head": "_dbContactPay_ task:",
      "do": [
        "clicked npc _dbContact_",
        "prompt 1080 yes _dbContactMoney_ no _dbContactNoPay_"
      ]
    },
    {
      "head": "_dbContactMoney_ task:",
      "do": [
        "pay 100000 money do _dbContactPaid_ otherwise do _dbContactNoMoney_"
      ]
    },
    {
      "head": "_dbContactNoMoney_ task:",
      "do": [
        "say 1083",
        "start task _dbContactNoPay_"
      ]
    },
    {
      "head": "_dbContactPaid_ task:",
      "do": [
        "say 1082",
        "enemies clear",
        "give pc nothing",
        "end quest saying 1004"
      ]
    },
    {
      "head": "_dbContactNoPay_ task:",
      "do": [
        "say 1081",
        "log 1011 step 1",
        "change repute with _dbContact_ by -20",
        "destroy _dbContact_",
        "stop timer _dbWindow_",
        "start timer _dbAngered_"
      ]
    },
    {
      "head": "_dbAngered_ task:",
      "do": [
        "pay 200000 money do _dbPaid_ otherwise do _dbEnforce_"
      ]
    },
    {
      "head": "_dbPaid_ task:",
      "do": [
        "say 1096",
        "give pc nothing",
        "end quest saying 1004"
      ]
    },
    {
      "head": "_dbEnforce_ task:",
      "do": [
        "create foe _dbEnforcers_ every 0 minutes 1 times with 100% success",
        "send _dbEnforcers_ every 900 minutes with 100% success",
        "say 1097",
        "log 1012 step 2",
        "start timer _dbFurious_"
      ]
    },
    {
      "head": "_dbFurious_ task:",
      "do": [
        "pay 300000 money do _dbPaid2_ otherwise do _dbKillYou_"
      ]
    },
    {
      "head": "_dbPaid2_ task:",
      "do": [
        "say 1098",
        "give pc nothing",
        "end quest saying 1004"
      ]
    },
    {
      "head": "_dbKillYou_ task:",
      "do": [
        "create foe _dbKillSquad_ every 2 minutes indefinitely with 100% success",
        "create foe _dbEnforcers_ every 1 minutes indefinitely with 100% success",
        "say 1099"
      ]
    }
  ],
  "messages": [
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>You've paid your debt to the Dark Brotherhood and ",
        "<ce>they have forgiven your transgressions. You can now stop ",
        "<ce>looking over your shoulder for assassins."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce> I hear the Dark Brotherhood are angry with one of the",
        "<ce> Masters of the Fighters Guild."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "on %qdt:",
        " While retrieving a contract I hurt some other members",
        " in the process. The DB will be after me, hopefully I",
        " can pay them off with money instead of my own blood."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "on %qdt:",
        " I failed to pay my debt to _dbContact_.",
        " They suggested I may be able to pay off their enforcers",
        " but the amount is now doubled at 200,000 gold. I had",
        " better visit a bank and keep one eye over my shoulder."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "on %qdt:",
        " I failed to pay my debt to the Dark Brotherhood twice",
        " now. They must be asbsolutely furious, and will likely",
        " keep sending assassins until I am dead. Maybe if I",
        " ensure I travel with a lot of money, I might get one ",
        " last chance to pay them off if I am lucky."
      ]
    },
    {
      "id": 1020,
      "lines": [
        " %pcn",
        " ",
        "    The Dark Brotherhood gave you clear instructions",
        " not to harm any other of our members when retrieving",
        " that contract from the renegade. You did not comply,",
        " whether this was through carelessness or simple",
        " indifference matters not to us.",
        "<ce>",
        "    You owe us a price, one for which usually the only",
        " coin acceptable to us is that of blood. However, out ",
        " of respect for your rank within your guild, and also ",
        " in thanks for informing us of that blasphemous contract ",
        " in the first place, we will accept a gold substitute.",
        "<ce>",
        "    Find _dbContact_ and pay 100,000 ",
        " within three weeks if you wish to accept this unusually",
        " generous offer and live. You will find them over in ",
        " __dbFront_ at _dbFront_",
        " in the ____dbFront_. ",
        "<ce>",
        "    If you have not paid after three weeks, then",
        " the debt must be paid with your blood."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>You have injured another member of the Dark Brotherhood",
        "<ce>which you were warned against doing. They will be coming",
        "<ce>for you to exact a price. Master of a guild or not, you",
        "<ce>don't cross the brotherhood. You hope that you can pay ",
        "<ce>with gold, rather than your blood! Best to keep alert."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>You have run out of time to pay the debt to _dbContact_.",
        "<ce>The only hope left is to ensure you have at least 200,000",
        "<ce>on you when their assassins inevitably track you down."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce> Reaching into your pack for something,",
        "<ce> you spy a note that wasn't there before.",
        "        <--->",
        "<ce> You feel a parchment slip into your hand and hear",
        "<ce> the sound of footsteps scampering away. There is ",
        "<ce> no other sign of the mysterious courier.",
        "        <--->",
        "<ce>A young street urchin presses a letter into your",
        "<ce>hand. As you attempt to question him, it becomes",
        "<ce>obvious that he is both deaf and mute. With a ",
        "<ce>wave of frustration you send him on his way."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>Well, hello there Master %pcl.",
        "<ce>",
        "<ce>Here to pay your debt to the Brotherhood I hope?"
      ]
    },
    {
      "id": 1081,
      "lines": [
        "<ce>You have disappointed the Dark Brotherhood in not",
        "<ce>paying the price, which is not wise.",
        "<ce>",
        "<ce>Why have you wasted your one chance to pay me the  ",
        "<ce>gold as requested? You need to pay your debt to us to  ",
        "<ce>compensate for the members you hurt! The Brotherhood ",
        "<ce>does not let things go, so do not mistake the boon ",
        "<ce>granted in this instance with some kind of leniency.",
        "<ce>",
        "<ce>I suggest you ensure you have double the original amount",
        "<ce>on you when our enforcers track you down and hope they",
        "<ce>accept it. No negotiations, just get the money otherwise ",
        "<ce>you'll be hounded to your grave, %pcl.",
        "<ce>",
        "<ce>Now, get out of here before I give in to my desire to",
        "<ce>teach you the proper respect due the Brotherhood."
      ]
    },
    {
      "id": 1082,
      "lines": [
        "<ce>Thank you for compensating the brotherhood with this ",
        "<ce>gold, I should now be able to smooth things over and ",
        "<ce>call off the enforcers. Your reputation with us has ",
        "<ce>still been damaged though, so I suggest you keep out ",
        "<ce>of our way from for a while Master %pcl. ",
        "<ce>",
        "<ce>The blessings of Mephala be upon you."
      ]
    },
    {
      "id": 1083,
      "lines": [
        "<ce>You havn't got enough money to pay! ",
        "<ce>What the hell are you trying to pull here, %ra?"
      ]
    },
    {
      "id": 1096,
      "lines": [
        "<ce>An enforcer from the Dark Brotherhood corners you and",
        "<ce>demands you pay 200,000 gold to compensate for the",
        "<ce>brothers you harmed while retrieving the contract.",
        "<ce>",
        "<ce>You are glad you had the money to pay, as having the",
        "<ce>brotherhood after you is not a pleasant situation,",
        "<ce>and quite detrimental to your health."
      ]
    },
    {
      "id": 1097,
      "lines": [
        "<ce>An enforcer from the Dark Brotherhood corners you and",
        "<ce>demands you pay 200,000 gold to compensate for the",
        "<ce>brothers you harmed while retrieving the contract.",
        "<ce>",
        "<ce>Since you can't pay, they signal the nearby assassins",
        "<ce>to attack."
      ]
    },
    {
      "id": 1098,
      "lines": [
        "<ce>An enforcer from the Dark Brotherhood corners you and",
        "<ce>demands you pay 300,000 gold in compensation, saying",
        "<ce>that this is your last chance.",
        "<ce>",
        "<ce>You are glad you had the money to pay, as having the",
        "<ce>brotherhood after you is not a pleasant situation,",
        "<ce>and quite detrimental to your health."
      ]
    },
    {
      "id": 1099,
      "lines": [
        "<ce>An enforcer from the Dark Brotherhood corners you and",
        "<ce>demands you pay 300,000 gold in compensation, saying",
        "<ce>that this is your last chance.",
        "<ce>",
        "<ce>Since you can't pay, they signal the multiple groups",
        "<ce>of nearby assassins waiting to ambush you to attack."
      ]
    }
  ]
};
