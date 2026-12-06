// Translated from vendor/dfu-quests/Quests/__DEMO08.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "__DEMO08",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/__DEMO08.txt",
  "cast": {
    "_gold_": {
      "item": "gold"
    },
    "_villager_": {
      "person": "face 8 group Shopkeeper"
    },
    "_mondung_": {
      "place": "permanent PirateerHold1"
    },
    "_store_": {
      "place": "remote generalstore"
    },
    "_giant_": {
      "foe": "is Giant"
    },
    "_F.01_": {
      "foe": "is Giant"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "log 1020 step 0 ",
        "start task _victim_",
        "place foe _giant_ at _mondung_ "
      ]
    },
    {
      "head": "_victim_ task:",
      "do": [
        "place npc _villager_ at _mondung_ "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "hide npc _villager_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "clicked npc _villager_ ",
        "prompt 1040 yes yes no _no_ "
      ]
    },
    {
      "head": "yes task:",
      "do": [
        "pc at _store_ set _S.13_ ",
        "log 1021 step 1 ",
        "hide npc _villager_ ",
        "say 1041 ",
        "add _villager_ face"
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "say 1043 "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "say 1044 ",
        "drop _villager_ face ",
        "place npc _villager_ at _store_ "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "when yes and not _S.13_"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>               Howdy, %pcf.  If you got a few days free,",
        "<ce>             a job just came in for some giant-killin', and",
        "<ce>                     I thought of you.  Interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Too busy, eh?  When I was your age,",
        "<ce>                  I was never too busy to off a giant",
        "<ce>                  or two.  Kids these days, I tell ya."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                Right.  Seems there's this giant, moved",
        "<ce>                   into ___mondung_ a while back and",
        "<ce>                has been having a fine old time feastin'",
        "<ce>                  on _dummy_'s sheep in the area.  Ate",
        "<ce>               a few of the local villagers too, I guess,",
        "<ce>                but old _dummy_ don't seem so concerned",
        "<ce>             about that.  At any rate, %g wants this giant",
        "<ce>           taken care of within =qtime_ days, and %g's payin'",
        "<ce>                 _gold_ gold for it.  See ya in a bit."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                  What, the giant died of overeating?",
        "<ce>                 Get going, %pcf.  You got a job to do."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Hail the giant-killer!  I knew you",
        "<ce>                     was the right one for the job.",
        "<ce>                        Here's the _gold_ gold."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce> A giant in ___mondung_ is terrorizing the locals, but _dummy_ doesn't",
        "<ce>                             seem to care.",
        "                                     <--->",
        "<ce> That giant in ___mondung_ carried off another villager the other day."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce> I'm glad that giant finally moved out of ___mondung_.  I guess it got",
        "<ce>       bored with it's bland diet of villager night after night."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>      Thank %god _dummy_ finally sent someone to kill that giant",
        "<ce>     in ___mondung_.  It must have killed one of %g precious sheep."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                 It's my old friend Giant-Killer %pcf!"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                In my day, you could get kicked out of",
        "<ce>                the Fighter's Guild if you couldn't kill",
        "<ce>                a simple giant.  Times change, I guess."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " _questgiver_ of the Fighter's Guild",
        " of ___questgiver_ has hired me to",
        " kill a giant in ___mondung_.",
        " I am to report back within =qtime_ days",
        " for my reward of _gold_ gold."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I rescued a merchant the giant was",
        " apparently saving for a snack.",
        " _villager_ asked me to take %g2",
        " to _store_ in __store_."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                  The giant roars in pain.  You hear",
        "<ce>                  the sound of heavy footsteps coming",
        "<ce>                    towards you.  Perhaps the giant",
        "<ce>                invited a few friends over for dinner..."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                    Thank %god you're here!  I was",
        "<ce>                     on my way to market yesterday",
        "<ce>                  when the giant carried me off along",
        "<ce>                    with four other merchants I was",
        "<ce>                 travelling with.  It already ate them,",
        "<ce>                  I guess it was saving me for later.",
        "<ce>                Will you please help me get out of this",
        "<ce>               place?  I'll never make it out on my own."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>             You're a true hero.  Let me introduce myself:",
        "<ce>                      _villager_ of ___villager_.",
        "<ce>                     I was on my way to _store_ in",
        "<ce>                    __store_.  If you could drop me",
        "<ce>              off there, I would be forever in your debt."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                  I appreciate your help, but I think",
        "<ce>                    I can find my own way from here."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "<ce>                       You are truly heartless."
      ]
    },
    {
      "id": 1044,
      "lines": [
        "<ce>                   I've enjoyed your company, %pcf.",
        "<ce>               You saved my life, and I won't forget it."
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>                   Hey, here's a map to ___newdung_",
        "<ce>                    one of the other chaps found the",
        "<ce>                  other day.  If I was a couple years",
        "<ce>                   younger, we could tear through it",
        "<ce>                   together, just like the old days."
      ]
    }
  ]
};
