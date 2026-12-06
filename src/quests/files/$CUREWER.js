// Translated from vendor/dfu-quests/Quests/$CUREWER.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "$CUREWER",
  "title": "Cure for Lycanthropy",
  "switch": "quests.covens",
  "from": "vendor/dfu-quests/Quests/$CUREWER.txt",
  "sheet": {
    "objectives": [
      {
        "id": "priest",
        "text": "See _priest_ of __priest_ in ___priest_, who is wise in the ways of lycanthropy",
        "open": {
          "task": "_readletter_"
        },
        "done": {
          "any": [
            {
              "task": "_S.03_"
            },
            {
              "task": "_S.04_"
            }
          ]
        },
        "mark": "_priest_"
      },
      {
        "id": "blood",
        "text": "Have _alchemist_ in ___alchemist_ prepare a vial of your blood",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "any": [
            {
              "task": "_npc_"
            },
            {
              "item": "_blood_"
            }
          ]
        },
        "mark": "_alchemist_"
      },
      {
        "id": "victim",
        "text": "Find the last of _father_'s bloodline, starting in ___local_",
        "open": {
          "task": "_S.03_"
        },
        "done": {
          "task": "_S.08_"
        }
      },
      {
        "id": "book",
        "text": "Search the ruins of ___hintdung_ for the lost book of the Daedric sects",
        "open": {
          "task": "_S.04_"
        },
        "done": {
          "task": "_S.16_"
        },
        "mark": "_hintdung_"
      },
      {
        "id": "library",
        "text": "Search the library of ___mapdung_ for word of Glenmoril Coven",
        "open": {
          "task": "_S.16_"
        },
        "done": {
          "task": "_S.10_"
        },
        "mark": "_mapdung_"
      }
    ],
    "outcomes": [
      {
        "id": "cured",
        "text": "_child_ drank your blood and took your curse. You are free of it, and _child_ is not.",
        "on": {
          "task": "_S.14_"
        },
        "pay": "own"
      },
      {
        "id": "coven",
        "text": "You found the way to Glenmoril Coven, whose witches are said to hold a kinder cure.",
        "on": {
          "task": "_S.10_"
        },
        "pay": "own"
      },
      {
        "id": "spared",
        "text": "You could not give your blood to _child_, and the curse is yours still.",
        "on": {
          "task": "_S.15_"
        },
        "pay": "none"
      },
      {
        "id": "healed",
        "text": "You were cured of the curse another way, and _hunter_'s hunt never came.",
        "on": {
          "all": [
            {
              "ended": true
            },
            {
              "not": {
                "task": "_S.05_"
              }
            }
          ]
        },
        "pay": "own"
      },
      {
        "id": "failed",
        "text": "_hunter_'s hunt came, and you are a lycanthrope still.",
        "on": {
          "ended": true
        },
        "pay": "none",
        "failure": true
      }
    ],
    "family": "Vampires"
  },
  "cast": {
    "_letter_": {
      "item": "letter used 1020"
    },
    "_blood_": {
      "item": "werewolf_blood"
    },
    "_map_": {
      "item": "letter used 1060"
    },
    "_priest_": {
      "person": "face 40 group Cleric remote"
    },
    "_child_": {
      "person": "face 1 faction Children remote"
    },
    "_hunter_": {
      "person": "face 1 factiontype Temple remote anyInfo 1011 rumors 1012"
    },
    "_alchemist_": {
      "person": "group Chemist remote"
    },
    "_father_": {
      "person": "face 5 group Noble male remote anyInfo 1013 rumors 1014"
    },
    "_local_": {
      "person": "group Resident1 remote"
    },
    "_mapdung_": {
      "place": "remote dungeon4"
    },
    "_childhouse_": {
      "place": "remote house2"
    },
    "_hintdung_": {
      "place": "remote dungeon11"
    },
    "_S.05_": {
      "clock": "7.00:00 27.23:40"
    },
    "_huntstart_": {
      "clock": "60.00:00 0"
    },
    "_F.00_": {
      "foe": "is Knight"
    },
    "_wereboar_": {
      "foe": "is Wereboar"
    }
  },
  "stages": [
    {
      "head": "Item map2 letter used 1061",
      "do": []
    },
    {
      "head": "Place glenmorilCoven permanent GlenmorilCoven",
      "do": []
    },
    {
      "head": null,
      "do": [
        "place item _map_ at _mapdung_ ",
        "place item map2 at _hintdung_ ",
        "dialog link for location glenmorilCoven person _hunter_ ",
        "dialog link for location _mapdung_ person _priest_ ",
        "dialog link for person _local_ ",
        "dialog link for location _hintdung_ person _alchemist_ ",
        "dialog link for person _father_ ",
        "dialog link for person _child_ ",
        "_letter_ used do _readletter_ ",
        "_map_ used do _S.10_ ",
        "map2 used do _S.16_ ",
        "have _letter_ set _S.09_ ",
        "give pc _letter_ notify 1045 ",
        "create npc at _childhouse_ ",
        "place npc _child_ at _childhouse_ "
      ]
    },
    {
      "head": "_S.00_ task:",
      "do": [
        "clicked npc _priest_ ",
        "prompt 1030 yes _S.03_ no _S.04_ ",
        "say 1021 "
      ]
    },
    {
      "head": "_readletter_ task:",
      "do": [
        "add dialog for person _hunter_ ",
        "add dialog for person _priest_ ",
        "log 1050 step 0 "
      ]
    },
    {
      "head": "variable _S.02_",
      "do": []
    },
    {
      "head": "_S.03_ task:",
      "do": [
        "add dialog for person _father_ ",
        "add dialog for person _alchemist_ ",
        "log 1051 step 1 ",
        "say 1022 "
      ]
    },
    {
      "head": "_S.04_ task:",
      "do": [
        "reveal _hintdung_ ",
        "log 1052 step 1 ",
        "say 1023 "
      ]
    },
    {
      "head": "_S.05_ task:",
      "do": [
        "make _map_ permanent ",
        "end quest "
      ]
    },
    {
      "head": "_huntstart_ task:",
      "do": [
        "start timer _S.05_ "
      ]
    },
    {
      "head": "_S.07_ task:",
      "do": [
        "injured _F.00_ saying 1040 "
      ]
    },
    {
      "head": "_S.08_ task:",
      "do": [
        "toting _blood_ and _child_ clicked ",
        "prompt 1028 yes _S.14_ no _S.15_ ",
        "say 1027 "
      ]
    },
    {
      "head": "_S.09_ task:",
      "do": [
        "start timer _huntstart_ "
      ]
    },
    {
      "head": "_S.10_ task:",
      "do": [
        "reveal glenmorilCoven in province 60 at 81312 "
      ]
    },
    {
      "head": "_npc_ task:",
      "do": [
        "clicked _alchemist_ and at least 1000 gold otherwise do _S.12_ ",
        "get item _blood_ ",
        "say 1024 "
      ]
    },
    {
      "head": "_S.12_ task:",
      "do": [
        "say 1025 ",
        "clear _S.12_ _npc_ "
      ]
    },
    {
      "head": "_S.13_ task:",
      "do": [
        "clicked npc _local_ ",
        "add dialog for person _child_ ",
        "log 1054 step 2 ",
        "say 1026 "
      ]
    },
    {
      "head": "_S.14_ task:",
      "do": [
        "give pc nothing ",
        "hide npc _child_ ",
        "cure lycanthropy ",
        "legal repute -10 ",
        "place foe _wereboar_ at _childhouse_ "
      ]
    },
    {
      "head": "_S.15_ task:",
      "do": [
        "get item _blood_ "
      ]
    },
    {
      "head": "_S.16_ task:",
      "do": [
        "reveal _mapdung_ ",
        "log 1053 step 2 "
      ]
    },
    {
      "head": "_S.17_ task:",
      "do": [
        "killed 1 _wereboar_ ",
        "legal repute -20 "
      ]
    },
    {
      "head": "_S.18_ task:",
      "do": [
        "when _huntstart_ ",
        "create foe _F.00_ every 79 minutes 30 times with 20% success "
      ]
    },
    {
      "head": "_S.19_ task:",
      "do": [
        "when _S.14_ ",
        "clear _S.18_ "
      ]
    }
  ],
  "messages": [
    {
      "id": 1000,
      "as": "QuestorOffer",
      "lines": [
        "Error -- 1000 called"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "Error -- 1001 called"
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "Error -- 1002 called"
      ]
    },
    {
      "id": 1003,
      "as": "QuestFail",
      "lines": [
        "<ce>                         Error -- 1003 called"
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                     As _child_ drinks your blood,",
        "<ce>                    you feel your mind clear for the",
        "<ce>                  first time since you were afflicted",
        "<ce>                     with lycanthropy.  But _child_",
        "<ce>                 cries out in agony as %g changes form",
        "<ce>                        right before your eyes."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "<ce>   _hunter_ is coming to %reg to clean out the werebeast infestation.",
        "<ce> Maybe then we'll be able to walk the streets at night again without fear."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "<ce>_hunter_ and %g3 men killed a lot of loups in %reg, but I'll be hanged",
        "<ce>                          if they got 'em all.",
        "                                     <--->",
        "<ce> _hunter_ should have left well enough alone.  %G3 crusades just send",
        "<ce>                  the werecreatures into greater fury."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "<ce>_hunter_ and %g3 men killed a lot of loups in %reg, but I'll be hanged",
        "<ce>                          if they got 'em all.",
        "                                     <--->",
        "<ce> _hunter_ should have left well enough alone.  %G3 crusades just send",
        "<ce>                  the lycanthropes into greater fury."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "Error -- 1008 called"
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "Error -- 1009 called"
      ]
    },
    {
      "id": 1011,
      "lines": [
        "_hunter_ searches out and destroys lycanthropes all across Tamriel.",
        "<--->",
        "_hunter_ has devoted %g3 life to hunting lycanthropes."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>They say that _hunter_'s own mother was killed by a werewolf.  That's what",
        "<ce>               drove %g2 to %g3 fanatical hatred of them.",
        "                                     <--->",
        "<ce>_hunter_ killed %g3 own mother after she became a werewolf.  Now that's",
        "<ce>                       what I call a true zealot!"
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_father_ ... the name sounds familiar, but I can't say that I know him.",
        "<--->",
        "I think _father_ died years ago.  Or maybe moved away?  I'm not sure.",
        "<--->",
        "<ce>  _father_ was the last of a once-powerful noble house in ___local_.",
        "<ce>                 He died several years ago, I'm afraid.",
        "                                     <--->",
        "<ce>I think he was the one that died two or three years ago, leaving his only child an orphan.  But _local_ over at __local_ would know more about that.",
        "                                     <--->",
        "<ce>_father_ hasn't lived in ___local_ for years.  I don't know what happened",
        "<ce>     to him.  But _local_ was a friend of his, and might know more.",
        "                                     <--->",
        "<ce>_father_ moved away to ___father_ a long while back.  Or was he the one",
        "<ce>                        who died so tragically?"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "<ce>_father_ died several years ago.  His only child was adopted by a family",
        "<ce>      from __childhouse_, I think.  Ask around there for _child_.",
        "                                     <--->",
        "<ce>Were you a friend?  I'm sorry to say he died about a year ago.  His only",
        "<ce>       child _child_ was taken in by a family from __childhouse_."
      ]
    },
    {
      "id": 1020,
      "lines": [
        "                       %qdt",
        " ",
        " Dear %pcn,",
        " ",
        "    Or should I call you \"=wereboar_,\" as you are",
        " known to the common folk of ____childhouse_, who bar their",
        " doors against you in fear each night?  Yes, I know",
        " who and what you are, and your days of terrorizing",
        " the Iliac Bay are numbered.  I offer you a simple",
        " choice: renounce your lycanthropy, or be hunted",
        " down like the wild beast you are.",
        "    Let no one say that _hunter_ lacks",
        " compassion. I offer you one last chance to save",
        " yourself.  Go to _priest_ of",
        " __priest_ in ___priest_ if you wish",
        " to live. %G is wise in the ways of lycanthropy, and if",
        " anyone can help you, %g can.",
        "    I will wait =huntstart_ days before sending my hunters",
        " after you.  Use the time wisely.",
        " ",
        "<ce>                                _hunter_"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "<ce>                 You must be %pcn.  _hunter_ said you",
        "<ce>          might be coming to see me, although %g doubted that",
        "<ce>              you would heed %g3 warning.  Sadly, most do",
        "<ce>             not, already too befuddled by the Beast within",
        "<ce>           to save themselves.  Yes, the curse of lycanthropy",
        "<ce>           can be lifted, although I hesitate to speak of it,",
        "<ce>          as the cure may be worse than the disease.  We must",
        "<ce>              lower our voices.  You may not be aware that",
        "<ce>           lycanthropy is a hereditary condition, passed on",
        "<ce>            in certain families, although it can lie dormant",
        "<ce>            for generations before reappearing.  This is why",
        "<ce>          the great crusades against lycanthropes led by those",
        "<ce>            like _hunter_ are ultimately futile, unless the",
        "<ce>           families who carry this bloodline are exterminated",
        "<ce>            as well.  You now understand why I am reluctant",
        "<ce>            to share this knowledge.  As you know, the bite",
        "<ce>           of a werebeast can pass the infection on to a new",
        "<ce>            victim.  However, if you can pass the infection",
        "<ce>           to a latent lycanthrope, the curse will be lifted",
        "<ce>            from you due to the intensity of its blossoming",
        "<ce>           in the victim.  My studies have recently uncovered",
        "<ce>           a family which I am sure carries the disease.  If",
        "<ce>          you still wish to proceed on this dark course, I can",
        "<ce>            tell you where to find the last survivor of this",
        "<ce>                       ancient, cursed bloodline."
      ]
    },
    {
      "id": 1022,
      "lines": [
        "<ce>          Very well.  I cannot blame you for wishing to live.",
        "<ce>            I comfort myself with the thought that _father_",
        "<ce>           is the last of a doomed family, best ended before",
        "<ce>             the curse renews itself.  Yes, he is the one.",
        "<ce>             As far as I know, he still lives in ___local_,",
        "<ce>            the family home for generations.  But first, you",
        "<ce>             will need to see _alchemist_ in ___alchemist_.",
        "<ce>            %G has assisted me in such matters before.  The",
        "<ce>          surest way to pass on the disease is for the victim",
        "<ce>          to drink the blood of the lycanthrope.  _alchemist_",
        "<ce>            will ask no questions and tell no tales at your",
        "<ce>              strange request.  May %god guide your steps."
      ]
    },
    {
      "id": 1023,
      "lines": [
        "<ce>           I understand.  In fact, I am almost relieved that",
        "<ce>            you shun this road to salvation.  It shows that",
        "<ce>             the Beast does not yet wholly dominate you.  I",
        "<ce>           would not offer false hope, but if you still wish",
        "<ce>           to try to cure yourself ... Well, this is no more",
        "<ce>             than a legend, but supposedly there is a coven",
        "<ce>            somewhere which can cure lycanthropy.  The best",
        "<ce>            lead I can offer is an ancient text, \"A History",
        "<ce>            of the Daedric Sects.\"  Unfortunately, the only",
        "<ce>                existing copy disappeared in the sack of",
        "<ce>              ___hintdung_ over a century ago.  Perhaps it",
        "<ce>              remains hidden somewhere in the ruins there.",
        "<ce>            If nothing else, the search might help you keep",
        "<ce>                the Beast at bay, at least for a while.",
        "<ce>                       May %god guide your steps."
      ]
    },
    {
      "id": 1024,
      "lines": [
        "<ce>               So, another visitor from _priest_.  Yeah,",
        "<ce>               I know what you want, but it ain't cheap.",
        "<ce>               1000 gold up front.  Take it or leave it.",
        "<ce>               Alright then, hold still a minute.  There",
        "<ce>                   you go, didn't hurt a bit, right?",
        "<ce>                  Now get outta here before one of my",
        "<ce>                    respectable customers sees you."
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>               So, another visitor from _priest_.  Yeah,",
        "<ce>               I know what you want, but it ain't cheap.",
        "<ce>               1000 gold up front.  Take it or leave it.",
        "<ce>                Sorry pal, you haven't got enough cash.",
        "<ce>                   Move it before I call the guards."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "<ce>               You're looking for _father_?  I'm afraid",
        "<ce>             that he died three years ago.  Killed himself,",
        "<ce>               actually, although very few know that part",
        "<ce>               of it.  I'm not sure what happened, but he",
        "<ce>               became very moody, and began disappearing",
        "<ce>                for days at a time.  Left a note saying",
        "<ce>             something about he couldn't live with himself,",
        "<ce>                and didn't want _child_ to find out the",
        "<ce>               truth about it.  I never figured out what",
        "<ce>                it was all about.  Yes, _child_ was his",
        "<ce>                only child.  %G was taken in by a family",
        "<ce>                 from __childhouse_ after %g3 father's",
        "<ce>                 death.  I'm afraid that's all I know."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "<ce>               Hello.  Are you a doctor?  I haven't been",
        "<ce>               feeling very well today.  Is that medicine",
        "<ce>                         you have there for me?"
      ]
    },
    {
      "id": 1028,
      "lines": [
        "<ce>                   Do you give the blood to _child_?"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                   Do you wish to seek out a victim",
        "<ce>                   in order to cure your lycanthropy?"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                   _hunter_ said I'd find you here.",
        "<ce>                            Die, =wereboar_!"
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "<ce>                   An unfamiliar object in your pack",
        "<ce>                   catches your eye.  It is a letter,",
        "<ce>                 addressed to you in an elegant flowing",
        "<ce>                    script.  How did that get there?"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "%qdt:",
        " The lycanthrope hunter _hunter_",
        " has sent me a letter vowing to",
        " hunt me down unless I cure myself",
        " of lycanthropy.  %G directed me to",
        " a _priest_ of __priest_,",
        " ___priest_. I have =huntstart_ days",
        " before the hunt begins."
      ]
    },
    {
      "id": 1051,
      "lines": [
        "%qdt:",
        " _priest_ told me the only way",
        " to cure myself is to find _father_",
        " of ___local_, the last of a latent lycanthrope",
        " family, and force him to drink my blood, thus",
        " transferring the disease completely from me",
        " to him.  An alchemist named _alchemist_ in",
        " ___alchemist_ can prepare a vial of my",
        " blood for this purpose."
      ]
    },
    {
      "id": 1052,
      "lines": [
        "%qdt:",
        " I declined _priest_'s offer to cure",
        " my lycanthropy by inflicting it on",
        " another.  %G3 only additional advice",
        " was to seek out a book which might",
        " lead me to a Coven purported to have",
        " the cure.  The book's last known location",
        " was ___hintdung_, so I may as well",
        " start there."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "%qdt:",
        " I found a page from the book, which",
        " said that more information on the",
        " \"Glenmoril Coven\" could be found",
        " in the library of ___mapdung_."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "%qdt:",
        " It seems that _father_ is already",
        " dead.  However, all hope is not lost,",
        " since I have learned that he had a",
        " child, _child_, who is now living",
        " in __childhouse_."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                     A map showing the location of",
        "<ce>                 Glenmoril Coven in the Ilessan Hills."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "This appears to be a page torn from a book:",
        " ",
        " \"...reputed to have the ability to raise the",
        " dead, although as yet the Conclave has not",
        " unearthed any evidence of this beyond the",
        " usual legends and anecdotes.",
        " ",
        "   By contrast, the existence of the Glenmoril",
        " Coven is firmly rooted in history.  In fact, this",
        " coven is of such antiquity that its very origins",
        " have been lost.  The Circle of Seven, as it is",
        " often called (the Glenmoril Coven regards thirteen",
        " as a newfangled corruption of the original seven",
        " Initiates plus six Acolytes -- one for each of the",
        " Circle except for the Mistress, who is considered",
        " above such apprenticeship duties).  As usual,",
        " legend mixes with fact in the popular belief that",
        " the Glenmoril Coven possesses the cure for",
        " lycanthropy.  Complete documentation of these legends",
        " may be found in the library of ___mapdung_.",
        " ",
        "   The Iliac Bay region is also home to another of...\""
      ]
    }
  ],
  "order": [
    "cast:_letter_",
    "cast:_blood_",
    "cast:_map_",
    "task:0",
    "cast:_priest_",
    "cast:_child_",
    "cast:_hunter_",
    "cast:_alchemist_",
    "cast:_father_",
    "cast:_local_",
    "cast:_mapdung_",
    "task:1",
    "cast:_childhouse_",
    "cast:_hintdung_",
    "cast:_S.05_",
    "cast:_huntstart_",
    "cast:_F.00_",
    "cast:_wereboar_",
    "task:2",
    "task:3",
    "task:4",
    "task:5",
    "task:6",
    "task:7",
    "task:8",
    "task:9",
    "task:10",
    "task:11",
    "task:12",
    "task:13",
    "task:14",
    "task:15",
    "task:16",
    "task:17",
    "task:18",
    "task:19",
    "task:20",
    "task:21",
    "task:22"
  ]
};
