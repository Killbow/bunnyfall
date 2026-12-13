// Translated from vendor/fortsofdaggerfall/FODMQ05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMQ05",
  "title": "The Duke's Daughter - The Gate",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMQ05.txt",
  "cast": {
    "_vocco_": {
      "place": "permanent FodMqVocco"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "reveal _vocco_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_taken_ task:",
      "do": [
        "fort storm at _vocco_",
        "say 1020",
        "say 1021",
        "say 1022",
        "fort main ending karis",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>-"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>-"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>-"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>Lady Karis will not forgive this."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>-"
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " I joined Lady Karis. I must get",
        " into Fort Vocco by day, wait for",
        " night, and raise the portcullis",
        " with the winch on the gatehouse",
        " roof. Her orcs will be waiting."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>Duke Vocco kneels in his own hall,",
        "<ce>breathing hard. Lady Karis sweeps in",
        "<ce>past her orcs. \"Hello, Father.\"",
        "<ce>\"Ashley.\" \"KARIS.\" He sighs.",
        "<ce>\"Karis, then.\""
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>\"You are going to the tower,\" she",
        "<ce>says, \"where you can think about who",
        "<ce>was useless. I'll send up your dinner.",
        "<ce>With a knife and fork.\" She turns to",
        "<ce>you, beaming. \"Fort Karis and Fort",
        "<ce>Vocco, both mine! And you, darling,",
        "<ce>shall have a share of everything.\""
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>\"Every week a purse of my plunder will",
        "<ce>find you, wherever you are. Don't",
        "<ce>spend it on anything ugly.\""
      ]
    }
  ]
};
