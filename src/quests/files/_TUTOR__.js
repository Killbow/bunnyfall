// Translated from vendor/dfu-quests/Quests/_TUTOR__.txt by tools/questTranslate.mjs. Edit this file, not the script.

export default {
  "slug": "_TUTOR__",
  "title": "Tutorial",
  "switch": "quests.main",
  "from": "vendor/dfu-quests/Quests/_TUTOR__.txt",
  "cast": {
    "_page1_": {
      "clock": "00:02"
    },
    "_page2_": {
      "clock": "00:03"
    },
    "_page3_": {
      "clock": "00:02"
    },
    "_page4_": {
      "clock": "00:01"
    },
    "_page5_": {
      "clock": "00:02"
    },
    "_page6_": {
      "clock": "00:03"
    },
    "_page6a_": {
      "clock": "00:09"
    },
    "_page7_": {
      "clock": "00:01"
    },
    "_page8_": {
      "clock": "00:01"
    },
    "_page11_": {
      "clock": "00:09"
    },
    "_page12_": {
      "clock": "00:03"
    },
    "_page13_": {
      "clock": "00:02"
    },
    "_page14_": {
      "clock": "00:02"
    },
    "_page15_": {
      "clock": "00:02"
    }
  },
  "stages": [
    {
      "head": "Place pirateerHold permanent PirateerHold2",
      "do": []
    },
    {
      "head": null,
      "do": [
        "prompt 1010 yes _yes_ no _no_ "
      ]
    },
    {
      "head": "variable _exitstarter_",
      "do": []
    },
    {
      "head": "_yes_ task:",
      "do": [
        "pc at pirateerHold set _exitstarter_ ",
        "start timer _page1_ ",
        "say 1012"
      ]
    },
    {
      "head": "_page1_ task:",
      "do": [
        "prompt 1013 yes _yes1_ no _no_ "
      ]
    },
    {
      "head": "_yes1_ task:",
      "do": [
        "start timer _page2_ "
      ]
    },
    {
      "head": "_page2_ task:",
      "do": [
        "prompt 1015 yes _yes2_ no _no_ "
      ]
    },
    {
      "head": "_yes2_ task:",
      "do": [
        "start timer _page3_ "
      ]
    },
    {
      "head": "_page3_ task:",
      "do": [
        "prompt 1020 yes _yes3_ no _no_ "
      ]
    },
    {
      "head": "_yes3_ task:",
      "do": [
        "start timer _page4_ "
      ]
    },
    {
      "head": "_page4_ task:",
      "do": [
        "prompt 1025 yes _yes4_ no _no_"
      ]
    },
    {
      "head": "_yes4_ task:",
      "do": [
        "start timer _page5_"
      ]
    },
    {
      "head": "_page5_ task:",
      "do": [
        "prompt 1030 yes _yes5_ no _no_ "
      ]
    },
    {
      "head": "_yes5_ task:",
      "do": [
        "start timer _page6_ "
      ]
    },
    {
      "head": "_page6_ task:",
      "do": [
        "prompt 1031 yes _yes6_ no _no_ "
      ]
    },
    {
      "head": "_yes6_ task:",
      "do": [
        "start timer _page6a_ "
      ]
    },
    {
      "head": "_page6a_ task:",
      "do": [
        "prompt 1035 yes _yes6a_ no _no_ "
      ]
    },
    {
      "head": "_yes6a_ task:",
      "do": [
        "start timer _page7_ "
      ]
    },
    {
      "head": "_page7_ task:",
      "do": [
        "prompt 1040 yes _yes7_ no _no_ "
      ]
    },
    {
      "head": "_yes7_ task:",
      "do": [
        "start timer _page8_ "
      ]
    },
    {
      "head": "_page8_ task:",
      "do": [
        "prompt 1041 yes _yes8_ no _no_ "
      ]
    },
    {
      "head": "variable _yes8_",
      "do": []
    },
    {
      "head": "_escape_ task:",
      "do": [
        "when _yes8_ and not _exitstarter_",
        "prompt 1042 yes _yes9_ no _no_ "
      ]
    },
    {
      "head": "variable _yes9_",
      "do": []
    },
    {
      "head": "_arrival_ task:",
      "do": [
        "when pc enters city",
        "start task _page10_"
      ]
    },
    {
      "head": "_page10_ task:",
      "do": [
        "prompt 1045 yes _yes10_ no _no_ "
      ]
    },
    {
      "head": "_yes10_ task:",
      "do": [
        "start timer _page11_ "
      ]
    },
    {
      "head": "_page11_ task:",
      "do": [
        "prompt 1047 yes _yes11_ no _no_ "
      ]
    },
    {
      "head": "_yes11_ task:",
      "do": [
        "start timer _page12_ "
      ]
    },
    {
      "head": "_page12_ task:",
      "do": [
        "prompt 1048 yes _yes12_ no _no_ "
      ]
    },
    {
      "head": "_yes12_ task:",
      "do": [
        "start timer _page13_ "
      ]
    },
    {
      "head": "_page13_ task:",
      "do": [
        "prompt 1050 yes _yes13_ no _no_ "
      ]
    },
    {
      "head": "_yes13_ task:",
      "do": [
        "start timer _page14_ "
      ]
    },
    {
      "head": "_page14_ task:",
      "do": [
        "prompt 1055 yes _yes14_ no _no_ "
      ]
    },
    {
      "head": "_yes14_ task:",
      "do": [
        "prompt 1056 yes _yes15_ no _no_"
      ]
    },
    {
      "head": "_yes15_ task:",
      "do": [
        "start timer _page15_ "
      ]
    },
    {
      "head": "_page15_ task:",
      "do": [
        "say 1057",
        "start task _no_"
      ]
    },
    {
      "head": "_no_ task:",
      "do": [
        "start quest 977 977 ",
        "end quest "
      ]
    }
  ],
  "messages": [
    {
      "id": 1006,
      "as": "RumorsPostfailure",
      "lines": [
        "I'll give you a hint %ra. If you want to succeed in magic, join the Mages Guild.",
        "                                     <--->",
        "A small tip for you. Put your money in the bank of %reg. Have them give you letters of credit. They hardly weigh a thing.",
        "                                     <--->",
        "Specialty shops are the best place to find unusual items.",
        "                                     <---> ",
        "They just passed a vagrancy law. You can't sleep in the streets. The guards even patrol outside the walls. You have to get a room at an Inn.",
        "                                     <--->",
        "Everyone should join a temple. The only question is what god is best for you? I'd check into them all.",
        "                                    <--->",
        "Things are really heating up in the city of Daggerfall. You should go there if you want adventure.",
        "                                     <--->",
        "I've heard that the royalty of Wayrest is stirring things up. It's a great opportunity for anyone with the guts to actually ask the king or queen for work.",
        "                                     <--->",
        "I've heard that Sentinel is a good place to earn quick gold and the opportunity for a bit of adventure. The royal family is hiring heroes for dangerous work."
      ]
    },
    {
      "id": 1010,
      "as": "QuestLogEntry",
      "lines": [
        "<ce>             Daggerfall Unity has an updated tutorial.",
        "<ce>             It will teach you the basics of gameplay.",
        "<ce>          Make sure to take notes on the info it presents.",
        "<ce>                 Do you want to use this tutorial?"
      ]
    },
    {
      "id": 1012,
      "lines": [
        "<ce>                           Page 1",
        "<ce>                                    ",
        "<ce>           The very first thing you want to do is to check",
        "<ce>           your controls. Press Escape and click on Controls.",
        "<ce>           The most important ones for now are movement (WASD)",
        "<ce>           and Swing Weapon (right mouse click by default).",
        "<ce>           Attacking may involve holding the Swing Weapon button",
        "<ce>           down and moving the mouse, OR clicking the Swing Weapon",
        "<ce>           button, OR holding it down. This can be changed",
        "<ce>           in the Advanced section of the Controls screen.",
        "<ce>           ",
        "<ce>           Make sure your controls are acceptable,",
        "<ce>           and another message will appear in 10 seconds."
      ]
    },
    {
      "id": 1013,
      "lines": [
        "<ce>                           Page 2",
        "<ce>                                    ",
        "<ce>          Now press F6 to open your inventory. Equip any armor",
        "<ce>           available to you, and the best weapon you have.",
        "<ce>           \"Best weapon\" refers to a weapon that your character is skilled in,",
        "<ce>           and/or is a very strong material (e.g. Elven, Dwarven).",
        "<ce>           Without those two advantages, you will almost never hit enemies.",
        "<ce>           ",
        "<ce>           (Next message in 15 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1015,
      "lines": [
        "<ce>                           Page 3",
        "<ce>                                    ",
        "<ce>        Equipping a weapon requires a short delay. When it's ready,",
        "<ce>        press Z to bring it out. You can also use your fist if your",
        "<ce>        Hand-to-Hand skill is high. Practice some attacks with the",
        "<ce>        Swing Weapon button.",
        "<ce>           ",
        "<ce>           (Next message in 10 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1020,
      "lines": [
        "<ce>                           Page 4",
        "<ce>                                    ",
        "<ce>          Press R to rest when you need to regain health, stamina,",
        "<ce>        or magicka. Those indicators are at the bottom-left of the screen.",
        "<ce>          You don't need to rest right now, but remember it for later.",
        "<ce>           ",
        "<ce>           (Next message in 5 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1025,
      "lines": [
        "<ce>                           Page 5",
        "<ce>                                    ",
        "<ce>         Characters with magic available can also try casting spells,",
        "<ce>         though enemies will often resist them. Press Backspace",
        "<ce>         to open your spellbook, if you are a spellcaster. Double-click",
        "<ce>         on a spell to cast it.",
        "<ce>         ",
        "<ce>         Some spells require a target, while others are cast automatically",
        "<ce>         on yourself. If it's a targeted spell, use left mouse click",
        "<ce>         to fire it after it's cast. Use Q to re-cast the most recent",
        "<ce>         spell, so you can rapid-fire spells as needed.",
        "<ce>           ",
        "<ce>           (Next message in 10 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1030,
      "lines": [
        "<ce>                           Page 6",
        "<ce>                                    ",
        "<ce>         If you haven't saved the game yet, do so now. Press Escape and",
        "<ce>         click on Save Game. The Quicksave button, defined in",
        "<ce>         Controls -> Advanced (at the bottom of the Controls screen)",
        "<ce>         is something you can also use to save.",
        "<ce>           ",
        "<ce>           (Next message in 10 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1031,
      "lines": [
        "<ce>                         Page 7",
        "<ce>           ",
        "<ce>           Your first step to escaping this cave is to exit this room.",
        "<ce>           Go down the hallway opposite the campfire.",
        "<ce>           After the turn, you will find a door resembling a brick wall.",
        "<ce>           Click on the door to open it. Beyond, you will see a small room",
        "<ce>           with a rat, and a treasure pile on an altar.",
        "<ce>           ",
        "<ce>           Clicking on the treasure pile will open the inventory.",
        "<ce>           You will see the treasure pile's contents on the right side",
        "<ce>           of the inventory screen. With the \"Remove\" option highlighted,",
        "<ce>           click on the items to grab them for yourself.",
        "<ce>           ",
        "<ce>           You can also loot enemies after killing them,",
        "<ce>            but the rat will have no treasure.",
        "<ce>           ",
        "<ce>           (Next message in 45 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1035,
      "lines": [
        "<ce>                           Page 8",
        "<ce>                                    ",
        "<ce>         Continue through the dungeon. You can choose to fight",
        "<ce>        or escape from the enemies.",
        "<ce>                                    ",
        "<ce>         You will need weapons made of stronger materials to hit",
        "<ce>         some monsters. The upcoming imp monster can't be hurt with",
        "<ce>         iron weapons. You need steel or stronger to hurt it.",
        "<ce>         Your fists will also work, but you need",
        "<ce>         a high Hand-to-Hand skill before it will succeed.",
        "<ce>           ",
        "<ce>           (Next message in 5 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1040,
      "lines": [
        "<ce>                           Page 9",
        "<ce>                                    ",
        "<ce>         Some monsters are stronger than you. You can escape from them",
        "<ce>         without consequence. If an enemy is giving you a lot of trouble,",
        "<ce>         run away and leave it behind. Character growth is tied to skill",
        "<ce>         usage, rather than killing challenging enemies.",
        "<ce>           ",
        "<ce>           (Next message in 5 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1041,
      "lines": [
        "<ce>                           Page 10",
        "<ce>         ",
        "<ce>         Some objects can be interacted with. In the main hall of this",
        "<ce>        dungeon, you will find a throne with a lever next to it.",
        "<ce>        When you see the lever, click on it to raise the throne",
        "<ce>        like an elevator. Other dungeons will have objects",
        "<ce>         with more effects, such as wheels and secret switches.",
        "<ce>",
        "<ce>         To escape this dungeon, you need to look for a dark, stone",
        "<ce>        archway set into a wall, about the same height as you.",
        "<ce>        When you click on it, you will exit the dungeon and arrive",
        "<ce>        outdoors.",
        "<ce>           ",
        "<ce>           (Next message when you exit the dungeon. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1042,
      "lines": [
        "<ce>                           Page 11",
        "<ce>                                    ",
        "<ce>         The world of Daggerfall is immense",
        "<ce>         and generally can't be traveled in real time.",
        "<ce>         ",
        "<ce>         Open the travel map (normally by pressing V).",
        "<ce>        The region that you are in is highlighted in red.",
        "<ce>         Click on that region and you get a focused map.",
        "<ce>        Click FIND and type in DAGGERFALL.",
        "<ce>         ",
        "<ce>           For now, keep the travel settings on CAUTIOUSLY and INNS.",
        "<ce>               These settings will ensure you arrive in the morning.",
        "<ce>             You do not want to arrive in Daggerfall City at night.",
        "<ce>           ",
        "<ce>           (Next message when you travel to a city. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1045,
      "lines": [
        "<ce>                           Page 12",
        "<ce>    ",
        "<ce>    Find a townsperson nearby. Press F4 to set your mode",
        "<ce>        to Dialogue, and then click on the person. You will",
        "<ce>        enter a conversation window. You can use the window",
        "<ce>        to ask for directions to places. If a person is unfriendly or",
        "<ce>    doesn't know, find another peasant.",
        "<ce>    ",
        "<ce>    Once a peasant tells you what direction a building is in,",
        "<ce>        you can keep repeating the request until they mark it",
        "<ce>        on your map. This is very important for finding",
        "<ce>    locations easily in a large city like this one.",
        "<ce>           ",
        "<ce>           (Next message in 45 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1047,
      "lines": [
        "<ce>                          Page 13",
        "<ce>  ",
        "<ce>    The conversation window also has options for",
        "<ce>        finding people and asking for news,",
        "<ce>    including for local quests as \"Work.\" Look at the top-left",
        "<ce>        corner of the conversation window when it's open to see",
        "<ce>        the different topics you can ask about.",
        "<ce>           ",
        "<ce>           (Next message in 15 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1048,
      "lines": [
        "<ce>                          Page 14",
        "<ce>  ",
        "<ce>       If you gained treasure in the starting dungeon,",
        "<ce>        you will want to sell it. A pawn shop is most useful",
        "<ce>        for this, though general stores and armorsmiths",
        "<ce>       can also buy some kinds of goods. Find one such store",
        "<ce>        somewhere in town. You can ask peasants for directions",
        "<ce>        to them, or press F3 to change to Info mode, and click",
        "<ce>        on the buildings to learn what they are from a distance.",
        "<ce>       ",
        "<ce>       General stores open at 6 AM. Pawn shops and armorsmiths",
        "<ce>        open later. Check the current time in-game (usually the 'i' key).",
        "<ce>        If the stores are still closed, press the Rest button",
        "<ce>        to loiter (not rest) until they open.",
        "<ce>       ",
        "<ce>       Note that if you loiter right now,",
        "<ce>        the next tutorial message will appear immediately.",
        "<ce>       ",
        "<ce>           (Next message in 10 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1050,
      "lines": [
        "<ce>                          Page 15",
        "<ce>                                    ",
        "<ce>      Most characters want to join at least one guild.",
        "<ce>        As you rise in rank in a guild, you get more benefits.",
        "<ce>        To rise in rank, you must improve skills the guild",
        "<ce>        cares about, and perform quests on a regular basis",
        "<ce>        to improve your reputation with them.",
        "<ce>                                    ",
        "<ce>        All spellcasters should join the Mages Guild. Fighter type",
        "<ce>        characters can join the Fighters Guild and a knightly order.",
        "<ce>        You can also pick a temple to join.",
        "<ce>        ",
        "<ce>        You can only be a member of one temple and one knightly order. ",
        "<ce>                                    ",
        "<ce>         There are other, hidden, guilds in the game as well.",
        "<ce>           ",
        "<ce>           (Next message in 10 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1055,
      "lines": [
        "<ce>                          Page 16",
        "<ce>                                    ",
        "<ce>        The last task of all is to find a quest.",
        "<ce>        Daggerfall's quests are radiant, choosing locations",
        "<ce>        around you as places where things will happen.",
        "<ce>  ",
        "<ce>        Guild quests can be the most beneficial ones,",
        "<ce>        so they may be a priority for you.",
        "<ce>        After you have joined a guild, find someone inside the",
        "<ce>        guild building with the button \"Get Quest.\"",
        "<ce>         Accept or reject the quest you are given.",
        "<ce>        Rejecting a quest has no consequences, so long as",
        "<ce>        it's unrelated to the main story.",
        "<ce>",
        "<ce>     (Next message will appear immediately. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1056,
      "lines": [
        "<ce>             Page 17",
        "<ce>",
        "<ce>  Many quests will send you to other towns.",
        "<ce>  If they do, enter your logbook (normally L) and click",
        "<ce>  on the quest log entry about that quest.",
        "<ce>        Many times, it will automatically plan",
        "<ce>  travel to your quest destination.",
        "<ce>        Otherwise, you can open the travel screen",
        "<ce>  and choose the location yourself.",
        "<ce>  ",
        "<ce>  You can also find quests among random townspeople.",
        "<ce>        Click on people in taverns, who tend to",
        "<ce>  have quests. You can also get them from shopkeepers",
        "<ce>        with the \"Talk\" button.",
        "<ce>  Asking for \"Any work?\" can lead you to possible questgivers.",
        "<ce>           ",
        "<ce>           (Next message in 10 seconds. Press No to end tutorial.)"
      ]
    },
    {
      "id": 1057,
      "lines": [
        "<ce>       This is the end of the tutorial. Daggerfall is a game with many",
        "<ce>       unique and intricate mechanics, so learn from other players",
        "<ce>       about the game's quirks. You can also add mods to the game",
        "<ce>       once you understand the basic mechanics.",
        "<ce>       ",
        "<ce>       Welcome to your new obsession..."
      ]
    }
  ],
  "order": [
    "task:0",
    "cast:_page1_",
    "cast:_page2_",
    "cast:_page3_",
    "cast:_page4_",
    "cast:_page5_",
    "cast:_page6_",
    "cast:_page6a_",
    "cast:_page7_",
    "cast:_page8_",
    "cast:_page11_",
    "cast:_page12_",
    "cast:_page13_",
    "cast:_page14_",
    "cast:_page15_",
    "task:1",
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
    "task:37"
  ]
};
