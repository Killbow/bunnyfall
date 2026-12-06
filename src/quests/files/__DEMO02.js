// Translated from vendor/dfu-quests/Quests/__DEMO02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO02",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO02.txt",
  "cast": {},
  "stages": [
    {
      "head": "variable hat",
      "do": []
    },
    {
      "head": "variable shades",
      "do": []
    },
    {
      "head": null,
      "do": [
        "setvar hat",
        "setvar shades"
      ]
    },
    {
      "head": "_HatAndShades_ task:",
      "do": [
        "when hat and shades",
        "say 1010"
      ]
    }
  ],
  "messages": [
    {
      "id": 1010,
      "lines": [
        "Wearing hat and shades"
      ]
    }
  ]
};
