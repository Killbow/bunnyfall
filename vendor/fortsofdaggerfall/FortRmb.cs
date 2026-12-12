using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallWorkshop.Utility.AssetInjection;

namespace FortsOfDaggerfall
{
    // 0.21.0 (owner 2026-11-16): assets from the RMB Resource Pack (nexusmods daggerfallunity/mods/528, a required dependency,
    // "rmb resource pack" 0.2.2). Models by ID through DFU's MeshReplacement (null when the pack is missing: the fort simply goes
    // without); people flats are archive 1200 billboards. Used for Fort Karis and Fort Vocco's decor, a few older forts' empty
    // courts ("just a few here and there"), and the third batch of forts.
    public partial class FortLevel
    {
        public static readonly uint[] RmbStalls = Enumerable.Range(53100, 25).Select(i => (uint)i).ToArray();
        public static readonly uint[] RmbBoulders = Enumerable.Range(53000, 47).Select(i => (uint)i).ToArray();
        public static readonly uint[] RmbFlatRocks = Enumerable.Range(53047, 47).Select(i => (uint)i).ToArray();
        // People flats (archive 1200): Redguard townsfolk for Hammerfell; nobles, swordsmen, sages and hooded folk for High Rock.
        static readonly int[] RmbRedguardFolk = { 2, 3, 4, 5, 6, 7, 10, 11, 12 }, RmbHighRockFolk = { 13, 14, 15, 16, 17, 18, 21 };
        // A few older forts with large empty courts (owner): their dressing.
        static readonly HashSet<int> RmbDressedOldForts = new HashSet<int> { 62022, 62027, 62038, 62063, 62072, 62076 };
        public readonly List<GameObject> RmbPieces = new List<GameObject>();
        public int RmbFolk { get; private set; }
        // 1.0.5 (owner, Fort Highbarrow): rocks and mounds outside the walls stood at the fort's level over sloping land - floating, or
        // with a see-through gap at their edge. Once the terrain is known each sits on the lowest ground under it, sunk a little.
        internal readonly List<KeyValuePair<GameObject, float>> RmbOutside = new List<KeyValuePair<GameObject, float>>();
        public int RmbSettled { get; private set; }
        void SettleRmbOutside(Terrain ground)
        {
            foreach (var pair in RmbOutside)
            {
                var go = pair.Key; if (go == null) continue;
                var renderers = go.GetComponentsInChildren<Renderer>(); if (renderers.Length == 0) continue;
                var b = renderers[0].bounds; foreach (var r in renderers.Skip(1)) b.Encapsulate(r.bounds);
                float low = float.MaxValue;
                for (int i = -2; i <= 2; i++)
                    for (int j = -2; j <= 2; j++)
                    {
                        var p = new Vector3(b.center.x + b.extents.x * 0.9f * i / 2, 0, b.center.z + b.extents.z * 0.9f * j / 2);
                        low = Mathf.Min(low, MoatGroundWorldY(p, ground.SampleHeight(p) + ground.transform.position.y));
                    }
                go.transform.position += Vector3.up * (low - pair.Value - b.min.y);
                RmbSettled++;
            }
        }

        GameObject Rmb(uint id, Vector3 local, float yaw, float scale = 1)
        {
            var world = Matrix4x4.TRS(transform.TransformPoint(local), transform.rotation * Quaternion.Euler(0, yaw, 0), Vector3.one * scale);
            var go = MeshReplacement.ImportCustomGameobject(id, transform, world);
            if (go != null) RmbPieces.Add(go);
            return go;
        }

        // Pieces of `ids` on free court spots (or outside the walls), off paths, gates and features; returns how many were placed.
        int RmbScatter(System.Random rng, uint[] ids, int count, Vector3 room, bool outside, float scale = 1, System.Func<Vector3, bool> avoid = null)
        {
            int placed = 0;
            for (int tries = 0; tries < 120 && placed < count; tries++)
            {
                Vector3 at;
                if (outside)
                {
                    float a = (float)rng.NextDouble() * Mathf.PI * 2, r = Mathf.Max(HalfX, HalfZ) + 6 + (float)rng.NextDouble() * 18;
                    at = new Vector3(Mathf.Cos(a) * r, 0, Mathf.Sin(a) * r);
                    if (Vector3.Distance(at, Arrival) < 12) continue;   // keep the approach to the gate open
                }
                else at = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - 6), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - 6));
                if (avoid != null && avoid(at)) continue;
                if (Plan.Paths.Any(p => DistanceToSegment(at, p.Start, p.End) < Mathf.Max(room.x, room.z) / 2 + 1.4f)) continue;
                if (!Clear(at + Vector3.up * (room.y / 2 + 0.2f), room)) continue;
                var piece = Rmb(ids[rng.Next(ids.Length)], at, rng.Next(360), scale);
                if (piece == null) continue;
                placed++;
                if (outside) RmbOutside.Add(new KeyValuePair<GameObject, float>(piece, room.y >= 4 ? 0.6f : 0.25f));   // mounds sink deeper than boulders
            }
            return placed;
        }

        // Talkable townsfolk drawn from the pack's people flats, on free spots near the court's middle.
        void RmbTownsfolk(System.Random rng, int count)
        {
            var folk = string.IsNullOrEmpty(Plan.DesertPalette) && !RegionName.Contains("Sentinel") ? RmbHighRockFolk : RmbRedguardFolk;
            for (int tries = 0; tries < 80 && RmbFolk < count; tries++)
            {
                Vector3 at = new Vector3(((float)rng.NextDouble() * 2 - 1) * (HalfX - 7), 0, ((float)rng.NextDouble() * 2 - 1) * (HalfZ - 7));
                if (!Clear(at + Vector3.up * 1.0f, new Vector3(1.2f, 1.6f, 1.2f))) continue;
                if (NearStairEnd(at, 0.6f, at.y)) continue;   // 1.0.4: stair feet stay clear (FortStairClear.cs)
                int record = folk[rng.Next(folk.Length)];
                var person = PlaceFlat("RMB townsperson", 1200, record, at, transform);
                if (person == null) continue;
                MakeTalkable(person, new FortDecoration { Archive = 1200, Record = record, Faction = 518 }, 950 + RmbFolk);
                RmbPieces.Add(person); RmbFolk++;
            }
        }

        // BuildSpecial: Fort Karis, Fort Vocco and the few dressed older forts.
        void BuildRmbDecor()
        {
            var rng = new System.Random(LocationId * 17 + 3);
            if (Plan.Special == "Karen")
            {
                // Lady Karis's orc hold: boulder fields outside the walls and an orc market inside.
                RmbScatter(rng, RmbBoulders, 8, new Vector3(5, 2.6f, 5), true, 1, InKarisGarden);   // not in the walled maze garden
                RmbScatter(rng, RmbFlatRocks, 5, new Vector3(3, 1, 3), true, 1, InKarisGarden);
                RmbScatter(rng, RmbStalls, 2, new Vector3(3.2f, 3.6f, 4.2f), false);
            }
            else if (Plan.Special == "Civita")
            {
                // Fort Vocco: a market of stalls and townsfolk round the town's open ground (the mesa's slopes are reshaped later).
                RmbScatter(rng, RmbStalls, 4, new Vector3(3.2f, 3.6f, 4.2f), false);
                RmbTownsfolk(rng, 4);
            }
            else if (RmbDressedOldForts.Contains(LocationId))
            {
                if (Plan.Town) { RmbScatter(rng, RmbStalls, 3, new Vector3(3.2f, 3.6f, 4.2f), false); RmbTownsfolk(rng, 3); }
                else { RmbScatter(rng, RmbBoulders, 4, new Vector3(5, 2.6f, 5), false); RmbScatter(rng, RmbFlatRocks, 3, new Vector3(3, 1, 3), false); }
            }
            else if (!string.IsNullOrEmpty(Plan.Rmb)) RmbByPlan(rng);   // Forts 200 (FortBatch200.cs)
        }
    }
}
