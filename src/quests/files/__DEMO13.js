// Translated from vendor/dfu-quests/Quests/__DEMO13.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO13",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO13.txt",
  "cast": {
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_monster_": {
      "foe": "is Harpy"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "say 1040",
        "log 1030 step 0",
        "teleport pc to _mondung_",
        "pc at _mondung_ set _S.04_"
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "create foe _monster_ every 8 minutes 10 times with 100% success "
      ]
    },
    {
      "head": "_mondead_ task:",
      "do": [
        "killed 5 _monster_ saying 1020",
        "remove log step 0"
      ]
    }
  ],
  "messages": [
    {
      "id": 1020,
      "lines": [
        "<ce>That's five of the beasts. Time to escape this place."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " I have been drugged and imprisoned inside a dungeon",
        " somewhere. Harpies are circling, but damned if I'm",
        " going to be their dinner. I plan on killing at least",
        " five of them before escaping this place and tracking",
        " down who left me here to die."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>Your head spins after drinking from the cup.",
        "<ce>You realise too late that you've been drugged!",
        "<ce>Some time later, you awaken entombed to dark place.",
        "<ce>You can hear screeching nearby."
      ]
    }
  ]
};
