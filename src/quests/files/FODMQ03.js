// Translated from vendor/fortsofdaggerfall/FODMQ03.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMQ03",
  "title": "The Duke's Daughter",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMQ03.txt",
  "cast": {
    "_grusha_": {
      "person": "face 1 group Resident1 female remote"
    },
    "_oldorc_": {
      "person": "face 1 group Resident1 male remote"
    },
    "_inn_": {
      "place": "remote tavern"
    },
    "_ringmere_": {
      "place": "permanent FodMqRingmere"
    },
    "_karis_": {
      "place": "permanent FodMqKaris"
    },
    "_korcs_": {
      "foe": "is 3 Orc"
    },
    "_order_": {
      "item": "letter used 1040"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "fort rename _grusha_ as Old Grusha",
        "fort rename _oldorc_ as Old Ugrak",
        "fort rename _order_ as Karis's Order",
        "place npc _grusha_ at _inn_",
        "reveal _inn_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_lockettold_ task:",
      "do": [
        "fort met vocco holding locket until _karismet_",
        "say 1020",
        "say 1021"
      ]
    },
    {
      "head": "_grushaclicked_ task:",
      "do": [
        "clicked npc _grusha_",
        "say 1030",
        "say 1031",
        "hide npc _grusha_",
        "give item _order_ to _korcs_",
        "create foe _korcs_ every 1 minutes 1 times with 100% success"
      ]
    },
    {
      "head": "_ambush_ task:",
      "do": [
        "killed 3 _korcs_",
        "say 1040",
        "reveal _ringmere_",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_ringcalm_ task:",
      "do": [
        "when _ambush_",
        "fort truce at _ringmere_",
        "fort figure _oldorc_ at _ringmere_ as orc"
      ]
    },
    {
      "head": "_tale_ task:",
      "do": [
        "fort met _oldorc_ at _ringmere_ after _ambush_",
        "say 1050",
        "say 1051",
        "say 1052",
        "reveal _karis_",
        "log 1012 step 2"
      ]
    },
    {
      "head": "_karismet_ task:",
      "do": [
        "fort met karis after _tale_",
        "say 1060",
        "say 1061",
        "log 1013 step 3",
        "prompt 1062 yes _join_ no _refuse_"
      ]
    },
    {
      "head": "_join_ task:",
      "do": [
        "say 1070",
        "fort begin quest FODMQ05",
        "end quest"
      ]
    },
    {
      "head": "_refuse_ task:",
      "do": [
        "say 1080",
        "fort begin quest FODMQ04",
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
        "<ce>Ashley's trail has gone cold."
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
        " Orcs took Ashley alive from Fort",
        " Craghold. Old Grusha, at _inn_",
        " in __inn_, sells to the orcs",
        " and may know whose war paint",
        " it was."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " Grusha named the war paint of Fort",
        " Ringmere in Alcaire. Orcs in pink",
        " tabards with a gold K tried to",
        " silence her, and me. Their orders",
        " were signed \"K\"."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " At Ringmere an old orc told me that",
        " the duke's daughter killed Warchief",
        " Gurzog and took his warband. She",
        " holds Fort Karis now, on the coast",
        " of Alcaire, and calls herself",
        " Lady Karis."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " I found Ashley. She is Lady Karis",
        " now, and she means to take her",
        " father's fort."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The Duke turns the locket over and",
        "<ce>over. For a long moment he cannot",
        "<ce>speak. \"My girl. My foolish, foolish",
        "<ce>girl.\" His hands shake."
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>Then he looks again at the gown and",
        "<ce>his eyes narrow. \"This has been let",
        "<ce>out. Ashley would rather die than wear",
        "<ce>a gown that was let out.\" He almost",
        "<ce>laughs. \"She is alive. Find her.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Old Grusha squints at your sketch of",
        "<ce>the war paint. \"Ringmere's, that. Fort",
        "<ce>Ringmere, in Alcaire. Gurzog's lot.",
        "<ce>But they've gone strange of late, with",
        "<ce>new colours, pink of all things-\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>The door crashes open. Orcs in pink",
        "<ce>tabards with a gold K shoulder in.",
        "<ce>\"The Warchief says nobody asks after",
        "<ce>Ashley!\" Grusha dives behind the bar."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>One of the orcs carries an order,",
        "<ce>written in a fine and furious hand:",
        "<ce>\"Anyone asking after Ashley is to be",
        "<ce>silenced. Ashley is dead. Long live",
        "<ce>Lady Karis. - K\""
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>The old orc spits. \"Gone, the lot of",
        "<ce>them. Gurzog took a duke's daughter to",
        "<ce>wife. At the feast she would not eat",
        "<ce>with her hands - wanted a knife and",
        "<ce>fork, like a lady. So we gave her a",
        "<ce>carving knife. She would not stop",
        "<ce>complaining.\""
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>\"Gurzog went for her. He tripped on her",
        "<ce>bridal furs and fell on the knife. The",
        "<ce>Pink Death slew him with one blow, they",
        "<ce>say now. By our law that made her",
        "<ce>warchief.\" He points at the wall:",
        "<ce>THINGS WRONG WITH THIS DUMP:",
        "<ce>1. Dragon smell. 2. Everything else."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>\"Her first order was to leave this",
        "<ce>dump. They took the bandits' castle on",
        "<ce>the coast. Fort Karis, she calls it,",
        "<ce>and herself Lady Karis. Painted it",
        "<ce>pink.\""
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>So this is the Duke's daughter. Her",
        "<ce>hair is cropped short now - nothing",
        "<ce>like the miniature's long braids. She",
        "<ce>looks you over from her throne.",
        "<ce>\"Father sent you. Of course he did.",
        "<ce>Do you know what I went through? The",
        "<ce>slaver's bed was like sleeping on a",
        "<ce>barn door.\""
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>\"I am not Ashley any more. Ashley was",
        "<ce>a useless girl her father was ashamed",
        "<ce>of. He gave MY inheritance to some",
        "<ce>cousin. Karis sounds far more noble,",
        "<ce>don't you think?\" She twirls a short",
        "<ce>lock and smiles at you sweetly."
      ]
    },
    {
      "id": 1062,
      "lines": [
        "<ce>\"I am going to take Fort Vocco. My",
        "<ce>orcs adore me - well, they fear me,",
        "<ce>which is better. Join me. You will be",
        "<ce>well paid, and I could use someone",
        "<ce>who isn't green.\"",
        "<ce>",
        "<ce>Do you join Lady Karis?"
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>\"Wonderful! I knew you had taste.\"",
        "<ce>She claps her hands. \"Get into",
        "<ce>Father's town by day and hide until",
        "<ce>night. Then raise the portcullis with",
        "<ce>the winch on the gatehouse roof. My",
        "<ce>orcs will be waiting outside.\""
      ]
    },
    {
      "id": 1080,
      "lines": [
        "<ce>Her face goes red. \"Then RUN home to",
        "<ce>Daddy!\" She screams at her orcs, who",
        "<ce>flinch. \"Get out! Tell him I'm",
        "<ce>coming, and that I'm bringing an",
        "<ce>army!\""
      ]
    }
  ]
};
