// Translated from vendor/dfu-quests/Quests/__DEMO04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO04",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO04.txt",
  "cast": {
    "_2dagger_": {
      "clock": "6.22:40 0 flag 1 range 0 1"
    },
    "_dirtypit_": {
      "place": "remote tavern"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "say 1040"
      ]
    }
  ],
  "messages": [
    {
      "id": 1010,
      "lines": [
        "<ce>             A redfaced courier startles you with a cry of",
        "<ce>                   \"Letter for %pcn! Hey that must be",
        "<ce>                 you. Here, take this. Gotta go. Other",
        "<ce>                         deliveries to be made."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>              Ah, thank you for responding to my letter,",
        "<ce>                     %pcf. I am Lady Brisienna. Let",
        "<ce>              me bring you to date on affairs. The spectre",
        "<ce>                 of King Lysandus haunts the streets of",
        "<ce>               Daggerfall at night. Trying to communicate",
        "<ce>                with him is futile. He will occasionally",
        "<ce>               moan the word \"Vengeance,\" but that is the",
        "<ce>                only coherent word I have ever heard him",
        "<ce>              utter. If you are ever in Daggerfall, do not",
        "<ce>              wander the city at night. You are certain to",
        "<ce>                  be attacked by his legion of ghosts."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " I met with Lady Brisienna in a tavern room. She",
        " told me that the three major powers of the Iliac",
        " bay are Daggerfall, Wayrest, and Sentinel. If I",
        " am to investigate the mystery of Lysandus' ghost,",
        " I should start by speaking with the royal families",
        " of these fiefdoms."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "Lady Brisienna has taken up lodging at _dirtypit_ in __dirtypit_."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                       I'll give you a hint %ra.",
        "<ce>                    If you want to succeed in magic,",
        "<ce>                         join the mages guild."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                  A small tip for you. Put your money",
        "<ce>                  in the bank of %reg. Have them give",
        "<ce>                   you letters of credit. They hardly",
        "<ce>                             weigh a thing."
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>           For this tutorial to continue, you should go to a",
        "<ce>           large city, such as the city of Daggerfall. We'll",
        "<ce>           pick up the lessons again in =2dagger_ days. This",
        "<ce>              should give you plenty of time to get there."
      ]
    }
  ]
};
