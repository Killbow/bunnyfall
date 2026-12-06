// Translated from vendor/dfu-quests/Quests/__DEMO14.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO14",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO14.txt",
  "cast": {
    "_someperson_": {
      "person": "face 81 faction The_Thieves_Guild anyInfo 1011"
    },
    "_someitem_": {
      "item": "trinket anyInfo 1012"
    },
    "_tavern_": {
      "place": "local tavern"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for item _someitem_",
        "create npc _someperson_ ",
        "place npc _someperson_ at _tavern_"
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc _someperson_",
        "say 1013",
        "add dialog for item _someitem_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1011,
      "lines": [
        "_someperson_ can be found in _tavern_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "This is a short anyInfo message about item resource..."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "You should ask around for _someitem_..."
      ]
    }
  ]
};
