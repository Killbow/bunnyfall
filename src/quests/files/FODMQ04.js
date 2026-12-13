// Translated from vendor/fortsofdaggerfall/FODMQ04.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMQ04",
  "title": "The Duke's Daughter - The Bridge",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMQ04.txt",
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
      "head": "_warned_ task:",
      "do": [
        "fort met vocco",
        "say 1020",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_won_ task:",
      "do": [
        "fort siege at _vocco_ after _warned_",
        "say 1030",
        "say 1031",
        "say 1032",
        "fort reward sword of vocco",
        "fort main ending vocco",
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
        "<ce>Fort Vocco has fallen."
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
        " I refused Lady Karis. She is coming",
        " for Fort Vocco with her warband. I",
        " must warn the Duke."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " Karis's warband will come up the",
        " bridge to Fort Vocco's gate. The",
        " Marshal of Kambria and the Duke's",
        " soldiers will hold it with me."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>\"Ashley is alive.\" The Duke closes his",
        "<ce>eyes. \"Alive, and leading orcs against",
        "<ce>me. Of course she is.\" He stands.",
        "<ce>\"Then we hold the bridge. Ring the",
        "<ce>bell! Send for the Marshal!\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Karis sits in the dust of the bridge,",
        "<ce>sulking magnificently. \"This is all",
        "<ce>your fault,\" she tells you. \"And",
        "<ce>yours,\" she tells her father."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>The Duke looks at her for a long time.",
        "<ce>\"Your hair,\" he says at last.",
        "<ce>\"I cut it. I'm Karis now.\"",
        "<ce>\"It suits you.\" He offers her his",
        "<ce>hand. She glares at it, and takes it."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "<ce>\"You will stay here, and learn to run",
        "<ce>this fort properly. Ledgers. Lessons.",
        "<ce>No orcs.\" Karis groans. The Duke turns",
        "<ce>to you and draws his own blade.",
        "<ce>\"The Sword of Vocco. It was my son's.",
        "<ce>You have earned it.\""
      ]
    }
  ]
};
