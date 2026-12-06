// Translated from vendor/dfu-quests/Quests/M0B00Y17.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "M0B00Y17",
  "title": "Runaway Pet",
  "switch": "quests.fighters",
  "from": "vendor/dfu-quests/Quests/M0B00Y17.txt",
  "sheet": {
    "objectives": [
      {
        "id": "find",
        "text": "Find the runaway sabretooth in ___mondung_, and ring the bell to calm it",
        "done": {
          "any": [
            {
              "task": "_S.05_"
            },
            {
              "task": "_S.03_"
            }
          ]
        },
        "mark": "_mondung_"
      },
      {
        "id": "bring",
        "text": "Bring the tiger back to _dummy_ in ___dummy_",
        "open": {
          "task": "_S.05_"
        },
        "done": {
          "task": "_pcgetsgold_"
        }
      },
      {
        "id": "apologize",
        "text": "The tiger is dead. Go and tell _dummy_ in ___dummy_.",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.08_"
        }
      },
      {
        "id": "letter",
        "text": "Deliver the letter you found to _love_",
        "optional": true,
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "task": "_S.12_"
        }
      }
    ],
    "success": "tamed",
    "outcomes": [
      {
        "id": "tamed",
        "text": "The tiger came home to its owner, purring.",
        "on": {
          "task": "_pcgetsgold_"
        },
        "pay": "greater"
      },
      {
        "id": "killed",
        "text": "The tiger died, and there was no fee for a dead pet.",
        "on": {
          "task": "_S.03_"
        },
        "pay": "none",
        "failure": true
      },
      {
        "id": "failed",
        "text": "The tiger was never brought home.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "FightersGuild"
  },
  "cast": {
    "_I.00_": {
      "item": "bell"
    },
    "_I.01_": {
      "item": "dead_body"
    },
    "_gold_": {
      "item": "gold"
    },
    "_letter_": {
      "item": "letter used 1060"
    },
    "_magic_": {
      "item": "magic_item"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_victim_": {
      "person": "face 1 group Group_6.0 remote"
    },
    "_love_": {
      "person": "face 1 group Group_7.0 remote"
    },
    "_dummy_": {
      "person": "group Noble local"
    },
    "_mondung_": {
      "place": "remote dungeon6"
    },
    "_newdung_": {
      "place": "remote dungeon"
    },
    "_lovehouse_": {
      "place": "local house2"
    },
    "_qtime_": {
      "clock": "00:00 0 flag 17 range 0 2"
    },
    "_tiger_": {
      "foe": "is Sabretooth_tiger"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "place item _I.01_ at _mondung_ ",
        "dialog link for location _lovehouse_ person _love_ ",
        "start timer _qtime_ ",
        "reveal _mondung_ ",
        "log 1020 step 0 ",
        "get item _I.00_ ",
        "pick one of _S.10_ _S.10_ _S.11_ _S.11_ ",
        "place foe _tiger_ at _mondung_ ",
        "create npc _dummy_ ",
        "have _I.01_ set _deadbody_"
      ]
    },
    {
      "head": "_deadbody_ task:",
      "do": [
        "take _I.01_ from pc"
      ]
    },
    {
      "head": "_qtime_ task:",
      "do": [
        "end quest "
      ]
    },
    {
      "head": "_S.01_ task:",
      "do": [
        "say 1040 "
      ]
    },
    {
      "head": "_S.02_ task:",
      "do": [
        "injured _tiger_ ",
        "_I.00_ used do _S.04_ "
      ]
    },
    {
      "head": "until _S.02_ performed:",
      "do": [
        "_I.00_ used do _S.01_ "
      ]
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "killed 1 _tiger_ ",
        "say 1030 ",
        "log 1022 step 1"
      ]
    },
    {
      "head": "variable _S.04_",
      "do": []
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "when _S.04_ and not _S.03_ ",
        "log 1021 step 1 ",
        "say 1041 ",
        "remove foe _tiger_"
      ]
    },
    {
      "head": "_S.06_ task:",
      "do": [
        "clicked npc _dummy_ "
      ]
    },
    {
      "head": "_pcgetsgold_ task:",
      "do": [
        "when _S.06_ and _S.05_ ",
        "give pc _gold_  ",
        "take _I.00_ from pc",
        "end quest "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "when _S.06_ and _S.03_ ",
        "say 1050 ",
        "unset _S.06_ "
      ]
    },
    {
      "head": "variable _duelist_",
      "do": []
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "_letter_ used do _readletter_ ",
        "place item _letter_ at _mondung_ ",
        "place npc _love_ at _lovehouse_ "
      ]
    },
    {
      "head": "variable _S.11_",
      "do": []
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "toting _letter_ and _love_ clicked ",
        "get item _magic_ ",
        "say 1061 ",
        "make _magic_ permanent "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for location _lovehouse_ person _love_ "
      ]
    },
    {
      "head": "_qgclicked_ task:",
      "do": [
        "clicked npc _questgiver_",
        "say 1003"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>                            %pcn, isn't it?",
        "<ce>                      Just who I was looking for.",
        "<ce>                   We have a rather interesting job,",
        "<ce>                   requiring a bit of brains rather",
        "<ce>                    than brawn. Are you interested?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                  Yeah, you're right, I did say this",
        "<ce>                      job needed brains didn't I?"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>                  Here's the situation. Seems _dummy_",
        "<ce>                has this pet sabertooth tiger -- don't",
        "<ce>                 ask -- and it ran off a few days ago.",
        "<ce>                   %G had it tracked to ___mondung_,",
        "<ce>                but now we need someone to go in there",
        "<ce>                  and bring it out. Alive. The trick",
        "<ce>                 is that it's been trained to respond",
        "<ce>                 to this bell. The tiger should become",
        "<ce>               docile if you ring the bell in its face.",
        "<ce>                  Of course, _dummy_ did say it isn't",
        "<ce>               trained too well -- are you surprised? --",
        "<ce>                so you may have to smack it upside the",
        "<ce>               head once or twice to get its attention.",
        "<ce>                Just don't kill it, OK?  Bring it back",
        "<ce>                  to _dummy_ at __dummy_ in one piece",
        "<ce>                  within =qtime_ days, and %g'll pay",
        "<ce>                      you _gold_ gold. Good luck."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                    Don't look at me. The tiger is",
        "<ce>                       in ___mondung_. Take your",
        "<ce>                      little bell and get going."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                  Oh, =tiger_, darling, you're safe!",
        "<ce>                   Thank you so much for bringing my",
        "<ce>                    baby back home to me. I'm sure",
        "<ce>                    he didn't give you any trouble,",
        "<ce>                   did he? He's just a big kitty cat",
        "<ce>                    at heart, wouldn't hurt a fly.",
        "<ce>                  Here's your _gold_ gold, just like",
        "<ce>                   I promised that nice _questgiver_",
        "<ce>                        at the Fighters Guild."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>     Did you hear that _dummy_'s tiger escaped again?  Killed and",
        "<ce>                      ate three people this time."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>    _dummy_'s tiger seems to have disappeared for good. Thank %god!"
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>     _dummy_ actually hired someone from the Fighters Guild to go",
        "<ce>fetch %g3 pet tiger for %g2. What sap would take a silly job like that?"
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "<ce>                Howdy, %pcf, you old tiger-lover, you!"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>  I can't really think of an easier job than finding a pet tiger, but",
        "<ce>           you managed to screw it up. What do you want now?"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%qdt:",
        " I have been hired by ___questgiver_'s",
        " Fighters Guild to find a pet sabertooth",
        " tiger that has run off into ___mondung_.",
        " Supposedly the tiger is trained to respond",
        " to a bell I was given, but _questgiver_",
        " warned me that it may not really be trained",
        " very well. I am to bring the tiger back",
        " to its owner, _dummy_, at __dummy_",
        " of ___dummy_ within =qtime_ days.",
        " %G'll pay me _gold_ gold."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "%qdt:",
        " I found the tiger in ___mondung_,",
        " and now it seems to like me. It has",
        " started following me, at least. Now",
        " I just have to get it back to _dummy_",
        " in ___dummy_."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%qdt:",
        " I found the tiger in ___mondung_,",
        " but I killed it. The best I can do now",
        " is go to __dummy_ of ___dummy_",
        " and apologize to _dummy_",
        " for the botched job."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                      Oops. You killed the tiger.",
        "<ce>                    I wonder what _dummy_ will say?"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                       You ring the bell loudly,",
        "<ce>                      but it doesn't seem to have",
        "<ce>                              any effect."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                      The tiger's ears perk up at",
        "<ce>                       the sound of the bell. It",
        "<ce>                    shakes its great head from side",
        "<ce>                     to side, and begins emitting",
        "<ce>                      a low growling sound. Is it",
        "<ce>                     purring? The tiger pads over",
        "<ce>                      and rubs against your legs,",
        "<ce>                       nearly knocking you over.",
        "<ce>                                    ",
        "<ce>                    The tiger is now following you."
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                      You horrible horrible %ra!",
        "<ce>                     I can't believe you killed my",
        "<ce>                      poor innocent =tiger_. Just",
        "<ce>                      a sweet lost kitty, and you",
        "<ce>                       just had to slaughter it.",
        "<ce>                       Get out of here at once,",
        "<ce>                      before I have you arrested",
        "<ce>                         for murder. Get out!"
      ]
    },
    {
      "id": 1060,
      "lines": [
        "Dear _love_,",
        " ",
        " I am sorry I can't be with you today",
        " in __lovehouse_, but I wanted to take a",
        " moment to let you know that you are",
        " in my thoughts as always, my sweet.",
        " I am sitting here under a tree, on a",
        " beautiful afternoon that reminds me",
        " of you. Everything reminds me of you,",
        " my darling, the shining sun in the sky,",
        " the chirping birds in the trees, even",
        " the pretty pet tiger walking with its",
        " owner over there. Ha ha! The tiger has",
        " gotten loose, the scamp. It is bounding",
        " over my way. See how its coat gleams in",
        " the sun, like your hair in the firelight.",
        " Its owner is shouting something and ringing",
        " a little bell, but it doesn't listen. Such",
        " a high spirited beast! It seems friendly",
        " enough, here it comes to say hello..."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>                   Yes, what do you want?  Oh...good",
        "<ce>                   gracious, a letter from _victim_!",
        "<ce>                     Why is it stained with blood?",
        "<ce>                    %G's dead?  Dear me. %G always",
        "<ce>                    was so sweet to me, I'm afraid",
        "<ce>                   %g had the delusion that we were",
        "<ce>                   in love. Poor soul, what a tragic",
        "<ce>                    end. I certainly appreciate you",
        "<ce>                    telling me what happened. I'll",
        "<ce>                   make sure %g3 family knows. Here,",
        "<ce>                    why don't you take this _magic_",
        "<ce>                     %g gave me. I certainly don't",
        "<ce>                         have any use for it."
      ]
    }
  ]
};
