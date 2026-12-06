// Translated from vendor/dfu-quests/Quests/O0A0AL00.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "O0A0AL00",
  "title": "The Qualifying Examination",
  "switch": "quests.thieves",
  "from": "vendor/dfu-quests/Quests/O0A0AL00.txt",
  "sheet": {
    "objectives": [
      {
        "id": "steal",
        "text": "Steal the _clothing_ from _mansion_ in ___mansion_",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "item": "_clothing_"
        },
        "mark": "_mansion_"
      },
      {
        "id": "deliver",
        "text": "Take the _clothing_ to _thiefmember_ at _endbuilding_ in ___endbuilding_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_questdone_"
        },
        "mark": "_endbuilding_"
      }
    ],
    "success": "joined",
    "outcomes": [
      {
        "id": "joined",
        "text": "A wizard is short one _clothing_, the Thieves Guild has one more member, and you are one gold piece richer.",
        "on": {
          "task": "_questdone_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "The Guild's invitation lapsed. You remain a thief they have not approved of.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "ThievesGuild"
  },
  "cast": {
    "_clothing_": {
      "item": "womens_clothing"
    },
    "_letter_": {
      "item": "letter used 1024"
    },
    "_note_": {
      "item": "letter used 1019"
    },
    "_gold_": {
      "item": "gold range 1 to 1"
    },
    "_thiefmember_": {
      "person": "face 88 faction The_Thieves_Guild remote"
    },
    "_npc_": {
      "person": "face 218 group Group_6.0 female remote"
    },
    "_mansion_": {
      "place": "remote house1"
    },
    "_dungeon_": {
      "place": "remote dungeon"
    },
    "_endbuilding_": {
      "place": "remote random"
    },
    "_traveltime_": {
      "clock": "90.00:01 0 flag 1 range 0 1"
    },
    "_F.00_": {
      "foe": "is Mage"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _clothing_ at _mansion_ ",
        "_letter_ used do _readletter_ ",
        "give pc _letter_ notify 1020 ",
        "place npc _thiefmember_ at _endbuilding_"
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
        "toting _clothing_ and _thiefmember_ clicked ",
        "give pc _gold_ ",
        "reveal _dungeon_ readmap",
        "end quest "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "create foe _F.00_ every 3 minutes 3 times with 25% success "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "clicked item _clothing_ say 1018 ",
        "get item _note_ "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "pc at _mansion_ set _S.02_ ",
        "start timer _traveltime_ ",
        "log 1010 step 0 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "injured _F.00_ ",
        "say 1030 "
      ]
    }
  ],
  "messages": [
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                Another initiate. Sometimes I wonder if",
        "<ce>              the guild can hold them all. Ah, I see they",
        "<ce>               sent you after a mage's _clothing_. It's a",
        "<ce>                 popular choice of late. You are now a",
        "<ce>               member of the Thieves Guild. Whenever you",
        "<ce>              enter a town, you will know if there are any",
        "<ce>               guild buildings there. Unfortunately guild",
        "<ce>                  rules say I have to pay you for this",
        "<ce>               worthless piece of trash because you stole",
        "<ce>                    it in the service of the guild.",
        "<ce>                          Here's a gold piece.",
        "<ce>                                    ",
        "<ce>                                    ",
        "<ce>              Oh, I almost forgot. You are also entitled",
        "<ce>             to a dungeon map. Here, let me show you where",
        "<ce>                        ___dungeon_ is on yours."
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
      "id": 1007,
      "as": "RumorsPostsuccess",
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
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " I was handed a note by a beggar.",
        " The Thieves Guild has targeted me for 'unapproved'",
        " criminal activity. I must either join them or become",
        " their enemy."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                      A one-eyed beggar hands you",
        "<ce>                       a letter. \"A woman in gray",
        "<ce>                     paid me to give this to you,\"",
        "<ce>                                he says."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "<ce>                     As you pick up the _clothing_",
        "<ce>                      you hear the soft rustle of",
        "<ce>                        paper. A note is tucked",
        "<ce>                         inside the _clothing_."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>                             _thiefmember_",
        "<ce>                            ___endbuilding_"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "%pcn,",
        "    You are a thief. Do not",
        " try to deny it, you have",
        " been seen in the act. There",
        " is honor among thieves.",
        " Either join the guild or",
        " face the consequences. Steal",
        " the _clothing_ from",
        " _mansion_",
        " in ___mansion_",
        " if you desire to join us.",
        " You have =traveltime_ days."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                  Thief! I'll teach you to steal from",
        "<ce>                   a wizard. It will be a lesson you",
        "<ce>                           won't soon forget!"
      ]
    }
  ]
};
