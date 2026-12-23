// Translated from src/quests/guildwork/GWMG02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWMG02",
  "title": "The Runaway Apprentice",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWMG02.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_less_": {
      "item": "gold range 60 to 140"
    },
    "_satchel_": {
      "item": "small_sack"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_apprentice_": {
      "person": "face 1 group Resident2 male"
    },
    "_tavern_": {
      "place": "remote tavern"
    },
    "_2tavern_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2tavern_",
        "place npc _apprentice_ at _tavern_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_2tavern_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_talked_ task:",
      "do": [
        "clicked npc _apprentice_",
        "stop timer _2tavern_",
        "ask 1011 choices 1012 _home_ 1013 _letgo_"
      ]
    },
    {
      "head": "_home_ task:",
      "do": [
        "say 1014",
        "get item _satchel_",
        "add _apprentice_ face",
        "hide npc _apprentice_",
        "log 1016 step 1"
      ]
    },
    {
      "head": "_letgo_ task:",
      "do": [
        "say 1015",
        "get item _satchel_",
        "hide npc _apprentice_",
        "log 1017 step 1"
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
        "when _qgclicked_ and not _home_ and not _letgo_",
        "say 1020",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_payhome_ task:",
      "do": [
        "when _qgclicked_ and _home_",
        "drop _apprentice_ face",
        "take _satchel_ from pc",
        "say 1018",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_payletgo_ task:",
      "do": [
        "when _qgclicked_ and _letgo_",
        "take _satchel_ from pc",
        "say 1019",
        "give pc _less_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        One of our apprentices walked out a week ago",
        "<ce>        with a satchel of reagents and no word to",
        "<ce>        anyone. I want him back, or at least the",
        "<ce>        reagents. Pays _gold_ gold. Will you go?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Fine. I'll write to his mother myself."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        His name is _apprentice_. Someone saw him at",
        "<ce>        _tavern_ in ___tavern_. Talk to him. Bring",
        "<ce>        him home if you can, but use your judgment.",
        "<ce>             You have =2tavern_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        He's gone, and the reagents with him. That's",
        "<ce>                    a hard lesson."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          That's settled, then. Here's your pay."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a young mage at _tavern_ who flinches every time the door opens.",
        "<--->",
        "A Mages Guild apprentice ran off. They say he was afraid of his master."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "That runaway apprentice got on a ship and nobody's seen him since."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The runaway apprentice from the Mages Guild turned up again. Seems someone talked sense into him."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        Whatever you said to him, it stuck."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        His mother still writes to me every week."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " An apprentice of the Mages Guild of ___qgiver_",
        " ran off with a satchel of reagents. His name is",
        " _apprentice_ and he was seen at _tavern_ in",
        " ___tavern_. I should talk to him. I have =2tavern_",
        " days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _apprentice_ goes pale when he sees the guild",
        "<ce>        badge. \"I'm not going back,\" he says. \"My",
        "<ce>        master locks me in the cellar when I get a",
        "<ce>        sigil wrong. Three days, last time. I took the",
        "<ce>         reagents because he never paid me a coin.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        Tell him the guild will hear his complaint and",
        "<ce>                   bring him home."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Let him go, and take the reagents back alone."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        \"You'll speak for me? To the guildmaster?\" He",
        "<ce>        lets out a long breath. \"All right. I'll come.\"",
        "<ce>        He hands you the satchel and follows you out."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        He presses the satchel into your hands. \"Tell",
        "<ce>        them I'm sorry. And thank you.\" By morning",
        "<ce>                  he's gone from town."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "%qdt:",
        " _apprentice_ agreed to come home. I should take",
        " him back to the Mages Guild in ___qgiver_."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " I let _apprentice_ go. I should take the reagents",
        " back to the Mages Guild in ___qgiver_."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>        You brought him home. I'll look into his",
        "<ce>        master myself. Locking a boy in a cellar is not",
        "<ce>                 how this guild teaches."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>        Only the reagents? Well. He made his choice, and",
        "<ce>        so did you. You'll get less for it, though."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>        Find _apprentice_ first. He was seen at",
        "<ce>              _tavern_ in ___tavern_."
      ]
    }
  ]
};
