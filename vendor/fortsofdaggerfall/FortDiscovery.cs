using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DaggerfallWorkshop.Game.UserInterface;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // Finding the hidden forts (0.26.0, owner item 6). Every source marks a fort the player has not found on the map and in the
    // notebook, never one already known; each can be turned off (Discovery settings).
    // - Sightings: passing within a map tile of a hidden fort ("You spot a fort to the north-east: Fort X").
    // - Fort maps: general stores and booksellers stock a map of the region's forts (item 7361); using it marks up to three.
    // - Rumours: taverns add a rumour of a hidden enemy fort nearby to Daggerfall's rumour mill; hearing it marks the fort.
    // - Prisoner tips: a freed prisoner who thanks you at an inn may also name an enemy fort (PrisonerTips, in percent).
    // - Freed bandits in friendly keeps name one too (FortCages.cs).
    public static class FortDiscovery
    {
        public static bool Sightings = true, Maps = true, Rumours = true;
        public static int PrisonerTips = 50;
        static Vector2Int lastPixel = new Vector2Int(-1, -1);
        static DaggerfallTalkWindow talk;

        internal static void Init()
        {
            DaggerfallUnity.Instance.ItemHelper.RegisterCustomItem(FortMapItem.Template, ItemGroups.None, typeof(FortMapItem));
            PlayerEnterExit.OnTransitionInterior += args => { try { Interior(); } catch (System.Exception e) { Debug.LogWarning("[Forts] Discovery: " + e.Message); } };
            DaggerfallUI.UIManager.OnWindowChange += (sender, args) => { try { WindowChanged(); } catch (System.Exception e) { Debug.LogWarning("[Forts] Discovery: " + e.Message); } };
        }

        internal static bool Known(int id) { return GameManager.Instance.PlayerGPS.HasDiscoveredLocation(FortMod.SiteMapId(id) & 0x000fffff); }
        internal static Vector2Int Pixel(int id) { int m = FortMod.SiteMapId(id) & 0x000fffff; return new Vector2Int(m % 1000, m / 1000); }
        // Marks a fort; returns its name, or null if it is unknown to the world data.
        internal static string Reveal(int id, string note)
        {
            DFLocation location;
            if (!FortMod.Instance.Find(out location, id)) return null;
            GameManager.Instance.PlayerGPS.DiscoverLocation(location.RegionName, location.Name);
            if (note != null) GameManager.Instance.PlayerEntity.Notebook.AddNote(note.Replace("%f", location.Name));
            Debug.Log("[Forts] Discovered " + location.Name + " (" + (note ?? "") + ")");
            return location.Name;
        }
        static Vector2Int Here { get { var p = GameManager.Instance.PlayerGPS.CurrentMapPixel; return new Vector2Int(p.X, p.Y); } }
        static string Toward(int id, Vector2Int from) { var p = Pixel(id); return FortCages.Direction(p.x - from.x, p.y - from.y); }

        // --- Sightings (every frame from FortMod; work only when the player's map pixel changes) ----------------------------
        internal static void Watch()
        {
            if (!Sightings || !GameManager.Instance.IsPlayingGame() || GameManager.Instance.PlayerEnterExit.IsPlayerInside) return;
            var here = Here; if (here == lastPixel) return; lastPixel = here;
            foreach (int id in FortMod.SiteIds)
            {
                var p = Pixel(id);
                if (Mathf.Max(Mathf.Abs(p.x - here.x), Mathf.Abs(p.y - here.y)) > 1 || Known(id)) continue;
                string toward = Toward(id, here);
                string name = Reveal(id, "I spotted %f from the road, " + FortCages.Of(toward, "where I stood") + ".");
                if (name != null) DaggerfallUI.AddHUDText((toward == "close by" ? "You spot a fort close by: " : "You spot a fort to the " + toward + ": ") + name + ".", 4);
                return;   // one at a time
            }
        }

        // --- Fort maps in shops; tavern rumours ---------------------------------------------------------------------------
        static void Interior()
        {
            var gm = GameManager.Instance; if (!gm.IsPlayingGame() || FortMod.Instance == null) return;
            var type = gm.PlayerEnterExit.BuildingType; string region = gm.PlayerGPS.CurrentRegionName;
            if (Maps && (type == DFLocation.BuildingTypes.GeneralStore || type == DFLocation.BuildingTypes.Bookseller)) StockMap(region);
            if (Rumours && type == DFLocation.BuildingTypes.Tavern) AddRumour(region);
        }
        internal static bool StockMap(string region)
        {
            if (!FortMod.SiteIds.Any(id => FortMod.SiteRegion(id) == region && !Known(id))) return false;
            var interior = GameManager.Instance.PlayerEnterExit.Interior; if (interior == null) return false;
            var shelves = interior.GetComponentsInChildren<DaggerfallLoot>().Where(l => l.ContainerType == LootContainerTypes.ShopShelves).ToList();
            if (shelves.Count == 0 || shelves.Any(s => Enumerable.Range(0, s.Items.Count).Any(i => s.Items.GetItem(i) is FortMapItem))) return false;
            shelves[Random.Range(0, shelves.Count)].Items.AddItem(FortMapItem.For(GameManager.Instance.PlayerGPS.CurrentRegionIndex));
            return true;
        }
        static List<TalkManager.RumorMillEntry> Mill()
        {
            var field = typeof(TalkManager).GetField("listRumorMill", BindingFlags.Instance | BindingFlags.NonPublic);
            return field == null ? null : field.GetValue(GameManager.Instance.TalkManager) as List<TalkManager.RumorMillEntry>;
        }
        internal static string AddRumour(string region)
        {
            var mill = Mill(); if (mill == null) return null;
            var here = Here;
            int id = FortQuests.Facts.Values.Where(f => f.Enemy && FortMod.SiteRegion(f.Id) == region && FortConquest.Holder(f.Id) == null && !Known(f.Id))
                .Select(f => f.Id).OrderBy(i => (Pixel(i) - here).sqrMagnitude).FirstOrDefault();
            if (id == 0) return null;
            string name = FortMod.SiteName(id);
            if (mill.Any(r => r.listRumorVariants != null && r.listRumorVariants.Any(v => v.Any(t => t.text != null && t.text.Contains(name))))) return name;
            string text = string.Format("They say a band holds {0}, {1}. Nobody goes near it now.", name, FortCages.Of(Toward(id, here), "here"));
            mill.Add(new TalkManager.RumorMillEntry
            {
                rumorType = TalkManager.RumorType.CommonRumor, faction1 = 0, faction2 = 0, regionID = GameManager.Instance.PlayerGPS.CurrentRegionIndex,
                timeLimit = DaggerfallUnity.Instance.WorldTime.DaggerfallDateTime.ToClassicDaggerfallTime() + 60 * 24 * 14,
                listRumorVariants = new List<TextFile.Token[]> { new[] { new TextFile.Token(TextFile.Formatting.Text, text) } }
            });
            return name;
        }
        // Closing a talk window: a hidden fort named in what was said is marked (the rumour was heard).
        static void WindowChanged()
        {
            var top = DaggerfallUI.UIManager.TopWindow;
            if (top is DaggerfallTalkWindow) { talk = (DaggerfallTalkWindow)top; return; }
            if (talk == null) return;
            var heard = talk; talk = null;
            if (!Rumours) return;
            var field = typeof(DaggerfallTalkWindow).GetField("listboxConversation", BindingFlags.Instance | BindingFlags.NonPublic);
            var box = field == null ? null : field.GetValue(heard) as DaggerfallWorkshop.Game.UserInterface.ListBox;
            if (box == null) return;
            var said = string.Join(" ", Enumerable.Range(0, box.Count).Select(i => box.GetItem(i).textLabel.Text).ToArray());
            Heard(said);
        }
        internal static int Heard(string said)
        {
            int marked = 0;
            foreach (int id in FortMod.SiteIds.ToList())
                if (!Known(id) && said.Contains(FortMod.SiteName(id)) && Reveal(id, "In a tavern I heard that a band holds %f.") != null) marked++;
            if (marked > 0) DaggerfallUI.AddHUDText(marked == 1 ? "You make a note of the fort you heard about." : "You make a note of the forts you heard about.", 3);
            return marked;
        }

        // --- A freed prisoner's tip (FortPrisoners.Reward) ----------------------------------------------------------------
        internal static string PrisonerTip(FortPrisoner p)
        {
            if (new System.Random(unchecked((int)(p.LoadId * 13 + 5))).Next(100) >= PrisonerTips) return null;
            int town = p.TownMapId & 0x000fffff; string where;
            string fort = FortCages.RevealEnemyFort(p.RegionName, new Vector2Int(town % 1000, town / 1000), out where);
            if (fort == null) return null;
            GameManager.Instance.PlayerEntity.Notebook.AddNote(string.Format("{0} told me of {1}, {2}.", p.Name, fort, where));
            return string.Format("One more thing: the band that took me has friends at {0}, {1}. It is on your map now.", fort, where);
        }
    }

    // A map of one region's forts, bought in a general store or bookseller's; reading it marks up to three of its hidden forts.
    public class FortMapItem : DaggerfallUnityItem
    {
        public const int Template = 42001;   // 7361 until 1.2.0
        public FortMapItem() : base(ItemGroups.MiscItems, Template) { }
        public int Region { get { return message; } }
        static string RegionName(int region) { var maps = DaggerfallUnity.Instance.ContentReader.MapFileReader; return region >= 0 && region < maps.RegionCount ? maps.GetRegionName(region) : "the region"; }
        public static FortMapItem For(int region) { var map = new FortMapItem(); map.message = region; return map; }
        public override string LongName { get { return "Map of the forts of " + RegionName(Region); } }
        public override bool IsStackable() { return false; }
        public override bool UseItem(ItemCollection collection)
        {
            string region = RegionName(Region);
            var hidden = FortMod.SiteIds.Where(id => FortMod.SiteRegion(id) == region && !FortDiscovery.Known(id)).Take(3).ToList();
            var names = hidden.Select(id => FortDiscovery.Reveal(id, "A map of " + region + "'s forts showed me %f.")).Where(n => n != null).ToList();
            var lines = new List<string> { "You study the map of the forts of " + region + "." };
            if (names.Count == 0) lines.Add("It shows nothing you do not already know.");
            else { lines.Add("Marked on your map:"); lines.AddRange(names); collection.RemoveItem(this); }
            DaggerfallUI.MessageBox(lines.ToArray());
            return true;
        }
        public override ItemData_v1 GetSaveData() { var data = base.GetSaveData(); data.className = GetType().ToString(); return data; }
    }
}
