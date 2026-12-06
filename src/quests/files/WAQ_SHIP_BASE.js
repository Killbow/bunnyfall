// Translated from vendor/warm-ashes-ships/Quests/WAQ_SHIP_BASE.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "WAQ_SHIP_BASE",
  "title": "",
  "switch": "quests.mods",
  "from": "vendor/warm-ashes-ships/Quests/WAQ_SHIP_BASE.txt",
  "cast": {},
  "stages": [
    {
      "head": null,
      "do": [
        "start task _askplayer_"
      ]
    },
    {
      "head": "_askplayer_ task:  ",
      "do": [
        "worldupdate block SHIPAA00.RMB at 1 in region 31 variant NoVariant",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>           "
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>           "
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                     "
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce> "
      ]
    }
  ]
};
