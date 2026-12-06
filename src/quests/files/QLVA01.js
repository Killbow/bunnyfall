// Translated from src/systems/questlines/quests/QLVA01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "QLVA01",
  "title": "The Elder's Summons",
  "switch": "quests.questlines",
  "from": "src/systems/questlines/quests/QLVA01.txt",
  "sheet": {
    "objectives": [
      {
        "id": "meet",
        "text": "Meet _elder_, an Elder of %vam, at __haven_ in ___haven_ after dark",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "task": "_awake_"
        },
        "mark": "_elder_"
      },
      {
        "id": "kiss",
        "text": "Feed on three people with the Kiss, unseen (Steal mode)",
        "open": {
          "task": "_awake_"
        },
        "done": {
          "task": "_rite_"
        }
      },
      {
        "id": "return",
        "text": "Return to _elder_ at __haven_",
        "open": {
          "task": "_rite_"
        },
        "done": {
          "task": "_done_"
        },
        "mark": "_elder_"
      }
    ],
    "success": "rite",
    "outcomes": [
      {
        "id": "rite",
        "text": "_elder_ awakened your Beast, and you passed the rite of %vam.",
        "on": {
          "task": "_done_"
        },
        "pay": "own"
      },
      {
        "id": "lapsed",
        "text": "_elder_ left before the rite was done. The Beast is awake in you all the same.",
        "on": {
          "all": [
            {
              "ended": true
            },
            {
              "task": "_awake_"
            }
          ]
        },
        "pay": "none"
      },
      {
        "id": "missed",
        "text": "You never met _elder_, who left without you.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1011"
    },
    "_gold_": {
      "item": "gold range 300 to 600"
    },
    "_elder_": {
      "person": "factiontype Vampire_Clan remote anyInfo 1014"
    },
    "_haven_": {
      "place": "remote tavern"
    },
    "_wait_": {
      "clock": "14.00:00 0 flag 1 range 0 1"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "_letter_ used do _readletter_",
        "give pc _letter_ notify 1020",
        "say 1021",
        "place npc _elder_ at _haven_",
        "start timer _wait_"
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "log 1010 step 0"
      ]
    },
    {
      "head": "_night_ task:",
      "do": [
        "vamp night"
      ]
    },
    {
      "head": "_clicked_ task:",
      "do": [
        "clicked npc _elder_"
      ]
    },
    {
      "head": "_awake_ task:",
      "do": [
        "when _clicked_ and _night_",
        "say 1012",
        "vamp awaken",
        "log 1015 step 1",
        "clear _clicked_"
      ]
    },
    {
      "head": "_day_ task:",
      "do": [
        "when _clicked_ and not _night_ and not _awake_",
        "say 1013",
        "clear _clicked_ _day_"
      ]
    },
    {
      "head": "_kissed_ task:",
      "do": [
        "vamp clouded 3"
      ]
    },
    {
      "head": "_rite_ task:",
      "do": [
        "when _awake_ and _kissed_",
        "say 1017",
        "log 1018 step 2"
      ]
    },
    {
      "head": "_notyet_ task:",
      "do": [
        "when _awake_ and _clicked_ and not _rite_",
        "say 1016",
        "clear _clicked_ _notyet_"
      ]
    },
    {
      "head": "_done_ task:",
      "do": [
        "when _rite_ and _clicked_",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_wait_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>          _elder_ has left __haven_. The Elder will",
        "<ce>          not wait on a fledgling forever."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>          \"Three drinks, and not a soul the wiser.",
        "<ce>           %vam will be proud of you.\"",
        "<ce>          _elder_ presses _gold_ gold into your cold hand."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A letter came from _elder_, an Elder of",
        " %vam. I am to come to __haven_ in",
        " ___haven_, after dark, to learn what",
        " my blood is."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%pcn,",
        "",
        "     You have been one of us for some nights now,",
        " and you still feed like a starving dog: a bite in",
        " a brawl, a mouthful in the dark. That is not how",
        " %vam lives.",
        "",
        "     The blood is more than hunger. It carries the",
        " strength of the one it came from. It can be taken",
        " quietly, and forgotten by the one it was taken",
        " from. And the Beast in you can be fed, or it will",
        " feed itself.",
        "",
        "     Come to __haven_ in ___haven_. Come after",
        " dark. I will be waiting, but not forever.",
        "",
        "<ce>                  _elder_, Elder of %vam"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>         \"Good. You came by night, as I asked.\"",
        "<ce>",
        "<ce>         _elder_ takes your wrist, and something in",
        "<ce>         your blood wakes and stretches.",
        "<ce>",
        "<ce>         \"Feel that? That is your Beast. Keep it fed",
        "<ce>          and it sleeps. Starve it, and it will make",
        "<ce>          you a monster in the street.\"",
        "<ce>",
        "<ce>         \"Now look at them the way I do. You see the",
        "<ce>          blood in them? Scholar, warrior, noble...",
        "<ce>          each kind gives its own strength.\"",
        "<ce>",
        "<ce>         \"Walk among them quietly, as a thief walks.",
        "<ce>          Drink from three of them, and give each one",
        "<ce>          the Kiss, so they forget you. Let no one see",
        "<ce>          you do it. Then come back to me.\""
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>         \"Not under this sun, fool. Come back",
        "<ce>          after dark.\""
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_elder_? A pale stranger. Only seems to come out at night.",
        "<--->",
        "That one at __haven_ never orders a drink. Never.",
        "<--->",
        "_elder_ keeps odd hours, even for a traveller."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "%qdt:",
        " _elder_ awakened the Beast in me. To",
        " feed, I go among the living in Steal",
        " mode, at night if I am wise. The Kiss",
        " clouds their memory. I must drink from",
        " three of them with the Kiss, unseen,",
        " and return to __haven_."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>         \"Not yet. Three Kisses, and no one sees.",
        "<ce>          Then come back.\""
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>         The third one forgets you as you walk away.",
        "<ce>         Somewhere in the night, _elder_ knows."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "%qdt:",
        " I have fed three times, unseen, with",
        " the Kiss. _elder_ waits for me at",
        " __haven_ in ___haven_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>         A pale child hands you a letter sealed",
        "<ce>         with dark wax, and is gone."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>         Meet _elder_ at __haven_",
        "<ce>         in ___haven_.",
        "<ce>",
        "<ce>         Go after dark, and speak to them there.",
        "<ce>         Read the letter to note this in your journal."
      ]
    }
  ]
};
