using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // Owner (2026-11-15): the 0.19.0 features are spread across the forts at random, varied from fort to fort, so each new fort
    // has something new to find. They are dealt, not rolled: for every feature the forts are put in a shuffled order seeded by the
    // feature's name, and the first share of them get it. Every feature so has several homes, and a fort's mix is unlike its
    // neighbours'. FortLevel then keeps a fort's few dealt features that fit it and are switched on (Gimmicks settings).
    internal static class FortDeck
    {
        public const string MurderHoles = "MurderHoles", Rampart = "CollapsingRampart", Barricades = "Barricades",
            Caltrops = "Caltrops", Barrels = "RollingBarrels", RottenFloor = "RottenFloor", SpikePit = "SpikePit",
            Slaughterfish = "Slaughterfish", Tunnel = "EscapeTunnel", LeverPuzzle = "LeverPuzzle", Graveyard = "Graveyard",
            Kennels = "Kennels", TreasureMap = "TreasureMaps";
        public static readonly string[] Features = { MurderHoles, Rampart, Barricades, Caltrops, Barrels, RottenFloor, SpikePit,
            Slaughterfish, Tunnel, LeverPuzzle, Graveyard, Kennels };
        // Gimmicks settings: every feature has its own switch (TreasureMaps too); off means forts built afterwards lack it.
        public static readonly Dictionary<string, bool> Enabled = Features.Concat(new[] { TreasureMap }).ToDictionary(f => f, f => true);
        public static int CaptiveChance = 30;
        const float Share = 0.4f;

        internal static uint Mix(string feature, int id)
        {
            uint h = 2166136261u;
            foreach (char c in feature) h = (h ^ c) * 16777619u;
            h ^= unchecked((uint)id * 2654435761u); h ^= h >> 15; h *= 2246822519u; h ^= h >> 13;
            return h;
        }
        static readonly Dictionary<string, HashSet<int>> dealt = new Dictionary<string, HashSet<int>>();
        public static bool Dealt(string feature, int id)
        {
            HashSet<int> forts;
            if (!dealt.TryGetValue(feature, out forts))
            {
                var order = FortMod.SiteIds.OrderBy(i => Mix(feature, i)).ToList();
                dealt[feature] = forts = new HashSet<int>(order.Take(Mathf.CeilToInt(order.Count * Share)));
            }
            return forts.Contains(id);
        }
        public static bool On(string feature) { bool on; return Enabled.TryGetValue(feature, out on) && on; }
        // A fort's own features: dealt, switched on and fitting (fits), at most `cap`, the cap filled in the fort's own order.
        public static HashSet<string> For(int id, System.Func<string, bool> fits, int cap)
        {
            return new HashSet<string>(Features.Where(f => On(f) && Dealt(f, id) && fits(f)).OrderBy(f => Mix(f + "#", id)).Take(cap));
        }
        // Treasure maps: the dungeon forts with a plain keep (blueprint text: not a town, no special build, no conjurer or round
        // keep), in a shuffled order, taken three at a time; the first of each three hides the chest. Forts left over have no map.
        static Dictionary<int, int[]> mapSets;
        public static int[] MapSet(FortMod host, int id)
        {
            if (!On(TreasureMap)) return null;
            if (mapSets == null)
            {
                mapSets = new Dictionary<int, int[]>();
                var eligible = new List<int>();
                foreach (int site in FortMod.SiteIds)
                {
                    var asset = host.Assets.GetAsset<TextAsset>(FortMod.SiteAsset(site));
                    if (asset == null) continue;
                    string text = asset.text;
                    if (!System.Text.RegularExpressions.Regex.IsMatch(text, @"""Town"":\s*false")) continue;
                    if (System.Text.RegularExpressions.Regex.IsMatch(text, @"""Special"":\s*""\w")) continue;
                    if (System.Text.RegularExpressions.Regex.IsMatch(text, @"""KeepStyle"":\s*""(Conjurer|RoundDonjon)""")) continue;
                    eligible.Add(site);
                }
                var order = eligible.OrderBy(i => Mix("TreasureMap", i)).ToList();
                for (int k = 0; k + 2 < order.Count; k += 3)
                {
                    var set = order.Skip(k).Take(3).ToArray();
                    foreach (int i in set) mapSets[i] = set;
                }
            }
            int[] found; return mapSets.TryGetValue(id, out found) ? found : null;
        }
        // Captured soldiers (owner): a chance per fort, from the settings, fixed per fort.
        public static bool HasCaptive(int id) { return Mix("CapturedSoldier", id) % 100 < CaptiveChance; }
    }
}
