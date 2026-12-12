// Translated from vendor/fortsofdaggerfall/FODMQ01.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMQ01",
  "title": "The Duke's Daughter",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMQ01.txt",
  "cast": {
    "_miniature_": {
      "item": "mark"
    },
    "_questgiver_": {
      "person": "group Questor"
    },
    "_merchant_": {
      "person": "face 1 group Resident1 male remote"
    },
    "_vane_": {
      "person": "face 1 group Resident1 male remote"
    },
    "_tusk_": {
      "place": "permanent FodMqTusk"
    },
    "_inn_": {
      "place": "remote tavern"
    },
    "_ruffian_": {
      "foe": "is Rogue"
    },
    "_thugs_": {
      "foe": "is 2 Thief"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "fort rename _miniature_ as Ashley's Portrait Miniature",
        "fort rename _vane_ as Sergeant Edric Vane",
        "fort rename _ruffian_ as Knuckles Marrow",
        "fort hand _miniature_ to pc",
        "make _miniature_ permanent",
        "reveal _tusk_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_witness_ task:",
      "do": [
        "fort captive _merchant_ at _tusk_ as witness",
        "say 1020",
        "place npc _vane_ at _inn_",
        "fort dress _vane_ as vocco soldier",
        "reveal _inn_",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_vaneclicked_ task:",
      "do": [
        "clicked npc _vane_",
        "say 1030",
        "say 1031",
        "hide npc _vane_",
        "create foe _ruffian_ every 1 minutes 1 times with 100% success",
        "create foe _thugs_ every 1 minutes 1 times with 100% success",
        "log 1012 step 2"
      ]
    },
    {
      "head": "_report_ task:",
      "do": [
        "fort met vocco after _vaneclicked_",
        "say 1040",
        "say 1041",
        "fort begin quest FODMQ02",
        "end quest"
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "<ce>You will have heard. Everyone has.",
        "<ce>My daughter Ashley rode for the city",
        "<ce>of Kambria with her escort, and she",
        "<ce>never arrived. Spoiled, idle, good for",
        "<ce>nothing... and mine. I want her found.",
        "<ce>Bring her home, or bring me proof",
        "<ce>that she is dead. Will you do it?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>Then do not waste my time."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>Take this miniature. It is a good",
        "<ce>likeness: the long blonde braids she",
        "<ce>is so vain about. One of her escort,",
        "<ce>Sergeant Vane, was never found.",
        "<ce>Everyone in Kambria blames the orcs of",
        "<ce>Tuskhold. Start there."
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>Then my daughter is lost."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>Go on, then."
      ]
    },
    {
      "id": 1010,
      "lines": [
        "%qdt:",
        " Duke Vocco of Fort Vocco wants his",
        " daughter Ashley found, alive or",
        " dead. She vanished on the road to",
        " the city of Kambria. Everyone blames",
        " the orcs of Tuskhold."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " A merchant freed from a cage at",
        " Tuskhold saw a soldier in Vocco's",
        " maroon flee the ambush. He drinks",
        " at _inn_ in __inn_."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " Sergeant Vane is dead, knifed over a",
        " debt. Before he died he named the",
        " slaver Bodius Copper-Beard, of Fort",
        " Bodius in Shalgora. I should tell",
        " Duke Vocco."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The merchant clutches the bars.",
        "<ce>\"Orcs? These orcs never touched any",
        "<ce>duke's daughter. They took me for my",
        "<ce>wagon, that's all. But I saw a soldier",
        "<ce>in Vocco's maroon run from the road",
        "<ce>where the lady was taken. He's in",
        "<ce>__inn_ now, drinking himself",
        "<ce>to death at _inn_.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Vane will not meet your eyes.",
        "<ce>\"I ran. Gods forgive me, I ran. They",
        "<ce>had copper braids in their beards -",
        "<ce>Copper-Beard's men, the slaver's. They",
        "<ce>took her west, to his castle in",
        "<ce>Shalgora, and...\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>The door bangs open. A ruffian",
        "<ce>strides in, and before anyone can move",
        "<ce>his knife is in Vane's side. \"Pay day,",
        "<ce>Sergeant.\" He turns to you as Vane",
        "<ce>slides to the floor. \"And who's this?",
        "<ce>Get them, lads!\""
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>\"A slaver? A SLAVER?\" Fire leaps from",
        "<ce>the Duke's fingers and the table",
        "<ce>goes up in flames. Servants run for",
        "<ce>water. He does not move.",
        "<ce>\"Vane is dead? A coward... but mine.\""
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>\"I cannot ride into a slaver's den.",
        "<ce>But I know a noble who once bought a",
        "<ce>nephew back from Bodius and lived. I",
        "<ce>will write you an introduction. Go to",
        "<ce>them first.\""
      ]
    }
  ]
};
