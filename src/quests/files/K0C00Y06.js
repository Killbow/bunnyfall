// Translated from vendor/dfu-quests/Quests/K0C00Y06.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "K0C00Y06",
  "title": "A Mix-Up",
  "switch": "quests.folk",
  "from": "vendor/dfu-quests/Quests/K0C00Y06.txt",
  "cast": {
    "_necromancerletter_": {
      "item": "letter used 1018"
    },
    "_underkingletter_": {
      "item": "letter used 1019"
    },
    "_thievesguildletter_": {
      "item": "letter used 1020"
    },
    "_antipriestletter_": {
      "item": "letter used 1021"
    },
    "_antimerchantletter_": {
      "item": "letter used 1022"
    },
    "_antinobleletter_": {
      "item": "letter used 1023"
    },
    "_antithiefletter_": {
      "item": "letter used 1024"
    },
    "_gem_": {
      "item": "gem"
    },
    "_almightyletter_": {
      "item": "letter used 1033"
    },
    "_thiefevidenceletter_": {
      "item": "letter used 1051"
    },
    "_merchantevidenceletter_": {
      "item": "letter used 1048"
    },
    "_priestevidenceletter_": {
      "item": "letter used 1050"
    },
    "_nobleevidenceletter_": {
      "item": "letter used 1049"
    },
    "_reward_": {
      "item": "trinket"
    },
    "_qgiver_": {
      "person": "group Questor anyInfo 1011"
    },
    "_priest_": {
      "person": "factiontype Temple local anyInfo 1014"
    },
    "_noble_": {
      "person": "face 174 factiontype Knightly_Guard female local anyInfo 1013"
    },
    "_merchant_": {
      "person": "face 86 faction The_Merchants female local anyInfo 1012"
    },
    "_thief_": {
      "person": "face 190 faction The_Thieves_Guild female local anyInfo 1015"
    },
    "_witness_": {
      "person": "face 1 group Innkeeper local anyInfo 1016"
    },
    "_tg_": {
      "person": "faction The_Thieves_Guild remote"
    },
    "_mondung_": {
      "place": "remote dungeon"
    },
    "_thiefhouse_": {
      "place": "local house2"
    },
    "_withouse_": {
      "place": "local generalstore"
    },
    "_inn_": {
      "place": "local tavern"
    },
    "_merchanthome_": {
      "place": "remote generalstore"
    },
    "_noblehome_": {
      "place": "remote house1"
    },
    "_priesthome_": {
      "place": "remote temple"
    },
    "_thiefhome_": {
      "place": "remote tavern"
    },
    "_letterarrivaltime_": {
      "clock": "00:25 00:50"
    },
    "_questtimelimit_": {
      "clock": "00:00 0 flag 17 range 0 5"
    },
    "_delay_": {
      "clock": "00:01 0 flag 1 range 0 1"
    },
    "_guard_": {
      "foe": "is Warrior"
    },
    "_guard2_": {
      "foe": "is Knight"
    },
    "_guard3_": {
      "foe": "is Rogue"
    },
    "_guard4_": {
      "foe": "is Spellsword"
    }
  },
  "stages": [
    {
      "head": "Person necromancer faction The_Necromancers remote",
      "do": []
    },
    {
      "head": "Person underking faction Agents_of_The_Underking remote",
      "do": []
    },
    {
      "head": null,
      "do": [
        "place item _gem_ at _mondung_ ",
        "create foe _guard_ every 1 minutes 1 times with 100% success ",
        "dialog link for person necromancer ",
        "dialog link for person _tg_ ",
        "dialog link for person _thief_ ",
        "dialog link for location _withouse_ person _witness_ ",
        "dialog link for person underking ",
        "dialog link for location _thiefhouse_ person _merchant_ ",
        "dialog link for person _priest_ ",
        "dialog link for person _noble_ ",
        "start timer _questtimelimit_ ",
        "start timer _delay_ ",
        "start timer _letterarrivaltime_ ",
        "log 1010 step 0 ",
        "pick one of _merchantguilty_ _nobleguilty_ _priestguilty_ _thiefguilty_ ",
        "_almightyletter_ used do _havereadwitnessletter_ ",
        "legal repute -15 ",
        "place npc _noble_ at _noblehome_ ",
        "place npc _merchant_ at _merchanthome_ ",
        "place npc _witness_ at _inn_ ",
        "place npc _priest_ at _priesthome_ ",
        "place npc _thief_ at _thiefhome_ "
      ]
    },
    {
      "head": "variable _priestguilty_",
      "do": []
    },
    {
      "head": "variable _merchantguilty_",
      "do": []
    },
    {
      "head": "variable _nobleguilty_",
      "do": []
    },
    {
      "head": "variable _thiefguilty_",
      "do": []
    },
    {
      "head": "_delay_ task:",
      "do": [
        "hide npc _qgiver_ ",
        "say 1100 "
      ]
    },
    {
      "head": "_latenight_ task:",
      "do": [
        "daily from 00:00 to 02:00 "
      ]
    },
    {
      "head": "_priestnight_ task:",
      "do": [
        "when _priestguilty_ and _latenight_ and _secondwitnessdiscussion_",
        "place npc _priest_ at _thiefhouse_",
        "restore _priest_"
      ]
    },
    {
      "head": "_priestdayletter_ task:",
      "do": [
        "when _priestguilty_ and not _latenight_ and _secondwitnessdiscussion_",
        "place item _priestevidenceletter_ at _thiefhouse_ ",
        "hide npc _priest_ "
      ]
    },
    {
      "head": "_merchantnight_ task:",
      "do": [
        "when _merchantguilty_ and _latenight_ and _secondwitnessdiscussion_",
        "place npc _merchant_ at _thiefhouse_ ",
        "restore _merchant_"
      ]
    },
    {
      "head": "_merchantdayletter_ task:",
      "do": [
        "when _merchantguilty_ and not _latenight_ and _secondwitnessdiscussion_",
        "place item _merchantevidenceletter_ at _thiefhouse_ ",
        "hide npc _merchant_ "
      ]
    },
    {
      "head": "_noblenight_ task:",
      "do": [
        "when _nobleguilty_ and _latenight_ and _secondwitnessdiscussion_",
        "place npc _noble_ at _thiefhouse_",
        "restore _noble_"
      ]
    },
    {
      "head": "_nobledayletter_ task:",
      "do": [
        "when _nobleguilty_ and not _latenight_ and _secondwitnessdiscussion_",
        "place item _nobleevidenceletter_ at _thiefhouse_ ",
        "hide npc _noble_ "
      ]
    },
    {
      "head": "_thiefdayletter_ task:",
      "do": [
        "when _thiefguilty_ and not _latenight_ and _secondwitnessdiscussion_",
        "place item _thiefevidenceletter_ at _thiefhouse_ ",
        "hide npc _thief_ "
      ]
    },
    {
      "head": "_thiefnight_ task:",
      "do": [
        "when _thiefguilty_ and _latenight_ and _secondwitnessdiscussion_",
        "place npc _thief_ at _thiefhouse_ ",
        "restore _thief_"
      ]
    },
    {
      "head": "_letterarrivaltime_ task:",
      "do": [
        "repute with _tg_ exceeds 10 do _friendofthievesguild_ ",
        "repute with necromancer exceeds 10 do _friendofnecros_ ",
        "repute with underking exceeds 10 do _friendofunderking_"
      ]
    },
    {
      "head": "_friendofthievesguild_ task:",
      "do": [
        "_thievesguildletter_ used do _havereadthievesguildletter_ ",
        "give pc _thievesguildletter_ notify 1017 ",
        "clear _friendofnecros_ _friendofunderking_ "
      ]
    },
    {
      "head": "_havereadthievesguildletter_ task:",
      "do": [
        "log 1028 step 1 "
      ]
    },
    {
      "head": "_friendofnecros_ task:",
      "do": [
        "_necromancerletter_ used do _havereadnecromancerletter_ ",
        "give pc _necromancerletter_ notify 1017 ",
        "clear _friendofunderking_ "
      ]
    },
    {
      "head": "_havereadnecromancerletter_ task:",
      "do": [
        "log 1026 step 1 "
      ]
    },
    {
      "head": "_friendofunderking_ task:",
      "do": [
        "_underkingletter_ used do _havereadunderkingletter_ ",
        "give pc _underkingletter_ notify 1017 "
      ]
    },
    {
      "head": "_havereadunderkingletter_ task:",
      "do": [
        "log 1027 step 1 "
      ]
    },
    {
      "head": "_nobodyismyfriend_ task:",
      "do": [
        "when not _friendofnecros_ and not _friendofunderking_ and not _friendofthievesguild_ "
      ]
    },
    {
      "head": "_makehelpfulletterarrive_ task:",
      "do": [
        "when _nobodyismyfriend_ and _letterarrivaltime_ "
      ]
    },
    {
      "head": "_clickonwitness_ task:",
      "do": [
        "clicked npc _witness_ "
      ]
    },
    {
      "head": "_firstwitnessdiscussion_ task:",
      "do": [
        "when _clickonwitness_ and not _havereadwitnessletter_ ",
        "create foe _guard2_ every 1 minutes 1 times with 100% success ",
        "get item _almightyletter_ ",
        "say 1025 ",
        "place npc _witness_ at _withouse_ ",
        "clear _clickonwitness_ "
      ]
    },
    {
      "head": "_havereadwitnessletter_ task:",
      "do": [
        "log 1034 step 3 "
      ]
    },
    {
      "head": "_secondwitnessdiscussion_ task:",
      "do": [
        "when _clickonwitness_ and _havereadwitnessletter_",
        "reveal _mondung_ ",
        "pick one of _honestmistake_ _annoyingwitness_ ",
        "hide npc _witness_ "
      ]
    },
    {
      "head": "_giveantipriestletter_ task:",
      "do": [
        "when _priestguilty_ and _makehelpfulletterarrive_ ",
        "_antipriestletter_ used do _antipriestlog_ ",
        "give pc _antipriestletter_ notify 1017 "
      ]
    },
    {
      "head": "_antipriestlog_ task:",
      "do": [
        "log 1029 step 2 "
      ]
    },
    {
      "head": "_giveantimerchantletter_ task:",
      "do": [
        "when _merchantguilty_ and _makehelpfulletterarrive_ ",
        "_antimerchantletter_ used do _antimerchantlog_ ",
        "give pc _antimerchantletter_ notify 1017 "
      ]
    },
    {
      "head": "_antimerchantlog_ task:",
      "do": [
        "log 1030 step 2 "
      ]
    },
    {
      "head": "_giveantinobleletter_ task:",
      "do": [
        "when _nobleguilty_ and _makehelpfulletterarrive_ ",
        "_antinobleletter_ used do _antinoblelog_ ",
        "give pc _antinobleletter_ notify 1017 "
      ]
    },
    {
      "head": "_antinoblelog_ task:",
      "do": [
        "log 1031 step 2 "
      ]
    },
    {
      "head": "_giveantithiefletter_ task:",
      "do": [
        "when _thiefguilty_ and _makehelpfulletterarrive_ ",
        "_antithiefletter_ used do _antithieflog_ ",
        "give pc _antithiefletter_ notify 1017 "
      ]
    },
    {
      "head": "_antithieflog_ task:",
      "do": [
        "log 1032 step 2 "
      ]
    },
    {
      "head": "variable _annoyingwitness_",
      "do": []
    },
    {
      "head": "variable _honestmistake_",
      "do": []
    },
    {
      "head": "_revealthiefhonestmistake_ task:",
      "do": [
        "when _honestmistake_ and _thiefguilty_ ",
        "log 1046 step 4 ",
        "say 1038 "
      ]
    },
    {
      "head": "_revealnoblehonestmistake_ task:",
      "do": [
        "when _honestmistake_ and _nobleguilty_ ",
        "log 1044 step 4 ",
        "say 1036 "
      ]
    },
    {
      "head": "_revealmerchanthonestmistake_ task:",
      "do": [
        "when _honestmistake_ and _merchantguilty_ ",
        "log 1043 step 4 ",
        "say 1035 "
      ]
    },
    {
      "head": "_revealpriesthonestmistake_ task:",
      "do": [
        "when _honestmistake_ and _priestguilty_ ",
        "log 1045 step 4 ",
        "say 1037 "
      ]
    },
    {
      "head": "_revealthiefannoyingwitness_ task:",
      "do": [
        "when _thiefguilty_ and _annoyingwitness_ ",
        "log 1094 step 4 ",
        "say 1042 "
      ]
    },
    {
      "head": "_revealpriestannoyingwitness_ task:",
      "do": [
        "when _priestguilty_ and _annoyingwitness_ ",
        "log 1093 step 4 ",
        "say 1041 "
      ]
    },
    {
      "head": "_revealmerchantannoyingwitness_ task:",
      "do": [
        "when _merchantguilty_ and _annoyingwitness_ ",
        "log 1091 step 4 ",
        "say 1039 "
      ]
    },
    {
      "head": "_revealnobleannoyingwitness_ task:",
      "do": [
        "when _nobleguilty_ and _annoyingwitness_ ",
        "log 1092 step 4 ",
        "say 1040 "
      ]
    },
    {
      "head": "_retrievegem_ task:",
      "do": [
        "clicked item _gem_ ",
        "say 1047 "
      ]
    },
    {
      "head": "_readincriminatingletter_ task:",
      "do": [
        "clicked item _priestevidenceletter_ ",
        "clicked item _thiefevidenceletter_ ",
        "clicked item _merchantevidenceletter_ ",
        "clicked item _nobleevidenceletter_ ",
        "say 1052 "
      ]
    },
    {
      "head": "_makevictimreturn_ task:",
      "do": [
        "when _deliverlettertomerchant_ or _deliverlettertonoble_ or _deliverlettertopriest_ or _deliverlettertothief_ ",
        "log 1059 step 5 ",
        "restore _qgiver_ "
      ]
    },
    {
      "head": "_deliverlettertothief_ task:",
      "do": [
        "toting _nobleevidenceletter_ and _thief_ clicked ",
        "say 1053 "
      ]
    },
    {
      "head": "_deliverlettertomerchant_ task:",
      "do": [
        "toting _thiefevidenceletter_ and _merchant_ clicked ",
        "say 1054 "
      ]
    },
    {
      "head": "_deliverlettertopriest_ task:",
      "do": [
        "toting _merchantevidenceletter_ and _priest_ clicked ",
        "say 1055 "
      ]
    },
    {
      "head": "_deliverlettertonoble_ task:",
      "do": [
        "toting _priestevidenceletter_ and _noble_ clicked ",
        "say 1056 "
      ]
    },
    {
      "head": "_noevidenceconfrontation_ task:",
      "do": [
        "when _clickanyone_ and not _makevictimreturn_ ",
        "create foe _guard3_ every 1 minutes 1 times with 100% success ",
        "say 1057 ",
        "clear _clickmerchant_ _clicknoble_ _clickpriest_ _clickthief_ ",
        "start task _reminderwitness_"
      ]
    },
    {
      "head": "_reminderwitness_ task:",
      "do": [
        "log 1061 step 2"
      ]
    },
    {
      "head": "_victory_ task:",
      "do": [
        "toting _gem_ and _qgiver_ clicked ",
        "legal repute -200",
        "give pc _reward_ ",
        "change repute with _qgiver_ by +10 ",
        "legal repute +105",
        "end quest "
      ]
    },
    {
      "head": "_clickmerchant_ task:",
      "do": [
        "clicked npc _merchant_ "
      ]
    },
    {
      "head": "_clicknoble_ task:",
      "do": [
        "clicked npc _noble_ "
      ]
    },
    {
      "head": "_clickpriest_ task:",
      "do": [
        "clicked npc _priest_ "
      ]
    },
    {
      "head": "_clickthief_ task:",
      "do": [
        "clicked npc _thief_ "
      ]
    },
    {
      "head": "_clickanyone_ task:",
      "do": [
        "when _clickmerchant_ or _clicknoble_ or _clickpriest_ or _clickthief_ "
      ]
    },
    {
      "head": "_revenge_ task:",
      "do": [
        "when _clicknoble_ and _deliverlettertothief_ ",
        "when _clickpriest_ and _deliverlettertonoble_ ",
        "when _clickmerchant_ and _deliverlettertopriest_ ",
        "when _clickthief_ and _deliverlettertomerchant_ ",
        "create foe _guard4_ every 1 minutes 1 times with 100% success ",
        "say 1058 "
      ]
    },
    {
      "head": "_questtimelimit_ task:",
      "do": [
        "have _gem_ set _illkeepthatgem_ "
      ]
    },
    {
      "head": "_illkeepthatgem_ task:",
      "do": [
        "make _gem_ permanent "
      ]
    },
    {
      "head": "_youhavefailed_ task:",
      "do": [
        "when _questtimelimit_ and not _victory_ ",
        "say 1060 ",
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
        "<ce>                          %oth, you look like",
        "<ce>                            that %ra, %pcn.",
        "<ce>                          Is that you, %pcf?",
        "                                     <--->",
        "<ce>                       You're not by any chance",
        "<ce>                            %pcn, are you?",
        "                                     <--->",
        "<ce>                       Wait a minute. You're not",
        "<ce>                            %pcn, are you?"
      ]
    },
    {
      "id": 1001,
      "as": "RefuseQuest",
      "lines": [
        "<ce>                     All right then. Just curious.",
        "                                     <--->",
        "<ce>                           Good. No offense."
      ]
    },
    {
      "id": 1002,
      "as": "AcceptQuest",
      "lines": [
        "<ce>      \"Thief! You're the one who stole my _gem_! _guard_! Kill!\"",
        "<ce>                                    ",
        "<ce>                As you hear the accusation, you know it",
        "<ce>                to be false. Mayhap you have filched a",
        "<ce>                gem from time to time, but there is no",
        "<ce>                 way this one should be pinned on you.",
        "                                     <--->",
        "<ce>                \"You've got a lot of nerve coming back",
        "<ce>                      here after taking my _gem_!",
        "<ce>                    My associate =guard_ will take",
        "<ce>                      care of your business now.\"",
        "<ce>                                    ",
        "<ce>                Something is clearly wrong. This person",
        "<ce>                  has no reason to be upset with you."
      ]
    },
    {
      "id": 1004,
      "as": "QuestComplete",
      "lines": [
        "<ce>                    \"So, it wasn't you who stole my",
        "<ce>                          _gem_ at all. %oth,",
        "<ce>                  I feel ashamed for wrongly accusing",
        "<ce>                     you. Here, please accept this",
        "<ce>                        _reward_ as my apology.",
        "<ce>                    I'll make certain that the %cn",
        "<ce>                      guards know that you're an",
        "<ce>                            innocent %ra.\"",
        "<ce>                                    ",
        "<ce>                   You know in your heart that even",
        "<ce>                  if _qgiver_ speaks on your behalf,",
        "<ce>                your reputation will never be the same."
      ]
    },
    {
      "id": 1005,
      "as": "RumorsDuringQuest",
      "lines": [
        "They always have the best information in _inn_, __inn_.",
        "<--->",
        "_inn_ of __inn_ is the only place I'd go for really choice information.",
        "<--->",
        "When they find that %ra thief, there's going to be a real hanging party.",
        "<--->",
        "Poor _qgiver_, but that %ra's gonna pay twice the price of that _gem_."
      ]
    },
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "All evidence definitely points to %pcn as the ___qgiver_ thief.",
        "<--->",
        "_qgiver_ is continuing the search for that %ra, almost obsessively."
      ]
    },
    {
      "id": 1007,
      "as": "RumorsPostsuccess",
      "lines": [
        "It turned out that %pcn was innocent of the ___qgiver_ robbery.",
        "<--->",
        "That %ra mercenary was proven innocent of the ___qgiver_ robbery."
      ]
    },
    {
      "id": 1008,
      "as": "QuestorPostsuccess",
      "lines": [
        "I still feel terrible about wrongly accusing you, %pcf."
      ]
    },
    {
      "id": 1009,
      "as": "QuestorPostfailure",
      "lines": [
        "<ce>                           Thief! Thief! Get",
        "<ce>                     out or I'll call the guards!"
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "%qdt:",
        " _qgiver_, a",
        " =qgiver_ in __qgiver_ of",
        " ___qgiver_ suddenly accused me of",
        " burglary, that I stole %g3 _gem_. I am,",
        " naturally, innocent, but it would appear",
        " that I will have to prove it if I want to",
        " show my face in %reg again."
      ]
    },
    {
      "id": 1011,
      "lines": [
        "Poor _qgiver_ lost %g3 _gem_. A witness saw a %ra, like you, at __qgiver_.",
        "<--->",
        "_qgiver_ is still trying to track down the %ra adventurer who stole that gem."
      ]
    },
    {
      "id": 1012,
      "lines": [
        "_merchant_ is a hard-working, basically honest __merchanthome_ merchant.",
        "<--->",
        "Not one to overcharge customers, that _merchant_. At least not too much.",
        "<--->",
        "_merchant_, eh? You'll find %g2 over in _merchanthome_, __merchanthome_ this time of day.",
        "<--->",
        "If you listened to _priest_, _merchant_ is a blight on all of %reg.",
        "<--->",
        "_merchant_ gets along with most everyone, but %g doesn't like _thief_."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "_noble_ is of the royal house of __noblehome_. %oth, %g3 family has ruled forever.",
        "<--->",
        "_noble_ is a typical member of %g3 class -- decadent, ruthless, arrogant.",
        "<--->",
        "_noble_ spends %g3 time over in the _noblehome_, __noblehome_ this time of day.",
        "<--->",
        "_thief_ isn't too fond of _noble_, but most everyone else is.",
        "<--->",
        "_noble_ has had a longstanding disdain for ==priest_ and _priest_ specifically"
      ]
    },
    {
      "id": 1014,
      "lines": [
        "_priest_ is a cleric of ==priest_, of course, and quite a zealous one too.",
        "<--->",
        "_priest_ has risen above the scandals that plagued %g3 early days in ==priest_.",
        "<--->",
        "_priest_ usually can be found in meditation at _priesthome_, __priesthome_ right about now.",
        "<--->",
        "Most everyone in __priesthome_, except _noble_, greatly respects _priest_.",
        "<--->",
        "The only person _priest_ obviously dislikes is that =merchant_, _merchant_."
      ]
    },
    {
      "id": 1015,
      "lines": [
        "_thief_, well, %g's a retired jewel thief. Or semi-retired, as I understand.",
        "<--->",
        "_thief_ used to be quite a jewel thief in __thiefhome_ once upon a time.",
        "<--->",
        "Someone told me that _thief_ lurks about _thiefhome_ this time everyday.",
        "<--->",
        "_merchant_ doesn't believe that _thief_ has reformed %g3 life at all.",
        "<--->",
        "_thief_ dislikes _noble_, despite the =noble_'s aristocratic blood."
      ]
    },
    {
      "id": 1016,
      "lines": [
        "_witness_ is the name of that =witness_ who saw the theft at __qgiver_.",
        "<--->",
        "_witness_ is just a =witness_. You can find %g2 over in __witness_, ___witness_."
      ]
    },
    {
      "id": 1017,
      "lines": [
        "<ce>             A ragged beggar boy suddenly thrusts a letter",
        "<ce>            in your hands and disappears before you have a",
        "<ce>                        second to question him."
      ]
    },
    {
      "id": 1018,
      "lines": [
        "My Dear, Dear %pcn,",
        " ",
        "    Sorry for this inelegant but expediential means of",
        " communication. Our enemies have made quite a mess of",
        " your, well, shall we say, not-quite-but-almost snow white",
        " life. As much as we respect and admire thievery, as you",
        " did not commit these particular honors, we think it best",
        " that you expose the true architect to the eyes and",
        " nooses of the admiring public.",
        "     The person with whom it would be most efficacious",
        " for you to speak is _witness_, a",
        " =witness_ you may find lolling about",
        " _inn_. You will probably not",
        " find %g2 the friendliest of persons. After all, %g is",
        " the witness who saw you at __qgiver_'s,",
        " stealing the _gem_. Nevertheless, with a little",
        " effort, you might gain some information from the",
        " encounter.",
        "     Good luck, my dear. There is surely nothing more",
        " tiresome than being accused of an act of wanton,",
        " diabolic avarice for which you are uncharacteristically",
        " innocent.",
        "<ce>                          -- The Necromancers"
      ]
    },
    {
      "id": 1019,
      "lines": [
        "Dear %pcf,",
        " ",
        "      We know all about being falsely accused of crimes,",
        " but we are seldom in a position to combat the accusations.",
        " In your case, we are at least aware of the name of one of",
        " your accusers -- _witness_. I do",
        " not know if %g is working for one of your enemies or ours,",
        " or is a completely innocent pawn, but %g was allegedly the",
        " witness to the burglary at __qgiver_.",
        "       Be careful speaking with _witness_ --",
        " %g may have powerful friends. Your best bet may be in",
        " speaking with %g2 in public. I understand that %g frequents",
        " _inn_ in __inn_.",
        " ",
        "<ce>                              The Agents"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "%pcf,",
        " ",
        "      Awright, this is gonna be a quick note, but your",
        " pals in the Thieves Guild want to help you out. Now",
        " we don't know who actually took that _gem_",
        " from __qgiver_, but we know you didn't.",
        " Let's face it -- if you had taken that _gem_,",
        " you wouldn't be in near as much trouble. You're a",
        " smart kid, smart enough to get away with it. But",
        " someone is framing you.",
        "       The person who identified a %ra",
        " who looked like you stealing the _gem_ was a",
        " certain =witness_ by the name of",
        " _witness_. Couldn't tell you whether %g's",
        " telling the truth or not, whether %g saw someone",
        " who looked like you or not, but we figure you can",
        " make those inquiries yourself. You can find this",
        " _witness_ in a tavern",
        " called _inn_ right in __inn_.",
        " Just watch out for yourself. This ain't a game.",
        " ",
        "<ce>                           The Thieves Guild"
      ]
    },
    {
      "id": 1021,
      "lines": [
        "Dear Friend,",
        " ",
        "      I know you didn't do it. You didn't steal",
        " that _gem_ outta __qgiver_",
        " any more than I did. Who do I suspect? Well,",
        " there's this =priest_",
        " in __priesthome_ who would be",
        " just as happy stealing gems and framing people",
        " as I would be drinking a cool ale on a hot",
        " summertide day.",
        "      I don't have any evidence, but you might",
        " wanna check into %g2. The name of this cleric",
        " is _priest_. Good luck.",
        " ",
        "<ce>                               A Friend"
      ]
    },
    {
      "id": 1022,
      "lines": [
        "%pcn,",
        " ",
        "     You dont know me and I dont owe you any",
        " favors and even after this you dont owe me",
        " nothing, you unnderstand? I used to work for",
        " this =merchant_ by a name",
        " of _merchant_. Now %g was a",
        " crazy one, %g was. Always trying to find a",
        " way to get rich. And always quick to blame",
        " someone else when %g got caught with %g3",
        " hands in the cookie jar. That's how I got",
        " put away.",
        "     If I was you Id look to see if my old",
        " freind had something to do with the steeling",
        " at __qgiver_.",
        " ",
        "<ce>                               A Friend"
      ]
    },
    {
      "id": 1023,
      "lines": [
        "Dear %pcn,",
        " ",
        "     Please forgive this intrusion. I am",
        " quite certain that your mind is on other",
        " subjects than polite chitchat, so I will",
        " come right to the point. I do not believe",
        " that you were responsible for the burglary",
        " in __qgiver_, but unless",
        " you prove yourself innocent, you will be",
        " forevermore persecuted for it.",
        "     There is a =noble_",
        " of my acquaintance who I believe knows more",
        " about the affair than most. It may be that",
        " %g even arranged or even committed the",
        " crime. I can say no more, except that %g3",
        " name is _noble_ and %g lives",
        " in __noblehome_.",
        "     And one final thing: %g has very",
        " powerful friends. Do not face %g2 at a",
        " disadvantage.",
        " ",
        "<ce>                               A Friend"
      ]
    },
    {
      "id": 1024,
      "lines": [
        "Dear %pcn,",
        " ",
        "      Perhaps it would interest you to know",
        " that there is at least one person who doesn't",
        " think you did it. Or maybe I should say",
        " two people in __thiefhome_",
        " don't think you did it. Me and the one who",
        " did it -- a =thief_ who",
        " did do the burglary.",
        "      Now, the truth is that I don't have any",
        " proof, but _thief_, that's",
        " the =thief_, has done that",
        " kind of jewel-robbing before. %oth, %g",
        " even spent time in jail for it.",
        "      So, maybe _thief_ didn't",
        " do it. Maybe. But if %g didn't, I can tell",
        " you this -- %g knows more about who really",
        " did it than you do. So if you want to find",
        " out who did it and who's framing you, go",
        " find this _thief_ and",
        " ask %g2 some questions.",
        "<ce>                               A Friend"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                  \"It's you! You're the one who robbed",
        "<ce>                          __qgiver_! Guards!",
        "<ce>                                Guards!\"",
        "<ce>                                    ",
        "<ce>                _witness_ slips you a note as %g flees.",
        "                                     <--->",
        "<ce>                        \"It's the %ra who robbed",
        "<ce>                     __qgiver_! Somebody help me!\"",
        "<ce>                                    ",
        "<ce>                _witness_ slips you a note as %g flees."
      ]
    },
    {
      "id": 1026,
      "lines": [
        "%qdt:",
        " I received a letter",
        " from the Necromancers, telling me about",
        " the =witness_ who supposedly",
        " saw me in __qgiver_, stealing",
        " the _gem_. The person's name is",
        " _witness_ and %g frequents",
        " _inn_."
      ]
    },
    {
      "id": 1027,
      "lines": [
        "%qdt:",
        " The Agents of the",
        " Underking sent me a letter, identifying",
        " the =witness_ who said",
        " %g saw a %ra like me stealing",
        " the _gem_ from __qgiver_.",
        " _witness_ may be an innocent",
        " pawn or an agent of one of my enemies. I",
        " will not know until I speak with %g2",
        " at _inn_ here in",
        " __inn_."
      ]
    },
    {
      "id": 1028,
      "lines": [
        "%qdt:",
        " The Thieves Guild",
        " sent me a letter, letting me know that",
        " they know that I'm innocent of the",
        " burglary. They also mentioned the name",
        " of the =witness_ who",
        " said %g saw me stealing that _gem_.",
        " _witness_ frequents a",
        " tavern called _inn_.",
        " I should pay my respects."
      ]
    },
    {
      "id": 1029,
      "lines": [
        "%qdt:",
        " I received a letter",
        " from an anonymous friend, identifying",
        " a =priest_ named",
        " _priest_ as a possible",
        " agent behind the _gem_ burglary",
        " for which I've been framed."
      ]
    },
    {
      "id": 1030,
      "lines": [
        "%qdt:",
        " Someone sent me a",
        " letter about a =merchant_",
        " named _merchant_ who would",
        " be just the type to steal that _gem_",
        " and set me up to take the punishment."
      ]
    },
    {
      "id": 1031,
      "lines": [
        "%qdt:",
        " According to a letter",
        " I was sent anonymously, there is an aristocrat",
        " named _noble_ in __noblehome_",
        " who may know quite a bit about what really",
        " happened at __qgiver_."
      ]
    },
    {
      "id": 1032,
      "lines": [
        "%qdt:",
        " I was sent a letter",
        " from an anonymous source identifying",
        " someone named _thief_",
        " as a notorious jewel-thief living right",
        " in __thiefhome_. Even if %g",
        " didn't actually rob __qgiver_,",
        " a conference may reveal who did."
      ]
    },
    {
      "id": 1033,
      "lines": [
        "%pcn,",
        " ",
        "     Meet me at _withouse_",
        "\t  here in __withouse_.",
        " ",
        "<ce>                               _witness_"
      ]
    },
    {
      "id": 1034,
      "lines": [
        "%qdt:",
        " _witness_",
        " apparently slipped me a note when I",
        " talked to %g2 and %g called for the",
        " guards. I have been asked to meet %g2",
        " at a place called _withouse_."
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                      Thank %god you got my note.",
        "<ce>               I'm sorry about calling the guard, but I",
        "<ce>               couldn't be seen talking to you. Listen,",
        "<ce>                I can't talk long, but I know now that",
        "<ce>                you didn't do it. I told the truth when",
        "<ce>                      I said I saw a %ra like you",
        "<ce>                   stealing the _gem_ at __qgiver_,",
        "<ce>                but then I saw something else. There's",
        "<ce>                         this =merchant_ named",
        "<ce>                       _merchant_ who, I guess,",
        "<ce>               found out that you were in town and hired",
        "<ce>               someone who looks a lot like you to steal",
        "<ce>                      the _gem_ and hide it away.",
        "<ce>                If you want to clear your name, get the",
        "<ce>                        gem out of ___mondung_,",
        "<ce>                        where _merchant_ has it",
        "<ce>               stashed, or see if you can find any other",
        "<ce>                       evidence in _thiefhouse_,",
        "<ce>                      where _merchant_ hangs out.",
        "<ce>                      Now, I gotta go. Good luck."
      ]
    },
    {
      "id": 1036,
      "lines": [
        "<ce>                Listen, you gotta believe me. I really",
        "<ce>               saw a %ra like you take the _gem_, and I",
        "<ce>              thought it was you. But that's before I saw",
        "<ce>                   _noble_'s cousin in __noblehome_.",
        "<ce>              That kid looks almost exactly like you, and",
        "<ce>                     I happen to know that _noble_",
        "<ce>                    sent %g3 cousin to ___mondung_",
        "<ce>                just recently. It'd be a great place to",
        "<ce>                  stash a _gem_. The only other good",
        "<ce>                     choice would be _thiefhouse_,",
        "<ce>                     where _noble_ stays at night.",
        "<ce>               As soon as I saw that cousin, I knew you",
        "<ce>                were innocent. But you're going to have",
        "<ce>                to get the evidence yourself. I have to",
        "<ce>                      go now. Good luck, friend."
      ]
    },
    {
      "id": 1037,
      "lines": [
        "<ce>               I wasn't lying when I said I saw someone",
        "<ce>               who looked like you steal that _gem_ from",
        "<ce>                    __qgiver_. Then I saw that %ra",
        "<ce>                   again at _priesthome_, talking to",
        "<ce>                     _priest_, one of the priests",
        "<ce>                there. I overheard the two of them say",
        "<ce>                     something about ___mondung_,",
        "<ce>                   and I then followed that %ra down",
        "<ce>                         to _thiefhouse_. From",
        "<ce>                  there, the %ra went to ___mondung_.",
        "<ce>                 A few minutes later, you came into my",
        "<ce>                 tavern. No one will believe your and",
        "<ce>                       my word against _priest_.",
        "<ce>              You're going to have to find some evidence,",
        "<ce>                       either at ___mondung_ or",
        "<ce>                      _thiefhouse_ to clear your",
        "<ce>                   name. Now, I must go. Good luck."
      ]
    },
    {
      "id": 1038,
      "lines": [
        "<ce>               I guess you got my note. I'm really sorry",
        "<ce>                 all this happened, %pcf, but I really",
        "<ce>              did see someone who looked exactly like you",
        "<ce>                  steal the _gem_ from __qgiver_. The",
        "<ce>            person who did it was a master of disguise -- a",
        "<ce>                      master thief named _thief_.",
        "<ce>            Shortly after the burglary, I was walking past",
        "<ce>                      _thiefhouse_ when I heard a",
        "<ce>            voice which I recognized as the thief's, saying",
        "<ce>                something about a stash in ___mondung_.",
        "<ce>             When I saw who was speaking, I recognized the",
        "<ce>                     renowned _thief_. These days",
        "<ce>              %g is a respectable member of the community",
        "<ce>               and it will take evidence to convict %g2.",
        "<ce>              I can't help you there, but I imagine what",
        "<ce>                      you need is in _thiefhouse_",
        "<ce>                      and ___mondung_. Good luck."
      ]
    },
    {
      "id": 1039,
      "lines": [
        "<ce>                 You got my note, I see. Listen, %pcf,",
        "<ce>               I know that you didn't burgle __qgiver_,",
        "<ce>           but you have to understand that my life won't be",
        "<ce>           worth a silver if they see us talking. I work for",
        "<ce>                       _merchant_, which may not",
        "<ce>             mean anything to you, but believe you me, %g",
        "<ce>                 practically runs __merchanthome_. If",
        "<ce>             you want to clear your name and implicate my",
        "<ce>              boss, you're going to have to get some hard",
        "<ce>             evidence. If I were you, I'd either leave the",
        "<ce>                 region, or look for something on %g2",
        "<ce>                      at _thiefhouse_, %g3 house",
        "<ce>                  in town, or ___mondung_, %g3 secret",
        "<ce>              treasure trove. Now, I gotta go. You never",
        "<ce>                             saw me, %pcf."
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                  Listen and listen carefully, %pcf.",
        "<ce>            This is what happened. I witnessed the burglary",
        "<ce>                   at __qgiver_, but I knew that if",
        "<ce>           I told the truth about who really did it, no one",
        "<ce>           would believe me and I'd probably get hanged for",
        "<ce>            treason. So, I told everyone a stranger did it.",
        "<ce>            Specifically, you. The real burglar is someone",
        "<ce>                      beyond suspicion -- _noble_",
        "<ce>               of the royal house of %reg. You're going",
        "<ce>             to need some evidence to prove it and I'm not",
        "<ce>             going to stick my neck out any more. The only",
        "<ce>            other thing I can tell you is that, during the",
        "<ce>                       weekends, _noble_ spends",
        "<ce>                      %g3 time at ___mondung_ and",
        "<ce>                      at night, at _thiefhouse_.",
        "<ce>            Hope you can find some evidence in one of those",
        "<ce>                   places. Good luck and I'm sorry."
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                   Hi, %pcf. I couldn't talk to you",
        "<ce>             at the tavern -- it was too public. I really",
        "<ce>              was a witness of the burglary at __qgiver_.",
        "<ce>           In fact, I did it. But the one who paid me to do",
        "<ce>           it and the one who said I should blame a stranger",
        "<ce>                        for it was _priest_, a",
        "<ce>                    priest of ==priest_. Obviously,",
        "<ce>            no one's going to believe you if you just come",
        "<ce>            out and say it. You're going to need evidence.",
        "<ce>                I can tell you that I stashed the _gem_",
        "<ce>                  in a place called ___mondung_, but",
        "<ce>           just getting the gem back isn't going to convince",
        "<ce>                   anyone. Check out _thiefhouse_ --",
        "<ce>                  _priest_ spends a lot of time there",
        "<ce>             at night. Maybe you can find something on %g2",
        "<ce>              there. Now, I have to go. I'll deny all of",
        "<ce>                   this conversation, but right now,",
        "<ce>                       I'll wish you good luck."
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                  No, I know you didn't do it, %pcf.",
        "<ce>                    It was a =thief_ by the name of",
        "<ce>                 _thief_. Most people in __thiefhouse_",
        "<ce>            know %g used to be a thief, but they all think",
        "<ce>              %g's retired to a life of public service. I",
        "<ce>              can tell you %g hasn't. You see, %g picks a",
        "<ce>             stranger in town to blame all %g3 burglaries",
        "<ce>             on so %g remains above reproach. I'd love to",
        "<ce>             see %g2 caught, but you're going to need some",
        "<ce>               hard evidence. Most nights %g stays at a",
        "<ce>                      place called _thiefhouse_,",
        "<ce>             so I'd look either there or %g3 old hideout,",
        "<ce>                     ___mondung_. Watch yourself,",
        "<ce>                         %pcf, and good luck."
      ]
    },
    {
      "id": 1043,
      "lines": [
        "%qdt:",
        " _witness_",
        " told me that _merchant_",
        " was really responsible for the burglary,",
        " but I'll need hard evidence to convince",
        " anyone. I may need to go to both",
        " _thiefhouse_ and",
        " ___mondung_ to find all",
        " I need."
      ]
    },
    {
      "id": 1044,
      "lines": [
        "%qdt:",
        " _witness_",
        " told me that a noble, _noble_",
        " actually engineered the burglary, but, as",
        " %g is so far above suspicion, I'll need",
        " to find some evidence. The two places",
        " suggested were _thiefhouse_,",
        " where _noble_ frequents at",
        " night, and ___mondung_."
      ]
    },
    {
      "id": 1045,
      "as": "QuestTimeLapse",
      "lines": [
        "%qdt:",
        " _witness_",
        " confessed that %g knew who committed the",
        " burglary and that it wasn't me. On the other",
        " hand, _priest_, the true",
        " engineer behind it, will be difficult to",
        " convict. The two places where I might find",
        " evidence, _witness_ says,",
        " are _thiefhouse_ and",
        " ___mondung_."
      ]
    },
    {
      "id": 1046,
      "lines": [
        "%qdt:",
        " _thief_,",
        " a notorious but supposedly retired jewel",
        " thief was responsible for the burglary for",
        " which I've been framed, at least, according",
        " to _witness_. Further,",
        " %g says, _thief_ is now",
        " so well-respected, I'll need hard evidence",
        " to convict %g2. I might be able to find",
        " this evidence in _thiefhouse_",
        " or ___mondung_, or both places."
      ]
    },
    {
      "id": 1047,
      "lines": [
        "<ce>                          You have found the",
        "<ce>                            _gem_ that was",
        "<ce>                        stolen from __qgiver_."
      ]
    },
    {
      "id": 1048,
      "lines": [
        "_merchant_",
        " __merchanthome_",
        " ",
        " Dear _merchant_,",
        " ",
        "      I hope everything in __merchanthome_",
        " is fine and that you and your family are in good",
        " health. The weather, I understand, is clement,",
        " so I must commend you on ordering it for my",
        " visit.",
        "      On to business. You mentioned in your last",
        " letter that you were interested in a discount",
        " for my services because the _gem_ is not",
        " of top quality and you have already found a",
        " convenient scapegoat for the crime. I agree to",
        " your terms, provided that you make certain that",
        " this %ra mercenary is the fool you",
        " suggest. If the worm turns, you know as well as",
        " I do, that it's every man for himself. And if",
        " that =priest_ _priest_",
        " gets involved, %g can destroy the whole affair.",
        "      I will see you soon, my friend.",
        "<ce>                                 -- %n"
      ]
    },
    {
      "id": 1049,
      "lines": [
        "_noble_",
        " __noblehome_",
        " ",
        " My Darling _noble_,",
        " ",
        "    What a crafty, wicked thing you are. Don't",
        " think for a minute that I didn't suspect you",
        " were behind poor _qgiver_'s",
        " misfortune. It was very sweet of you to get",
        " the _gem_ I wanted, but I somehow",
        " thought that you were going to pay for it.",
        "    I don't want you to think I'm unappreciative,",
        " my dearest darling, but if that _gem_",
        " is taken out of ___mondung_",
        " and anyone traces it to me, you won't even be",
        " able to count how many fingers'll be pointing",
        " at you. I'd watch out particularly for that",
        " nasty little _thief_.",
        " This is the sort of blackmail %g'd love.",
        "    Nevertheless, the _gem_ was a very",
        " sweet thought and I thank you.",
        "<ce>                                 Love,",
        "<ce>                                  %n"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "_priest_",
        " __priesthome_",
        " ",
        " Dear _priest_,",
        " ",
        "      Ignore my last letter where I applauded you",
        " for your enormous contribution to ==priest_.",
        " That _gem_ that you said was a donation",
        " was stolen from _qgiver_. If",
        " it becomes known that the gem was stolen for our",
        " temple, our prestige in %reg would",
        " greatly suffer. _noble_ already",
        " hates us, and with %g3 influence on the royal",
        " family, ==priest_ will have",
        " much for which to answer.",
        "      We will discuss at our next meeting what",
        " appropriate castigation this situation merits.",
        " Do not think of challenging the temple.",
        " ",
        "<ce>                          Yours Regretfully,",
        "<ce>                                  %n",
        "<ce>                               ==priest_"
      ]
    },
    {
      "id": 1051,
      "lines": [
        "_thief_",
        " __thiefhome_",
        " ",
        " My Dear _thief_,",
        " ",
        "    So, you're back in business, are you? When I",
        " heard about the affair at __qgiver_,",
        " I had a pleasant rush of nostalgia. Shall I ever",
        " fully forget the good old days when the two of us",
        " were partners? Surely no more than I shall forget",
        " when you framed me for a jewelry job in precisely",
        " the same way you're framing that %ra",
        " mercenary. That was at _merchant_'s",
        " business, wasn't it?",
        "    Don't worry, this is not a blackmail note. I",
        " will not tell anyone a word ... unless, of course,",
        " they ask. Naturally, my memory may fade should you",
        " tell me where in ___mondung_",
        " you hide that _gem_.",
        "    Please write back with your own reminiscences.",
        " ",
        "<ce>                                  %n"
      ]
    },
    {
      "id": 1052,
      "lines": [
        "<ce>                This does seem to be some incriminating",
        "<ce>                evidence. Hopefully you can locate some",
        "<ce>                 friend of _qgiver_ who can convince %g2",
        "<ce>                 to come out of hiding after reading it."
      ]
    },
    {
      "id": 1053,
      "lines": [
        "<ce>                   _noble_ was behind that burglary?",
        "<ce>             Well, well, well. Here's what you need to do.",
        "<ce>              I'll talk to %g3 family -- they'll be eager",
        "<ce>                to defuse this situation as cleanly as",
        "<ce>                    possible. You get the _gem_ to",
        "<ce>                       _qgiver_ in __qgiver_, so",
        "<ce>                  %g's happy. What an amateur burglar",
        "<ce>                           that _noble_ is."
      ]
    },
    {
      "id": 1054,
      "lines": [
        "<ce>                       So _thief_ was behind the",
        "<ce>               burglary that nearly ruined my business,",
        "<ce>              eh? And now %g's trying to frame you. Well,",
        "<ce>                I'll speak to the authorities and this",
        "<ce>                 friend of %g3. All I need from you is",
        "<ce>                   that _gem_. Bring it to _qgiver_",
        "<ce>                     in __qgiver_ and that'll not",
        "<ce>                   only clear you, but improve your",
        "<ce>                         reputation with %g2."
      ]
    },
    {
      "id": 1055,
      "lines": [
        "<ce>                   Blessed %god, this is no forgery!",
        "<ce>                   The writer is correct. _merchant_",
        "<ce>                   has reason to fear me. ==priest_",
        "<ce>                   will see to it that _merchant_ is",
        "<ce>          brought to the proper authorities, but we must see",
        "<ce>           to it that you are not considered to be any kind",
        "<ce>                  of accomplice. If you get the _gem_",
        "<ce>                   and bring it to _qgiver_, we can",
        "<ce>              be assured of %g3 goodwill, which we need.",
        "<ce>                        Hurry to __qgiver_ with",
        "<ce>                           that _gem_, %pcf."
      ]
    },
    {
      "id": 1056,
      "lines": [
        "<ce>                    You got this out of _priest_'s",
        "<ce>                      cell in _thiefhouse_? %oth,",
        "<ce>                  it's priceless! Quickly, now, %pcf,",
        "<ce>                      get that _gem_ to _qgiver_",
        "<ce>                 and I'll spread the word around that",
        "<ce>                      the true thief of __qgiver_",
        "<ce>                       is a priest of ==priest_!"
      ]
    },
    {
      "id": 1057,
      "lines": [
        "<ce>                      You're the thief _witness_",
        "<ce>                     told everyone about! Guards!",
        "                                     <--->",
        "<ce>                         Guards! It's the %ra",
        "<ce>                         _witness_ identified",
        "<ce>                             as the thief!",
        "                                     <--->",
        "<ce>                      I have nothing to say to a",
        "<ce>                     common jewel thief. _witness_",
        "<ce>                    told me all about you. Guards!",
        "<ce>                                Guards!"
      ]
    },
    {
      "id": 1058,
      "lines": [
        "<ce>                         You mindless %ra! Why",
        "<ce>                  couldn't you be content with being",
        "<ce>                        a scapegoat? _guard4_!",
        "                                     <--->",
        "<ce>                       Why couldn't you just get",
        "<ce>                 out of %reg and have left everything",
        "<ce>                           alone, %ra? %oth,",
        "<ce>                         you'll wish you had!"
      ]
    },
    {
      "id": 1059,
      "lines": [
        "%qdt:",
        " The true thief will be exposed and punished,",
        " but first I need to get the _gem_",
        " back to _qgiver_ in __qgiver_."
      ]
    },
    {
      "id": 1060,
      "lines": [
        "<ce>                 After all this time, there is nothing",
        "<ce>             you can do easily to salvage your reputation",
        "<ce>                          in ___qgiver_. You",
        "<ce>                would be best to give the place a wide",
        "<ce>                         berth for some time."
      ]
    },
    {
      "id": 1061,
      "lines": [
        "%qdt:",
        " I was informed that someone named",
        " _witness_ has been blaming me",
        " for the theft of the _gem_.",
        " I should search for this person."
      ]
    },
    {
      "id": 1091,
      "lines": [
        "%qdt:",
        " I met with _witness_ who",
        " told me that the one behind the stolen _gem_",
        " is indeed _merchant_. %G spends",
        " %g3 nights at home, in _thiefhouse_",
        " of ___thiefhouse_,",
        " and has a stash at ___mondung_.",
        " I may get out of this mess yet."
      ]
    },
    {
      "id": 1092,
      "lines": [
        "%qdt:",
        " I met with _witness_ who",
        " told me that the one behind the stolen _gem_",
        " is indeed _noble_. %G spends",
        " %g3 nights at home, in _thiefhouse_",
        " of ___thiefhouse_,",
        " and has a stash at ___mondung_.",
        " I may get out of this mess yet."
      ]
    },
    {
      "id": 1093,
      "lines": [
        "%qdt:",
        " I met with _witness_ who",
        " told me that the one behind the stolen _gem_",
        " is indeed _priest_. %G spends",
        " %g3 nights at home, in _thiefhouse_",
        " of ___thiefhouse_,",
        " and has a stash at ___mondung_.",
        " I may get out of this mess yet."
      ]
    },
    {
      "id": 1094,
      "lines": [
        "%qdt:",
        " I met with _witness_ who",
        " told me that the one behind the stolen _gem_",
        " is indeed _thief_. %G spends",
        " %g3 nights at home, in _thiefhouse_",
        " of ___thiefhouse_,",
        " and has a stash at ___mondung_.",
        " I may get out of this mess yet."
      ]
    },
    {
      "id": 1100,
      "lines": [
        "<ce>              You notice _qgiver_ sneak out of the door."
      ]
    }
  ],
  "order": [
    "cast:_necromancerletter_",
    "cast:_underkingletter_",
    "cast:_thievesguildletter_",
    "cast:_antipriestletter_",
    "cast:_antimerchantletter_",
    "cast:_antinobleletter_",
    "cast:_antithiefletter_",
    "cast:_gem_",
    "cast:_almightyletter_",
    "cast:_thiefevidenceletter_",
    "cast:_merchantevidenceletter_",
    "cast:_priestevidenceletter_",
    "cast:_nobleevidenceletter_",
    "cast:_reward_",
    "cast:_qgiver_",
    "cast:_priest_",
    "cast:_noble_",
    "cast:_merchant_",
    "cast:_thief_",
    "cast:_witness_",
    "task:0",
    "task:1",
    "cast:_tg_",
    "cast:_mondung_",
    "cast:_thiefhouse_",
    "cast:_withouse_",
    "cast:_inn_",
    "cast:_merchanthome_",
    "cast:_noblehome_",
    "cast:_priesthome_",
    "cast:_thiefhome_",
    "cast:_letterarrivaltime_",
    "cast:_questtimelimit_",
    "cast:_delay_",
    "cast:_guard_",
    "cast:_guard2_",
    "cast:_guard3_",
    "cast:_guard4_",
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
    "task:22",
    "task:23",
    "task:24",
    "task:25",
    "task:26",
    "task:27",
    "task:28",
    "task:29",
    "task:30",
    "task:31",
    "task:32",
    "task:33",
    "task:34",
    "task:35",
    "task:36",
    "task:37",
    "task:38",
    "task:39",
    "task:40",
    "task:41",
    "task:42",
    "task:43",
    "task:44",
    "task:45",
    "task:46",
    "task:47",
    "task:48",
    "task:49",
    "task:50",
    "task:51",
    "task:52",
    "task:53",
    "task:54",
    "task:55",
    "task:56",
    "task:57",
    "task:58",
    "task:59",
    "task:60",
    "task:61",
    "task:62",
    "task:63",
    "task:64",
    "task:65",
    "task:66"
  ]
};
