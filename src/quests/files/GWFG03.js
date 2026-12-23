// Translated from src/quests/guildwork/GWFG03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWFG03",
  "title": "The Deserter",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWFG03.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_signet_": {
      "item": "ring"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_deserter_": {
      "person": "face 1 group Resident2 male anyInfo 1012 rumors 1011"
    },
    "_hideout_": {
      "place": "remote tavern"
    },
    "_2town_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_deserterfoe_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2town_",
        "log 1010 step 0",
        "place npc _deserter_ at _hideout_",
        "dialog link for person _deserter_",
        "give item _signet_ to _deserterfoe_"
      ]
    },
    {
      "head": "_2town_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_found_ task:",
      "do": [
        "clicked npc _deserter_ say 1013",
        "hide npc _deserter_",
        "create foe _deserterfoe_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _deserterfoe_ saying 1014",
        "log 1015 step 1",
        "stop timer _2town_"
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _qgiver_"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _qgclicked_ and not _dead_",
        "say 1016",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "toting _signet_ and _qgiver_ clicked",
        "give pc _gold_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        One of our own ran off with the chapter's",
        "<ce>        dues and the master's signet. I want him found.",
        "<ce>        It's guild business, so it pays guild rates:",
        "<ce>                _gold_ gold. Will you do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Hunting a guild brother isn't for everyone.",
        "<ce>                      I understand."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        He's going by another name in ___hideout_,",
        "<ce>        but his real name is _deserter_. Ask around",
        "<ce>        town, someone will point you to him. He won't",
        "<ce>        come quietly, so don't try. Bring back the",
        "<ce>        signet. You have =2town_ days before he moves",
        "<ce>                        on again."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        He slipped away again. The signet's gone and",
        "<ce>              so is the money. Damn it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        The signet. Good. I won't ask how it went.",
        "<ce>        Here's your _gold_ gold, and the guild owes you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a new man in ___hideout_ who pays for everything with guild silver.",
        "<--->",
        "The Fighters Guild is looking for one of its own. Something about missing dues."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "They say a guild thief got away clean. Took the master's ring and all."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Fighters Guild settled its own business in ___hideout_. Nobody's talking about how."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The signet's back on the master's hand. Thanks."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We'll be paying for that man's greed all year."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A member of the Fighters Guild ran off with the",
        " dues and the master's signet. He's hiding under",
        " another name in ___hideout_. His real name is",
        " _deserter_. I should ask the townsfolk where",
        " he is, kill him and bring the signet back to",
        " ___qgiver_. I have =2town_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        Somewhere in town. Try asking for him by name."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        He's at _hideout_. Spends guild silver like",
        "<ce>                   it grows on trees."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        \"You're from the guild,\" he says, and his hand",
        "<ce>        drops to his sword. \"I'm not going back.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        The deserter is dead. The signet is on his body."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " The deserter is dead. I need to take the signet",
        " back to the Fighters Guild in ___qgiver_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        No signet, no pay. Go find him."
      ]
    }
  ]
};
