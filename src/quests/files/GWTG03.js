// Translated from src/quests/guildwork/GWTG03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWTG03",
  "title": "A Hot Stone",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWTG03.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_ruby_": {
      "item": "ruby"
    },
    "_purse_": {
      "item": "small_sack"
    },
    "_skim_": {
      "item": "gold range 300 to 500"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_fence_": {
      "person": "face 1 group Pawnbroker male"
    },
    "_shop_": {
      "place": "remote pawnshop"
    },
    "_2fence_": {
      "clock": "00:00 0 flag 17 range 0 2"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2fence_",
        "log 1010 step 0",
        "get item _ruby_",
        "place npc _fence_ at _shop_"
      ]
    },
    {
      "head": "_2fence_ task:",
      "do": [
        "say 1003",
        "change repute with _qgiver_ by -5",
        "end quest"
      ]
    },
    {
      "head": "_sold_ task:",
      "do": [
        "toting _ruby_ and _fence_ clicked",
        "stop timer _2fence_",
        "ask 1011 choices 1012 _honest_ 1013 _skimmed_"
      ]
    },
    {
      "head": "_honest_ task:",
      "do": [
        "get item _purse_",
        "log 1014 step 1"
      ]
    },
    {
      "head": "_skimmed_ task:",
      "do": [
        "get item _purse_",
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
        "when _qgclicked_ and not _honest_ and not _skimmed_",
        "say 1017",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_payhonest_ task:",
      "do": [
        "when _qgclicked_ and _honest_",
        "take _purse_ from pc",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_turnin_ task:",
      "do": [
        "when _qgclicked_ and _skimmed_",
        "take _purse_ from pc",
        "pick one of _caught_ _clean_ _clean_"
      ]
    },
    {
      "head": "variable _clean_",
      "do": []
    },
    {
      "head": "_caught_ task:",
      "do": [
        "say 1015",
        "change repute with _qgiver_ by -10",
        "end quest"
      ]
    },
    {
      "head": "_paidskim_ task:",
      "do": [
        "when _clean_",
        "say 1016",
        "give pc _skim_",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>        We lifted a ruby that's too famous to sell here.",
        "<ce>        There's a fence in ___fence_ who can move it.",
        "<ce>        Carry it to him and bring back what he pays.",
        "<ce>              Your cut is _gold_ gold. In?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        Fine. It'll keep under the floor."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Here's the stone. The fence is _fence_, at",
        "<ce>        _shop_ in ___fence_. He'll pay in a sealed",
        "<ce>        purse. Bring the purse back unopened. We count",
        "<ce>        everything, and we know what he pays. You have",
        "<ce>                   =2fence_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        Where's my ruby? You'd better not be wearing it."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Purse is right to the coin. Here's your cut."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "A famous ruby went missing from a noble house. The guard is checking every jeweler in the Bay."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The Thieves Guild is looking for someone. Something about a ruby that never arrived."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "That stolen ruby turned up on a ship bound for Sentinel. Long gone now."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The fence says you've got steady hands."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        We don't forget a lost stone."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Thieves Guild gave me a stolen ruby to sell",
        " to a fence named _fence_ at _shop_ in ___fence_.",
        " I'm to bring back his sealed purse unopened. I",
        " have =2fence_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        _fence_ turns the ruby in the light and smiles.",
        "<ce>        \"Lovely. Here's the guild's purse.\" He lowers",
        "<ce>        his voice. \"Or I could put a little less in it,",
        "<ce>        and a little more in your pocket. They'd never",
        "<ce>                     know. Probably.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        Take the full purse back to the guild."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Take the short purse and the extra coin."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " I have the fence's purse. I should take it back",
        " to the Thieves Guild in ___qgiver_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        Purse is light. You think we can't count?",
        "<ce>        Get out. You'll get nothing from this one, and",
        "<ce>                you'd better not try it again."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        Purse is a bit light. The fence is getting",
        "<ce>        greedy. Not your fault. Here's your cut."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>        Deliver the ruby first."
      ]
    }
  ]
};
