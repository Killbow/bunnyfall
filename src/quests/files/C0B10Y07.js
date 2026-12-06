// Translated from vendor/dfu-quests/Quests/C0B10Y07.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "C0B10Y07",
  "title": "A Delivery",
  "switch": "quests.temples",
  "from": "vendor/dfu-quests/Quests/C0B10Y07.txt",
  "sheet": {
    "objectives": [
      {
        "id": "deliver",
        "text": "Deliver the _religitem_ to _priest_ in __priest_ in ___priest_. A rival temple may send thugs.",
        "done": {
          "task": "_questdone_"
        }
      }
    ],
    "outcomes": [
      {
        "id": "done",
        "text": "The _religitem_ reached _priest_, and the temple fee is yours.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The _religitem_ never reached _priest_ in time.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "HolyOrders"
  },
  "cast": {
    "_religitem_": {
      "item": "religious"
    },
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_priest_": {
      "person": "group Group_5.0 remote"
    },
    "_enemy_": {
      "person": "face 176 group Local_4.0 remote"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 1 range 1 2"
    },
    "_thief_": {
      "foe": "is Thief"
    },
    "_spellsword_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "create foe _thief_ every 12 minutes 2 times with 5% success ",
        "create foe _spellsword_ every 12 minutes 2 times with 5% success ",
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "get item _religitem_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "toting _religitem_ and _priest_ clicked ",
        "give pc _gold_ ",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _thief_ saying 1011 ",
        "injured _spellsword_ saying 1011 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                       Blessings upon you, %pcn.",
        "<ce>                       __qgiver_ needs you to run",
        "<ce>                         an errand for us. This",
        "<ce>                          _religitem_ needs to",
        "<ce>                       be delivered to ___priest_",
        "<ce>                     within =traveltime_ days. You",
        "<ce>                       will receive a temple fee",
        "<ce>                       of _gold_ gold pieces. Can",
        "<ce>                           you do it for us?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                      Sigh. I shall have to find",
        "<ce>                       some other temple servant",
        "<ce>                         to perform this task."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                       Here is the _religitem_.",
        "<ce>                          Take it to _priest_",
        "<ce>                      of __priest_ in ___priest_.",
        "<ce>                     Oh, I almost forgot to mention",
        "<ce>                        that a rival temple may",
        "<ce>                      send out thugs to stop you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                         %god's favor upon you",
        "<ce>                         %pcn. This _religitem_",
        "<ce>                        is sorely needed here. I",
        "<ce>                       understand that you are to",
        "<ce>                        be given a temple fee of",
        "<ce>                          _gold_ gold pieces."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "I got a boil the other day ... but it healed.",
        "<--->",
        "I just had a three hour conversation about the weather.",
        "<--->",
        "The weather is pretty usual for this time of year.",
        "<--->",
        "It seems a trifle coolish in %cn for this time of year.",
        "<--->",
        "It sure is a lot warmer today than this time last year.",
        "<--->",
        "My great aunt is going to a specialist across the Bay.",
        "<--->",
        "It's always funny what time it gets dark around here.",
        "<--->",
        "We should erect a war statue around here.",
        "<--->",
        "The kids these days with their magic. %oth, I don't know.",
        "<--->",
        "I had the weirdest dream last night.",
        "<--->",
        "I heard a great joke. %jok",
        "<--->",
        "%jok Actually, that's a joke.",
        "<--->",
        "%jok Can you explain that to me?",
        "<--->",
        "The legal system in %reg has its good points and bad ones."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "__qgiver_ has been cursing the name %pcn."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "_priest_ seems pleased with %g3 gift from __qgiver_."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "_priest_ sends %g3 regards, %pcf. What can I do for you?"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "_priest_ would never forgive me if I spoke with you."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of __qgiver_ has given me",
        " a charge to deliver the _religitem_",
        " to _priest_ in __priest_ in",
        " ___priest_. It must be there",
        " within =traveltime_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                         That _religitem_ will",
        "<ce>                      never make it to __priest_.",
        "<ce>                        Instead, I shall deliver",
        "<ce>                            them your head!"
      ]
    }
  ]
};
