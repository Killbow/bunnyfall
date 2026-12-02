using System;
using System.Collections.Generic;

namespace DungeonTraps
{
    public enum TrapKind
    {
        Spikes,
        Arrows,
        Blade,
        Crusher,
        Boulder,
        Rockfall,
        Log,
        Glyph,
        Gas,
        SquareCeiling,
        RectCeiling,
        BearTrap,
        Dart,
        Alarm,
        Net,
        FlameJet,
        SpearWall,
        Chest,
        ClosingWalls,
        TrappedDoor,
    }

    // Never the type of a field in a mod class: DFU's runtime compiler cannot load those (use an int behind a property).
    public enum BoulderState { Waiting, Rolling, Broken, Disarmed }

    public enum DisarmResult { Disarmed, Failed, Triggered }

    /// <summary>
    /// Where traps go and how hard they hit, without Unity: points are float[3] (x, y, z) in metres.
    /// Tools~/test-rules.sh tests this file with plain Mono.
    /// </summary>
    public static class TrapRules
    {
        /// <summary>Metres between any two traps.</summary>
        public const float MinSpacing = 8f;
        /// <summary>No trap this close to the dungeon's entrance or start marker.</summary>
        public const float SafeRadius = 10f;
        /// <summary>No trap this close to a door, lever, moving platform or quest marker.</summary>
        public const float ClearRadius = 3f;

        public const int SpikeMin = 5, SpikeMax = 12;
        public const int ArrowMin = 4, ArrowMax = 9;
        public const int BladeMin = 8, BladeMax = 15;
        public const int CrusherMin = 20, CrusherMax = 35;
        public const int BoulderMin = 25, BoulderMax = 40;
        public const int RockfallMin = 10, RockfallMax = 20;
        public const int LogMin = 12, LogMax = 22;
        public const int GlyphMin = 10, GlyphMax = 18;
        public const int CeilingMin = 12, CeilingMax = 20;
        public const int BearMin = 6, BearMax = 12;
        public const int DartMin = 2, DartMax = 4;
        public const int FlameMin = 10, FlameMax = 18;
        public const int SpearMin = 9, SpearMax = 16;
        /// <summary>Metres within which the player may notice a hidden trap.</summary>
        public const float DetectRange = 6f;

        /// <summary>EnemyTriggers setting: monsters never set traps off, only near the player, or anywhere.</summary>
        public const int EnemiesNever = 0, EnemiesNearPlayer = 1, EnemiesAlways = 2;
        /// <summary>Near Player: a monster sets a trap off only this close (metres) to the player, DFU's enemy hearing range.</summary>
        public const float NearPlayerDistance = 25f;

        /// <summary>Whether a monster stepping on a trap this far from the player sets it off.</summary>
        public static bool EnemySetsOff(int mode, float distanceToPlayer)
        {
            return mode == EnemiesAlways || (mode == EnemiesNearPlayer && distanceToPlayer <= NearPlayerDistance);
        }

        /// <summary>
        /// Percent chance to notice a hidden trap when coming near it: 10 + half the Stealth skill + a fifth of Luck
        /// above 50 (or less below), +20 while sneaking; 5-95.
        /// </summary>
        public static int DetectChance(int stealth, int luck, bool sneaking)
        {
            int chance = 10 + stealth / 2 + (luck - 50) / 5 + (sneaking ? 20 : 0);
            return Math.Max(5, Math.Min(95, chance));
        }

        /// <summary>
        /// Indices of the candidates that get a trap: densityPercent of the candidates that are far enough from every
        /// safe and clear point, at least MinSpacing apart. The same seed and candidates (in any order) give the same
        /// sites, so a dungeon's traps are where they were last time.
        /// </summary>
        public static List<int> PickSites(int seed, IList<float[]> candidates, IList<float[]> safe, IList<float[]> clear, int densityPercent)
        {
            List<int> eligible = new List<int>();
            for (int i = 0; i < candidates.Count; i++)
            {
                if (!Near(candidates[i], safe, SafeRadius) && !Near(candidates[i], clear, ClearRadius))
                    eligible.Add(i);
            }
            // Sort by position so the scene's object order does not change the result.
            eligible.Sort(delegate (int a, int b) { return Compare(candidates[a], candidates[b]); });

            Random rng = new Random(seed);
            for (int i = eligible.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                int t = eligible[i];
                eligible[i] = eligible[j];
                eligible[j] = t;
            }

            int wanted = (int)Math.Round(eligible.Count * Math.Max(0, Math.Min(100, densityPercent)) / 100.0);
            List<int> picked = new List<int>();
            List<float[]> pickedPoints = new List<float[]>();
            foreach (int i in eligible)
            {
                if (picked.Count >= wanted)
                    break;
                if (Near(candidates[i], pickedPoints, MinSpacing))
                    continue;
                picked.Add(i);
                pickedPoints.Add(candidates[i]);
            }
            return picked;
        }

        public const int KindCount = 20;

        /// <summary>
        /// Cutting a trip wire in steal mode: a d100 roll of 96-100 is a fumble that sets the trap off; otherwise the wire
        /// is cut at or under the Pickpocket skill, counted as 5-95.
        /// </summary>
        public static DisarmResult Disarm(int skill, int roll)
        {
            if (roll >= 96)
                return DisarmResult.Triggered;
            return roll <= Math.Max(5, Math.Min(95, skill)) ? DisarmResult.Disarmed : DisarmResult.Failed;
        }

        /// <summary>
        /// One of the allowed kinds (indexed by TrapKind: fits the spot, switched on, under its maximum), each as
        /// likely; false if none is allowed and the spot stays empty.
        /// </summary>
        public static bool TryChooseKind(Random rng, bool[] allowed, out TrapKind kind)
        {
            List<TrapKind> kinds = new List<TrapKind>();
            for (int k = 0; k < allowed.Length && k < KindCount; k++)
                if (allowed[k])
                    kinds.Add((TrapKind)k);
            kind = TrapKind.Spikes;
            if (kinds.Count == 0)
                return false;
            kind = kinds[rng.Next(kinds.Count)];
            return true;
        }

        /// <summary>Health damage of one hit: the kind's range plus half the player's level, scaled by damagePercent; at least 1.</summary>
        public static int Damage(TrapKind kind, int playerLevel, int damagePercent, Random rng)
        {
            int min = SpikeMin, max = SpikeMax;
            if (kind == TrapKind.Arrows) { min = ArrowMin; max = ArrowMax; }
            else if (kind == TrapKind.Blade) { min = BladeMin; max = BladeMax; }
            else if (kind == TrapKind.Crusher) { min = CrusherMin; max = CrusherMax; }
            else if (kind == TrapKind.Boulder) { min = BoulderMin; max = BoulderMax; }
            else if (kind == TrapKind.Rockfall) { min = RockfallMin; max = RockfallMax; }
            else if (kind == TrapKind.Log) { min = LogMin; max = LogMax; }
            else if (kind == TrapKind.Glyph) { min = GlyphMin; max = GlyphMax; }
            else if (kind == TrapKind.SquareCeiling || kind == TrapKind.RectCeiling || kind == TrapKind.ClosingWalls) { min = CeilingMin; max = CeilingMax; }
            else if (kind == TrapKind.BearTrap) { min = BearMin; max = BearMax; }
            else if (kind == TrapKind.Dart) { min = DartMin; max = DartMax; }
            else if (kind == TrapKind.FlameJet || kind == TrapKind.Chest || kind == TrapKind.TrappedDoor) { min = FlameMin; max = FlameMax; }
            else if (kind == TrapKind.SpearWall) { min = SpearMin; max = SpearMax; }
            int roll = rng.Next(min, max + 1) + Math.Max(0, playerLevel) / 2;
            return Math.Max(1, roll * damagePercent / 100);
        }

        public static bool Near(float[] p, IList<float[]> points, float radius)
        {
            foreach (float[] q in points)
            {
                float dx = p[0] - q[0], dy = p[1] - q[1], dz = p[2] - q[2];
                if (dx * dx + dy * dy + dz * dz < radius * radius)
                    return true;
            }
            return false;
        }

        static int Compare(float[] a, float[] b)
        {
            for (int k = 0; k < 3; k++)
            {
                int c = a[k].CompareTo(b[k]);
                if (c != 0)
                    return c;
            }
            return 0;
        }
    }
}
