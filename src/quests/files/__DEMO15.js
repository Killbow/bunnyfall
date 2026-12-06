// Translated from vendor/dfu-quests/Quests/__DEMO15.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO15",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO15.txt",
  "cast": {
    "_someperson_": {
      "person": "face 81 faction The_Thieves_Guild anyInfo 1011"
    },
    "_someitem_": {
      "item": "trinket anyInfo 1012"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "dialog link for person _someperson_ item _someitem_",
        "add dialog for person _someperson_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1011,
      "lines": [
        "_someperson_ used to possess _someitem_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "It is said that _someitem_ has magical powers."
      ]
    }
  ]
};
