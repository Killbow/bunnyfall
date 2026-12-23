// Translated from src/quests/guildwork/GWMG05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWMG05",
  "title": "The Echo Lens",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWMG05.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_lens_": {
      "item": "telescope"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_lab_": {
      "place": "remote dungeon"
    },
    "_2lab_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_guardian_": {
      "foe": "is Iron_atronach"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2lab_",
        "reveal _lab_",
        "log 1010 step 0",
        "get item _lens_",
        "pc at _lab_ set _inside_"
      ]
    },
    {
      "head": "variable _inside_",
      "do": []
    },
    {
      "head": "_2lab_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_armed_ task:",
      "do": [
        "when _inside_",
        "_lens_ used do _recorded_"
      ]
    },
    {
      "head": "_recorded_ task:",
      "do": [
        "say 1011",
        "stop timer _2lab_",
        "log 1013 step 1",
        "create foe _guardian_ every 1 minutes 1 times with 100% success"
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
        "when _qgclicked_ and not _recorded_",
        "say 1014",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_pay_ task:",
      "do": [
        "when _qgclicked_ and _recorded_",
        "take _lens_ from pc",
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
        "<ce>        Long before the guild, someone built wards into",
        "<ce>        the walls of __lab_. We want a record of them",
        "<ce>        before they fade. It needs a member who can",
        "<ce>        handle trouble. Pays _gold_ gold. Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        The wards have waited centuries. They can wait",
        "<ce>                   for someone else."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        Take this lens. Go to __lab_, in ____lab_, and",
        "<ce>        use the lens once you're inside. It records",
        "<ce>        what it sees. Something may still guard the",
        "<ce>        place, so be ready. Then bring the lens back.",
        "<ce>                    You have =2lab_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        The wards in __lab_ have faded. Whatever they",
        "<ce>               said, it's gone now. Pity."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        Look at this. Wards from before the Second Era,",
        "<ce>        and you caught every line. Here's _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "The Mages Guild is poking around __lab_ again. Can't leave old things alone.",
        "<--->",
        "They say the walls in __lab_ glow when nobody's looking."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "Whatever was written in __lab_, it's gone. The Mages Guild came too late."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The Mages Guild found something old in __lab_. They're very excited about it."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        The scholars are still reading your record."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        Centuries of work, gone because you were slow."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " The Mages Guild of ___qgiver_ gave me a lens to",
        " record old wards in __lab_, in ____lab_. I need",
        " to go inside and use the lens there, then bring",
        " it back. I have =2lab_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        You raise the lens. Lines of light crawl across",
        "<ce>        the walls, and the lens takes them in. Then the",
        "<ce>        stones grind, and something steps out of them."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " The lens has the wards on record. Something",
        " guarding them woke up. I should get the lens",
        " back to the Mages Guild in ___qgiver_."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        Use the lens inside __lab_ first, then come back."
      ]
    }
  ]
};
