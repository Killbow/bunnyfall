// Translated from vendor/fortsofdaggerfall/FODMQ02.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "FODMQ02",
  "title": "The Duke's Daughter",
  "switch": "quests.fortsofdaggerfall",
  "from": "vendor/fortsofdaggerfall/FODMQ02.txt",
  "cast": {
    "_letter_": {
      "item": "letter used 1015"
    },
    "_ring_": {
      "item": "ring"
    },
    "_ledger_": {
      "item": "letter used 1042"
    },
    "_drafts_": {
      "item": "letter used 1050"
    },
    "_debt_": {
      "item": "gold"
    },
    "_locket_": {
      "item": "amulet"
    },
    "_gown_": {
      "item": "item class 12 subclass 13"
    },
    "_survivor_": {
      "person": "face 1 group Resident1 male remote"
    },
    "_noble_": {
      "place": "permanent FodMqNoble"
    },
    "_bodius_": {
      "place": "permanent FodMqBodius"
    },
    "_moatham_": {
      "place": "permanent FodMqMoatham"
    },
    "_craghold_": {
      "place": "permanent FodMqCraghold"
    }
  },
  "stages": [
    {
      "head": null,
      "do": [
        "fort rename _letter_ as Letter of Introduction",
        "fort rename _ring_ as Copper Parley Ring",
        "fort rename _ledger_ as Bodius's Slave Ledger",
        "fort rename _drafts_ as Ransom Letter Drafts",
        "fort rename _locket_ as Ashley's Locket",
        "fort rename _gown_ as Ashley's Gown",
        "fort hand _letter_ to pc",
        "reveal _noble_",
        "log 1010 step 0"
      ]
    },
    {
      "head": "_ringgot_ task:",
      "do": [
        "fort met noble at _noble_",
        "take _letter_ from pc",
        "say 1020",
        "say 1021",
        "fort hand _ring_ to pc",
        "reveal _bodius_",
        "log 1011 step 1"
      ]
    },
    {
      "head": "_parley_ task:",
      "do": [
        "when _ringgot_",
        "fort truce at _bodius_"
      ]
    },
    {
      "head": "_admit_ task:",
      "do": [
        "fort met bodius after _ringgot_",
        "say 1030",
        "say 1031"
      ]
    },
    {
      "head": "_paid_ task:",
      "do": [
        "fort bodius deal paid after _admit_ until _buyer_",
        "say 1040"
      ]
    },
    {
      "head": "_hired_ task:",
      "do": [
        "fort bodius deal hired after _admit_ until _buyer_",
        "say 1041"
      ]
    },
    {
      "head": "_slain_ task:",
      "do": [
        "fort warlord slain at _bodius_ until _buyer_",
        "fort hand _ledger_ to pc",
        "say 1042"
      ]
    },
    {
      "head": "_buyer_ task:",
      "do": [
        "when _paid_ or _hired_ or _slain_",
        "reveal _moatham_",
        "log 1012 step 2"
      ]
    },
    {
      "head": "_atmoatham_ task:",
      "do": [
        "fort reached _moatham_ after _buyer_"
      ]
    },
    {
      "head": "_moathamlord_ task:",
      "do": [
        "fort lord slain at _moatham_"
      ]
    },
    {
      "head": "_moathamdone_ task:",
      "do": [
        "when _atmoatham_ and _moathamlord_",
        "fort hand _drafts_ to pc",
        "say 1050",
        "reveal _craghold_",
        "log 1013 step 3"
      ]
    },
    {
      "head": "_debtfound_ task:",
      "do": [
        "when _moathamdone_ and _hired_",
        "fort pay pc _debt_ notify 1051"
      ]
    },
    {
      "head": "_sacked_ task:",
      "do": [
        "fort sacked _craghold_ after _moathamdone_",
        "say 1060",
        "fort figure _survivor_ at _craghold_ as survivor"
      ]
    },
    {
      "head": "_lady_ task:",
      "do": [
        "fort fallen lady with _locket_ and _gown_ at _craghold_ after _sacked_",
        "say 1061",
        "make _locket_ permanent",
        "make _gown_ permanent",
        "log 1014 step 4"
      ]
    },
    {
      "head": "_told_ task:",
      "do": [
        "fort met _survivor_ at _craghold_ after _lady_",
        "say 1070",
        "fort begin quest FODMQ03",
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
        " Duke Vocco gave me a letter of",
        " introduction to the noble of",
        " __noble_ in ____noble_, who once",
        " paid Bodius Copper-Beard a ransom."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "%qdt:",
        " The noble of __noble_ gave me",
        " Bodius's copper parley ring. With it",
        " he should talk before he kills me.",
        " Fort Bodius lies in Shalgora."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "%qdt:",
        " Bodius sold Ashley to the bandits",
        " of Fort Moatham in Anticlere, who",
        " still owe him half her price."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "%qdt:",
        " The Moatham crew sent Ashley east to",
        " their partners at Fort Craghold in",
        " Koegria, to ransom her to her father."
      ]
    },
    {
      "id": 1014,
      "lines": [
        "%qdt:",
        " At sacked Fort Craghold I found a",
        " dead woman in Ashley's gown, wearing",
        " her locket. A survivor hides nearby."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>To the noble of __noble_,",
        "<ce>",
        "<ce>Old friend, the bearer seeks my",
        "<ce>daughter, taken by Bodius Copper-Beard.",
        "<ce>You once had dealings with that",
        "<ce>animal. Help my agent as you would",
        "<ce>help me.",
        "<ce>",
        "<ce>- Vocco"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>The noble breaks Vocco's seal and",
        "<ce>reads. \"Bodius. Yes. I paid him once,",
        "<ce>to free a foolish nephew. Take this.\"",
        "<ce>A heavy copper ring. \"His parley ring.",
        "<ce>Show it at his gate and he'll talk",
        "<ce>before he kills you. Probably.\""
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>\"I met Ashley once, at court. My",
        "<ce>condolences... to whoever has her",
        "<ce>now.\""
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>Bodius Copper-Beard turns the copper",
        "<ce>ring in his fingers and grins. \"The",
        "<ce>noisy one? Aye, I owned her. Pale,",
        "<ce>pretty, and she never stopped talking.",
        "<ce>The bed was too hard, the wine too",
        "<ce>sour, my courtesans too ugly. I sold",
        "<ce>her on at a loss, just for the peace.\""
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>\"Who bought her? That costs you.",
        "<ce>Pay me 2500 gold. Or do some work for",
        "<ce>me: the buyers still owe me half her",
        "<ce>price - collect it. Or try your luck",
        "<ce>with that blade of yours.\" He laughs.",
        "<ce>\"Talk to me again when you've chosen.\""
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>Bodius counts the coin twice. \"The",
        "<ce>Moatham crew bought her - the bandits",
        "<ce>in the old prison fort in Anticlere.",
        "<ce>Good riddance.\""
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>\"Good. The Moatham crew bought her,",
        "<ce>the bandits of the old prison fort in",
        "<ce>Anticlere. They still owe me half.",
        "<ce>Kill their chief and take it.\""
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>Among the dead slaver's things lies",
        "<ce>his ledger. One page reads:",
        "<ce>\"1 noblewoman, pale, LOUD. Sold to the",
        "<ce>Moatham crew, half paid. Good riddance.\""
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>On the Moatham chief's body you find",
        "<ce>three drafts of a ransom letter to",
        "<ce>Duke Vocco, each price lower than the",
        "<ce>last. \"P.S. We will deliver her free.\"",
        "<ce>\"P.P.S. Please.\" She was sent east, to",
        "<ce>their partners at Fort Craghold."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "<ce>His purse holds what the crew owed",
        "<ce>Bodius for the lady. Bodius need never",
        "<ce>know you found it."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>Fort Craghold has been sacked. Its",
        "<ce>bandits lie dead where they fell; the",
        "<ce>gate is burnt, and an orc war totem",
        "<ce>stands in the yard. Among the dead",
        "<ce>lies a woman in a noble gown."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "<ce>She wears Ashley's locket. The gown",
        "<ce>is Ashley's, bloodied and torn. Is",
        "<ce>this the end of the Duke's daughter?"
      ]
    },
    {
      "id": 1070,
      "lines": [
        "<ce>The survivor will not stop shaking.",
        "<ce>\"That's not her. That's the chief's",
        "<ce>woman - she took the gown and the",
        "<ce>locket. Orcs took the loud one alive.",
        "<ce>Big ones, painted. They wanted her",
        "<ce>alive, for their warchief. Old Grusha",
        "<ce>sells to the orcs; she'd know whose",
        "<ce>paint that was.\""
      ]
    }
  ]
};
