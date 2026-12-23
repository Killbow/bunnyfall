// Translated from src/quests/guildwork/GWMG03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWMG03",
  "title": "Watchers in the Street",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWMG03.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_mage_": {
      "person": "face 1 group Spellcaster female"
    },
    "_house_": {
      "place": "local house3"
    },
    "_limit_": {
      "clock": "7.00:00 0 flag 1 range 0 1"
    },
    "_wait_": {
      "clock": "00:05 00:10"
    },
    "_slayer_": {
      "foe": "is Nightblade"
    },
    "_blades_": {
      "foe": "is 2 Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _limit_",
        "log 1010 step 0",
        "place npc _mage_ at _house_"
      ]
    },
    {
      "head": "_limit_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_met_ task:",
      "do": [
        "clicked npc _mage_ say 1011",
        "stop timer _limit_",
        "start timer _wait_"
      ]
    },
    {
      "head": "_wait_ task:",
      "do": [
        "say 1012",
        "create foe _slayer_ every 1 minutes 1 times with 100% success",
        "create foe _blades_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_slayerdead_ task:",
      "do": [
        "killed 1 _slayer_"
      ]
    },
    {
      "head": "_bladesdead_ task:",
      "do": [
        "killed 2 _blades_"
      ]
    },
    {
      "head": "_safe_ task:",
      "do": [
        "when _slayerdead_ and _bladesdead_",
        "say 1013",
        "log 1014 step 1"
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
        "when _qgclicked_ and not _safe_",
        "say 1015",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _safe_",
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
        "<ce>        One of our members works from her home here",
        "<ce>        in town. Twice this week she's seen the same",
        "<ce>        faces outside her door. Mageslayers, she",
        "<ce>        thinks. I'd pay _gold_ gold to have someone",
        "<ce>              stand with her. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        I hope she's wrong about them, then."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        She's _mage_, at _house_. Go there and stay",
        "<ce>        with her. If they're Mageslayers, they'll come",
        "<ce>        once they see she has company. You have",
        "<ce>                   =limit_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        _mage_ left town in the night. She won't trust",
        "<ce>                    us with her life again."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Three of them? And all dead. _mage_ says you",
        "<ce>        didn't flinch once. Here's your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There are strangers in grey loitering on _house_'s street. They don't buy anything.",
        "<--->",
        "Mageslayers, someone said. Hunters of mages. I thought they were a story."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That mage who lived at _house_ is gone. Packed in the night, they say."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "Three bodies in grey cloaks turned up outside _house_. The guard aren't asking questions."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        _mage_ is still here, and still working. Thank",
        "<ce>                        you."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We lost a good mage because nobody stood by her."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Mages Guild of ___qgiver_ wants me to guard",
        " _mage_ at _house_ in town. She thinks",
        " Mageslayers are watching her. I should go to her",
        " house and wait. I have =limit_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _mage_ lets you in and bars the door. \"They",
        "<ce>        were across the street an hour ago,\" she says.",
        "<ce>                   \"Watch the door.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        The door bursts open. Three of them, in grey",
        "<ce>                cloaks, blades already out."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        The last one falls. _mage_ lets out a breath.",
        "<ce>        \"Tell the guild I'm staying,\" she says. \"Let",
        "<ce>                  them try again.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " I killed the Mageslayers who came for _mage_. I",
        " should report to the Mages Guild in ___qgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        _mage_ still needs you. Go to _house_."
      ]
    }
  ]
};
