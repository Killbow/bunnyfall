// Translated from src/quests/guildwork/GWKO03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "GWKO03",
  "title": "The Fallen Knight",
  "switch": "quests.guildwork",
  "from": "src/quests/guildwork/GWKO03.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_qgiver_": {
      "person": "group Questor"
    },
    "_ruin_": {
      "place": "remote dungeon11"
    },
    "_2ruin_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_hurt_": {
      "clock": "00:03 00:04"
    },
    "_fallen_": {
      "foe": "is Knight"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "start timer _2ruin_",
        "reveal _ruin_",
        "log 1010 step 0",
        "place foe _fallen_ at _ruin_"
      ]
    },
    {
      "head": "_2ruin_ task:",
      "do": [
        "say 1003",
        "end quest"
      ]
    },
    {
      "head": "_yields_ task:",
      "do": [
        "injured _fallen_",
        "start timer _hurt_"
      ]
    },
    {
      "head": "_hurt_ task:",
      "do": [
        "restrain foe _fallen_"
      ]
    },
    {
      "head": "_askyield_ task:",
      "do": [
        "when _hurt_ and not _dead_",
        "ask 1011 choices 1012 _mercy_ 1013 _justice_"
      ]
    },
    {
      "head": "_mercy_ task:",
      "do": [
        "say 1014",
        "remove foe _fallen_",
        "stop timer _2ruin_",
        "log 1017 step 1"
      ]
    },
    {
      "head": "_justice_ task:",
      "do": [
        "say 1015",
        "unrestrain foe _fallen_"
      ]
    },
    {
      "head": "_dead_ task:",
      "do": [
        "killed 1 _fallen_ saying 1016",
        "stop timer _2ruin_",
        "log 1018 step 1"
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
        "when _qgclicked_ and not _mercy_ and not _dead_",
        "say 1021",
        "clear _qgclicked_ _notyet_"
      ]
    },
    {
      "head": "_paymercy_ task:",
      "do": [
        "when _qgclicked_ and _mercy_",
        "say 1019",
        "change repute with _qgiver_ by +5",
        "give pc _gold_",
        "end quest"
      ]
    },
    {
      "head": "_payjustice_ task:",
      "do": [
        "when _qgclicked_ and _dead_",
        "say 1020",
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
        "<ce>        A knight of this Order broke his vows. He robs",
        "<ce>        travelers now, from a ruin in ____ruin_. He",
        "<ce>        was my friend once. Someone has to end it. The",
        "<ce>             Order will pay _gold_ gold. Will you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>        I'd hoped it would be you. Never mind."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>        He's in __ruin_, in ____ruin_. He's still a",
        "<ce>        fine swordsman, so be careful. If he yields,",
        "<ce>        the choice is yours. Our vows allow mercy. They",
        "<ce>        also allow justice. You have =2ruin_ days."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>        He's moved on and he's still robbing people in",
        "<ce>                    our colors."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>        It's done, then. Here's your _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "There's a robber in knight's armor out by __ruin_. He takes their purses and bows."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "The knight-robber is still at it. The Order should be ashamed."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "The knight who turned robber is done with it, they say. One way or another."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>        You did right, whatever you chose."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>        He's still out there wearing our colors."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " A knight of the Order in ___qgiver_ broke his",
        " vows and robs travelers from __ruin_, in",
        " ____ruin_. I'm to stop him. If he yields, I can",
        " spare him or not. I have =2ruin_ days."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "<ce>        He staggers back and lowers his sword. \"Enough.",
        "<ce>        I yield. Take me back. I'll answer for what I've",
        "<ce>                       done.\""
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>        Accept his surrender. He'll answer to the Order."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>        Refuse it. Some vows can't be mended."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>        He bows his head and walks out ahead of you,",
        "<ce>        toward the Order and whatever waits for him there."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>        \"So be it,\" he says, and raises his sword again."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "<ce>        The fallen knight is dead."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "%qdt:",
        " The fallen knight has surrendered and is going",
        " back to the Order. I should report to ___qgiver_."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "%qdt:",
        " The fallen knight is dead. I should report to the",
        " Order in ___qgiver_."
      ]
    },
    {
      "id": 1019,
      "lines": [
        "<ce>        He surrendered? Then he'll stand trial, and I'll",
        "<ce>        speak for him. Thank you for giving him that."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>        He's dead, then. Better by your sword than a",
        "<ce>              hangman's rope. Thank you."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>        He's still out there."
      ]
    }
  ]
};
