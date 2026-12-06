// Translated from vendor/dfu-quests/Quests/A0C10Y05.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "A0C10Y05",
  "title": "The Matchmaker",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/A0C10Y05.txt",
  "sheet": {
    "objectives": [
      {
        "id": "fetch",
        "text": "Escort _qgiver_ to _betrothedhome_ in __betrothedhome_ to fetch _betrothed_",
        "done": {
          "task": "_S.01_"
        },
        "mark": "_betrothedhome_"
      },
      {
        "id": "wed",
        "text": "See the couple safely to _priest_ at _temple_ in __temple_",
        "open": {
          "task": "_S.01_"
        },
        "done": {
          "task": "_success_"
        },
        "mark": "_temple_"
      }
    ],
    "success": "wed",
    "outcomes": [
      {
        "id": "wed",
        "text": "_qgiver_ and _betrothed_ are wed, out of _ruler_'s reach for good.",
        "on": {
          "task": "_success_"
        },
        "pay": "standard"
      },
      {
        "id": "failed",
        "text": "_betrothed_ was forced to wed _ruler_.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Commoners"
  },
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_betrothed_": {
      "person": "face 1 group Group_7.0 remote"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_priest_": {
      "person": "face 201 factiontype Temple remote"
    },
    "_ruler_": {
      "person": "factiontype Province remote"
    },
    "_betrothedhome_": {
      "place": "remote house2"
    },
    "_temple_": {
      "place": "remote temple"
    },
    "_traveltime_": {
      "clock": "00:00 0 flag 1 range 0 5"
    },
    "_F.00_": {
      "foe": "is 3 Burglar"
    },
    "_F.01_": {
      "foe": "is 2 Warrior"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _traveltime_ ",
        "log 1010 step 0 ",
        "pc at _temple_ set _S.03_ saying 1015 ",
        "pc at _betrothedhome_ set _S.02_ saying 1014 ",
        "hide npc _qgiver_ ",
        "add _qgiver_ face ",
        "place npc _betrothed_ at _betrothedhome_ ",
        "place npc _priest_ at _temple_ "
      ]
    },
    {
      "head": "_traveltime_ task:",
      "do": [
        "restore _qgiver_ ",
        "say 1020 ",
        "drop _betrothed_ face ",
        "drop _qgiver_ face ",
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "clicked npc _betrothed_ say 1011 ",
        "hide npc _betrothed_ ",
        "add _betrothed_ face "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "create foe _F.00_ every 1 minutes 1 times with 15% success "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "create foe _F.01_ every 2 minutes 1 times with 50% success "
      ]
    },
    {
      "head": "_dummy_ task:",
      "do": [
        "injured _F.01_ saying 1012 ",
        "injured _F.00_ saying 1013 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "clicked npc _priest_"
      ]
    },
    {
      "head": "_success_ task:",
      "do": [
        "when _S.01_ and _S.05_",
        "give pc _gold_ ",
        "drop _qgiver_ face ",
        "drop _betrothed_ face ",
        "change repute with _ruler_ by -20 ",
        "place npc _qgiver_ at _temple_ ",
        "place npc _betrothed_ at _temple_ "
      ]
    },
    {
      "head": "_clearclick_ task:",
      "do": [
        "when not _S.01_ and _S.05_ ",
        "clear _S.05_ _clearclick_ "
      ]
    },
    {
      "head": "_questdone_ task:",
      "do": [
        "when _success_ and not _S.03_",
        "restore _qgiver_ ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                    I am betrothed to _betrothed_.",
        "<ce>                  My great misfortune is that _ruler_",
        "<ce>                    has other plans for _betrothed_.",
        "<ce>                My only hope is to get %g2 to the temple",
        "<ce>               and complete the marriage ceremony before",
        "<ce>                  _ruler_ catches us. Will you protect",
        "<ce>                   me while I get my betrothed to the",
        "<ce>               temple? I can pay you _gold_ gold pieces.",
        "                                     <--->",
        "<ce>                    In __betrothedhome_, my darling",
        "<ce>                    _betrothed_ awaits me, tormented",
        "<ce>                  by the tyranny of the cruel _ruler_.",
        "<ce>                    I cannot sleep while _betrothed_",
        "<ce>                is so imprisoned, but I fear the agents",
        "<ce>                    of _ruler_, who work to keep us",
        "<ce>                     apart. Will you go with me to",
        "<ce>                    __betrothedhome_ and protect me?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Alas, I shall have to find another",
        "<ce>                     guardian to protect my beloved",
        "<ce>                        _betrothed_ from _ruler_"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                     My gratitude will be endless,",
        "<ce>                     %pcn. Quickly, let us away to",
        "<ce>                      get _betrothed_. We can find",
        "<ce>                         %g2 at _betrothedhome_",
        "<ce>                          in __betrothedhome_."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                   %pcf, we are indebted to you. Now",
        "<ce>                     that the ceremony is underway,",
        "<ce>                    _ruler_ cannot prevent it. Here",
        "<ce>               are the _gold_ gold pieces I promised you."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>                    _ruler_ must be trying to build",
        "<ce>               a harem. I hear %g just sent %g3 guardsmen",
        "<ce>                      out to pick up _betrothed_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>                    I hear that _betrothed_ joined",
        "<ce>                  _ruler_'s harem. Not much difference",
        "<ce>               between that and kidnapping if you ask me."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>                     _qgiver_ and _betrothed_ just",
        "<ce>                got married. Isn't that wonderful news?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 _betrothed_ and I thank you. Without",
        "<ce>                your help, %g would have been forced to",
        "<ce>                             marry _ruler_."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                  I have lost my _betrothed_ forever!",
        "<ce>                   %G has been forced to wed _ruler_.",
        "<ce>                 And you want me to help you? Get out!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_ of ___qgiver_",
        " asked me to escort %g2 to",
        " __betrothedhome_ to find",
        " _betrothed_. _qgiver_",
        " is betrothed to _betrothed_,",
        " but _ruler_ wants to",
        " kill _qgiver_ to prevent",
        " the marriage. They are to",
        " be wed at _temple_",
        " in __temple_."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>                      Ah, my beloved _betrothed_!",
        "<ce>                           %pcn has agreed to",
        "<ce>                        protect us from _ruler_.",
        "<ce>                          Quickly, %pcn, take",
        "<ce>                             us to _temple_",
        "<ce>                             at __temple_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                       We are under orders from",
        "<ce>                           _ruler_ to prevent",
        "<ce>                     this marriage. If _betrothed_",
        "<ce>                       comes with us now, nobody",
        "<ce>                             will get hurt."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                           So, _qgiver_, you",
        "<ce>                       have hired some puny runt",
        "<ce>                        to protect you. _ruler_",
        "<ce>                       will not be happy that you",
        "<ce>                        resisted him. Step aside",
        "<ce>                      and let us take _betrothed_.",
        "<ce>                       It can only get worse for",
        "<ce>                                  you."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>                           _qgiver_ whispers",
        "<ce>                         excitedly, \"Yes!  This",
        "<ce>                      is the place where _ruler_'s",
        "<ce>                     thugs are holding my beloved.",
        "<ce>                            We must hurry!\""
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                             \"%oth,\" cries",
        "<ce>                           _qgiver_, \"here is",
        "<ce>                         _temple_!  Now we just",
        "<ce>                         need _priest_ to marry",
        "<ce>                        us and _betrothed_ will",
        "<ce>                          be out of _ruler_'s",
        "<ce>                            reach for good!\""
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                     _qgiver_ shakes %g2 head with",
        "<ce>                  disgust. \"I'll have to try to save",
        "<ce>                      _betrothed_ myself, I guess.",
        "<ce>                        You let me down, %pcf.\""
      ]
    }
  ]
};
