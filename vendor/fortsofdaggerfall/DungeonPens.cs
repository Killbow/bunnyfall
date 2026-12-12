using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 1.0.5 (owner 2026-11-22): the forts' beast cages, captured-soldier cages and kennels may also turn up in regular dungeons
    // (Cages / DungeonsEnabled, DungeonBeastChance, DungeonSoldierChance, DungeonKennelChance), rolled once per dungeon on the first
    // visit like the prisoner cages (DungeonPrisoners) and laid against a wall by an editor marker. The record keeps where each stands
    // and whether it was opened; the creatures are rebuilt on every entry (no LoadID, as DFU respawns a dungeon's foes anyway).
    //  Kennels and beast cages only in dungeons kept by people (PeopleKept); soldier cages in any.
    //  - Beast cage: one to three of the province's beasts or a rare nymph (FortCages.BeastKinds rules; DEE's ogres and minotaurs only
    //    where the ceiling clears them). Peaceful and ignored by other monsters while caged; opened, they come out fighting.
    //  - Soldier cage: one to three soldiers of the region; opened, they follow and fight at the player's side.
    //  - Kennel: two hounds chained to a stake. They bark at a player they see (not sneaking) and call the dungeon's foes within 30 m;
    //    unhook the chain (any use) and they run loose at the nearest living thing.
    [System.Serializable] public class DungeonPen { public int Kind; public Vector3 Position; public int Yaw; public int[] Creatures; public bool Done; }

    internal static class DungeonPens
    {
        public const int Beast = 0, Soldiers = 1, Kennel = 2;
        public static bool Enabled = true;
        public static int BeastChance = 10, SoldierChance = 10, KennelChance = 15;
        static DaggerfallDungeon current;
        // Dungeons run by humans or orcs (not animal, monster or undead lairs).
        internal static readonly DFRegion.DungeonTypes[] PeopleKept = { DFRegion.DungeonTypes.HumanStronghold, DFRegion.DungeonTypes.OrcStronghold, DFRegion.DungeonTypes.Prison,
            DFRegion.DungeonTypes.BarbarianStronghold, DFRegion.DungeonTypes.RuinedCastle, DFRegion.DungeonTypes.Laboratory, DFRegion.DungeonTypes.Mine, DFRegion.DungeonTypes.Coven };

        internal static void Init()
        {
            PlayerEnterExit.OnTransitionDungeonInterior += args => FortMod.Guard("dungeon pens", () => Schedule(args.DaggerfallDungeon));
            PlayerEnterExit.OnTransitionDungeonExterior += args => current = null;
            SaveLoadManager.OnStartLoad += args => current = null;
            SaveLoadManager.OnLoad += args => FortMod.Guard("dungeon pens load", () =>
            {
                var player = GameManager.Instance.PlayerEnterExit;
                if (player.IsPlayerInsideDungeon) Schedule(player.Dungeon);
            });
        }
        static void Schedule(DaggerfallDungeon dungeon) { if (dungeon != null && Enabled) FortMod.Instance.StartCoroutine(Build(dungeon)); }

        // Cage half width, half depth (from the wall out) and height by kind; a kennel's ground is its stake's leash circle.
        static Vector3 Size(int kind, bool tall) { return kind == Beast ? new Vector3(1.5f, 1.4f, tall ? 3.4f : 2.5f) : kind == Soldiers ? new Vector3(1.3f, 1.2f, 2.3f) : new Vector3(1.6f, 1.6f, 1.4f); }

        static IEnumerator Build(DaggerfallDungeon dungeon)
        {
            // After Dungeon Traps (first frame) and the prisoner cages (second frame), so both are known as obstacles.
            yield return null; yield return null; yield return null;
            var host = FortMod.Instance; var enterExit = GameManager.Instance.PlayerEnterExit;
            if (!Enabled || host.Loading || !enterExit.IsPlayerInsideDungeon || dungeon == null || dungeon != enterExit.Dungeon || dungeon == current || dungeon.StartMarker == null) yield break;
            var location = dungeon.Summary.LocationData; int mapId = location.MapTableData.MapId;
            if (mapId <= 0 || enterExit.IsPlayerInsideDungeonCastle || location.MapTableData.LocationType == DFRegion.LocationTypes.TownCity ||
                FortMod.IsFortLocation(FortMod.FortKey(location.Exterior.RecordElement.Header.LocationId)) || location.Name == "Privateer's Hold" || !dungeon.StartMarker.activeInHierarchy) yield break;
            var blocks = dungeon.GetComponentsInChildren<DaggerfallRDBBlock>(); if (blocks.Length == 0) yield break;
            current = dungeon; Physics.SyncTransforms();
            if (host.Data.DungeonPens == null) host.Data.DungeonPens = new Dictionary<int, List<DungeonPen>>();
            string region = dungeon.Summary.RegionName;
            List<DungeonPen> pens;
            if (!host.Data.DungeonPens.TryGetValue(mapId, out pens))
            {
                pens = new List<DungeonPen>(); host.Data.DungeonPens.Add(mapId, pens);
                var random = new System.Random(unchecked((int)DaggerfallUnity.NextUID));
                var wanted = new List<int>();
                // Owner: kennels and beast cages only where people (humans, orcs) keep them; soldier cages anywhere.
                bool people = PeopleKept.Contains(dungeon.Summary.DungeonType);
                if (random.Next(100) < BeastChance && people) wanted.Add(Beast);
                if (random.Next(100) < SoldierChance) wanted.Add(Soldiers);
                if (random.Next(100) < KennelChance && people) wanted.Add(Kennel);
                if (wanted.Count > 0)
                {
                    var traps = DungeonTrapClearance.Read(dungeon.transform);
                    var keepAway = blocks.SelectMany(b => b.GetComponentsInChildren<Billboard>(true))
                        .Where(b => b.Summary.FlatType == FlatTypes.Editor && (b.Summary.Record == 8 || b.Summary.EditorFlatType == EditorFlatTypes.Enter || b.Summary.EditorFlatType == EditorFlatTypes.Start))
                        .Select(b => b.transform.position).ToList();
                    keepAway.AddRange(dungeon.GetComponentsInChildren<DaggerfallActionDoor>().Select(d => d.transform.position));
                    keepAway.AddRange(dungeon.GetComponentsInChildren<DaggerfallMarker>().Select(m => m.transform.position));
                    keepAway.AddRange(dungeon.GetComponentsInChildren<DungeonPrisonerCage>().Select(c => c.transform.position));
                    keepAway.Add(GameManager.Instance.PlayerObject.transform.position);
                    var markers = blocks.SelectMany(b => b.GetComponentsInChildren<Billboard>(true))
                        .Where(b => b.Summary.FlatType == FlatTypes.Editor && (b.Summary.Record == 15 || b.Summary.Record == 19)).OrderBy(b => random.Next()).Take(350).ToList();
                    foreach (int kind in wanted)
                    {
                        int[] creatures = kind == Beast ? BeastKinds(random, region) : kind == Soldiers ? FortSoldierRegistry.CageBand(SoldierKind(region), 1 + random.Next(3))
                            : new[] { FortSoldierRegistry.HoundId, FortSoldierRegistry.HoundId };
                        bool tall = creatures.Any(c => c == FortCages.DeeOgre || c == FortCages.DeeMinotaur);
                        bool placed = false;
                        for (int pass = 0; pass < 2 && !placed; pass++)
                        {
                            if (pass == 1) { if (!tall) break; tall = false; creatures = creatures.Select(c => Animal(region)).ToArray(); }   // no room for DEE's giants
                            var size = Size(kind, tall);
                            foreach (var marker in markers)
                            {
                                foreach (int yaw in Enumerable.Range(0, 4).OrderBy(n => random.Next()))
                                {
                                    Vector3 floor;
                                    if (!TrySite(marker.transform.position, yaw, dungeon.transform, size, out floor) || keepAway.Any(p => Vector3.Distance(floor, p) < 5f) ||
                                        traps.Any(b => b.Intersects(Bounds(floor, yaw, dungeon.transform, size)))) continue;
                                    pens.Add(new DungeonPen { Kind = kind, Position = dungeon.transform.InverseTransformPoint(floor), Yaw = yaw, Creatures = creatures });
                                    keepAway.Add(floor); placed = true; break;
                                }
                                if (placed) break;
                            }
                        }
                    }
                }
            }
            foreach (var pen in pens)
            {
                Vector3 floor = dungeon.transform.TransformPoint(pen.Position);
                if (pen.Kind == Kennel) DungeonKennel.Build(dungeon, pen, floor);
                else DungeonPenCage.Build(dungeon, pen, floor, Size(pen.Kind, pen.Creatures.Any(c => c == FortCages.DeeOgre || c == FortCages.DeeMinotaur)));
            }
            if (pens.Count > 0) Debug.Log("[Forts] " + location.Name + ": " + string.Join(", ", pens.Select(p => (p.Kind == Beast ? "beast cage" : p.Kind == Soldiers ? "soldier cage" : "kennel") + (p.Done ? " (opened)" : "")).ToArray()));
        }

        static int Animal(string region) { return FortSoldierRegistry.HammerfellRegions.Contains(region) ? (int)MobileTypes.SabertoothTiger : (int)MobileTypes.GrizzlyBear; }
        static int SoldierKind(string region) { return FortSoldierRegistry.HammerfellRegions.Contains(region) ? FortSoldierRegistry.RedguardFor(region) : FortSoldierRegistry.ForRegion(region); }
        // The fort rule (FortCages.BeastKinds): a rare nymph, else one to three of the province's beast, or with DEE as often ogres and minotaurs.
        static int[] BeastKinds(System.Random rng, string region)
        {
            if (rng.Next(100) < FortCages.NymphPercent) return new[] { (int)MobileTypes.Nymph };
            bool dee = FortLevel.DeeBeasts && rng.Next(2) == 0;
            return Enumerable.Range(0, 1 + rng.Next(3)).Select(i => dee ? (rng.Next(2) == 0 ? FortCages.DeeOgre : FortCages.DeeMinotaur) : Animal(region)).ToArray();
        }

        internal static Bounds Bounds(Vector3 floor, int yaw, Transform dungeon, Vector3 size)
        {
            var turn = dungeon.rotation * Quaternion.Euler(0, yaw * 90, 0);
            return new Bounds(floor + Vector3.up * (size.z / 2) + turn * Vector3.forward * (size.y * 0.3f), new Vector3(size.x * 2 + 0.6f, size.z, size.y * 2 + 0.6f));
        }

        // Against a wall beside the marker (DungeonPrisoners.TrySite, sized): `floor` is the middle of the pen, half a depth out from the wall.
        static bool TrySite(Vector3 marker, int yaw, Transform dungeon, Vector3 size, out Vector3 floor)
        {
            floor = Vector3.zero;
            Quaternion turn = dungeon.rotation * Quaternion.Euler(0, yaw * 90, 0); Vector3 forward = turn * Vector3.forward;
            RaycastHit wall, ground;
            if (!Physics.Raycast(marker + Vector3.up * 0.8f, -forward, out wall, 5f, ~0, QueryTriggerInteraction.Ignore) ||
                wall.collider.GetComponentInParent<DaggerfallRDBBlock>() == null || Vector3.Dot(wall.normal, forward) < 0.85f ||
                !Physics.Raycast(wall.point + forward * (size.y + 0.1f) + Vector3.up * 0.6f, Vector3.down, out ground, 3.5f, ~0, QueryTriggerInteraction.Ignore) || ground.normal.y < 0.94f) return false;
            var block = ground.collider.GetComponentInParent<DaggerfallRDBBlock>(); if (block == null) return false;
            var start = block.StartMarkers == null ? null : block.StartMarkers.FirstOrDefault();
            var water = start == null ? null : start.GetComponent<Billboard>();
            if (water != null && water.Summary.WaterLevel != 10000 && ground.point.y < water.Summary.WaterLevel * -MeshReader.GlobalScale + 0.1f) return false;
            floor = ground.point;
            // The pen's space (and a step in front of its door) is empty up to its roof.
            if (Physics.CheckBox(floor + Vector3.up * (size.z / 2 + 0.1f) + forward * 0.4f, new Vector3(size.x, size.z / 2, size.y + 0.4f) - Vector3.one * 0.05f, turn, ~0, QueryTriggerInteraction.Ignore)) return false;
            foreach (float x in new[] { -size.x + 0.1f, 0f, size.x - 0.1f })
                foreach (float z in new[] { -size.y + 0.1f, 0f, size.y - 0.1f, size.y + 0.8f })
                {
                    RaycastHit support;
                    if (!Physics.Raycast(floor + turn * new Vector3(x, 0.18f, z), Vector3.down, out support, 0.35f, ~0, QueryTriggerInteraction.Ignore) || support.normal.y < 0.9f) return false;
                }
            return true;
        }

        internal static GameObject Bar(Transform parent, Vector3 at, Vector3 size, Material material, bool solid, string name = "Dungeon pen ironwork")
        {
            var part = GameObject.CreatePrimitive(PrimitiveType.Cube); part.name = name;
            part.transform.SetParent(parent, false); part.transform.localPosition = at; part.transform.localScale = size;
            part.GetComponent<Renderer>().sharedMaterial = material; part.GetComponent<Collider>().enabled = solid;
            return part;
        }
    }

    // A beast or soldier cage: three barred sides against the wall's side, a hinged barred door at the front, a latch beside it.
    public sealed class DungeonPenCage : MonoBehaviour, IPlayerActivable
    {
        DungeonPen pen; Transform door; DaggerfallAudioSource sound; DungeonPenCage controller;
        readonly List<GameObject> inside = new List<GameObject>();

        internal static void Build(DaggerfallDungeon dungeon, DungeonPen pen, Vector3 floor, Vector3 size)
        {
            float hw = size.x, hd = size.y, h = size.z;
            var root = new GameObject(pen.Kind == DungeonPens.Beast ? "Dungeon beast cage" : "Dungeon soldier cage");
            root.transform.SetParent(dungeon.transform, false);
            root.transform.SetPositionAndRotation(floor, dungeon.transform.rotation * Quaternion.Euler(0, pen.Yaw * 90, 0));
            var cage = root.AddComponent<DungeonPenCage>(); cage.pen = pen;
            var iron = DungeonArt.Material(DungeonArt.WornIron()); DungeonArt.Own(root, iron);
            foreach (var side in new[] { new Vector3(0, 0, -hd), new Vector3(-hw, 0, 0), new Vector3(hw, 0, 0) })
            {
                bool alongZ = side.x != 0; float half = alongZ ? hd : hw; int bars = Mathf.RoundToInt(half * 5);
                for (int n = -bars; n <= bars; n++)
                    DungeonPens.Bar(root.transform, side + Vector3.up * (h / 2) + (alongZ ? Vector3.forward : Vector3.right) * (n * half / bars), new Vector3(0.07f, h, 0.07f), iron, false);
                DungeonPens.Bar(root.transform, side + Vector3.up * (h / 2), alongZ ? new Vector3(0.09f, h, half * 2) : new Vector3(half * 2, h, 0.09f), iron, true).GetComponent<Renderer>().enabled = false;
            }
            for (int n = -6; n <= 6; n++) DungeonPens.Bar(root.transform, new Vector3(n * hw / 6, h, 0), new Vector3(0.07f, 0.07f, 2 * hd), iron, false);
            DungeonPens.Bar(root.transform, new Vector3(0, h, 0), new Vector3(2 * hw, 0.09f, 2 * hd), iron, true).GetComponent<Renderer>().enabled = false;   // nothing climbs out
            var hinge = new GameObject("Cage door hinge").transform; hinge.SetParent(root.transform, false); hinge.localPosition = new Vector3(-hw, 0, hd);
            cage.door = hinge; int doorBars = Mathf.RoundToInt(hw * 5);
            for (int n = 0; n <= doorBars * 2; n++) DungeonPens.Bar(hinge, new Vector3(n * hw / doorBars, h / 2, 0), new Vector3(0.07f, h, 0.07f), iron, false);
            DungeonPens.Bar(hinge, new Vector3(hw, h / 2, 0), new Vector3(2 * hw, h, 0.09f), iron, true).GetComponent<Renderer>().enabled = false;
            foreach (float y in new[] { 0.4f, h - 0.4f }) DungeonPens.Bar(hinge, new Vector3(hw, y, 0), new Vector3(2 * hw, 0.07f, 0.08f), iron, false);
            var handle = DungeonPens.Bar(root.transform, new Vector3(hw + 0.15f, 1.15f, hd + 0.1f), new Vector3(0.22f, 0.35f, 0.16f), iron, true, "Dungeon pen latch");
            handle.AddComponent<DungeonPenCage>().controller = cage;
            cage.sound = handle.AddComponent<DaggerfallAudioSource>();
            if (pen.Done) { cage.door.localRotation = Quaternion.Euler(0, 90, 0); return; }   // opened on an earlier visit: empty now

            for (int i = 0; i < pen.Creatures.Length; i++)
            {
                int kind = pen.Creatures[i]; Vector3 at = new Vector3((i - (pen.Creatures.Length - 1) / 2f) * Mathf.Min(1.0f, hw * 0.6f), 1.2f, -hd * 0.3f);
                GameObject go;
                if (pen.Kind == DungeonPens.Soldiers)
                {
                    FortSoldierRegistry.Register(kind);
                    go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, at, MobileGender.Male, root.transform, MobileReactions.Passive);
                    var walker = go.AddComponent<FortSoldier>(); walker.Peaceful = true; walker.Radius = 1.0f; walker.Speed = 1.2f;
                    walker.Held = () => !pen.Done; walker.Init(root.transform.TransformPoint(new Vector3(0, 1, hd + 1.4f)));
                }
                else
                {
                    FortCages.Ensure(kind);
                    go = GameObjectHelper.CreateEnemy("Caged " + FortCages.Kind(kind), (MobileTypes)kind, at, parent: root.transform, mobileReaction: MobileReactions.Passive);
                }
                var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity;
                if (entity != null) entity.SuppressInfighting = true;   // the dungeon's own monsters leave a caged creature be
                cage.inside.Add(go);
            }
        }

        public void Activate(RaycastHit hit)
        {
            var cage = controller; if (cage == null || cage.pen.Done) return;
            if (hit.distance > PlayerActivate.DefaultActivationDistance || GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Info) return;
            cage.pen.Done = true; cage.door.localRotation = Quaternion.Euler(0, 90, 0); cage.sound.PlayOneShot(SoundClips.ActivateGrind);
            var player = GameManager.Instance.PlayerObject.transform; Transform root = cage.transform;
            foreach (var go in cage.inside.Where(g => g != null))
            {
                var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity as EnemyEntity; if (entity != null) entity.SuppressInfighting = false;
                var walker = go.GetComponent<FortSoldier>();
                if (walker != null)
                {
                    walker.Peaceful = false; walker.SetTeam(MobileTeams.PlayerAlly);
                    walker.Route.Enqueue(root.TransformPoint(new Vector3(0, go.transform.localPosition.y, root.InverseTransformPoint(go.transform.position).z + 1.5f)));
                    walker.Follow = player;
                }
                else { var motor = go.GetComponent<EnemyMotor>(); if (motor != null) motor.IsHostile = true; }
            }
            DaggerfallUI.AddHUDText(cage.pen.Kind == DungeonPens.Soldiers ? (cage.inside.Count > 1 ? "The captured soldiers step out: \"We'll fight at your side!\"" : "The captured soldier steps out: \"I'll fight at your side!\"")
                : "The cage door swings open...");
        }
    }

    // A doghouse against the wall and a stake before it; two hounds on chains round the stake.
    public sealed class DungeonKennel : MonoBehaviour, IPlayerActivable
    {
        DungeonPen pen; DungeonKennel controller; DaggerfallAudioSource voice; Vector3 stake; float barkAt; bool alarmed;
        readonly List<DaggerfallEntityBehaviour> hounds = new List<DaggerfallEntityBehaviour>();
        const float Leash = 2.4f;

        internal static void Build(DaggerfallDungeon dungeon, DungeonPen pen, Vector3 floor)
        {
            var root = new GameObject("Dungeon kennel"); root.transform.SetParent(dungeon.transform, false);
            root.transform.SetPositionAndRotation(floor, dungeon.transform.rotation * Quaternion.Euler(0, pen.Yaw * 90, 0));
            var kennel = root.AddComponent<DungeonKennel>(); kennel.pen = pen;
            var wood = MaterialReader.CreateDefaultMaterial(); wood.color = new Color(0.42f, 0.3f, 0.2f); var iron = DungeonArt.Material(DungeonArt.WornIron());
            DungeonArt.Own(root, wood, iron);
            Vector3 house = new Vector3(0, 0, -1.0f);   // back to the wall, open front towards the stake
            DungeonPens.Bar(root.transform, house + new Vector3(0, 0.5f, -0.55f), new Vector3(1.2f, 1.0f, 0.08f), wood, true, "Kennel back");
            foreach (float x in new[] { -0.56f, 0.56f }) DungeonPens.Bar(root.transform, house + new Vector3(x, 0.5f, 0), new Vector3(0.08f, 1.0f, 1.1f), wood, true, "Kennel side");
            DungeonPens.Bar(root.transform, house + new Vector3(0, 1.05f, 0), new Vector3(1.3f, 0.08f, 1.25f), wood, true, "Kennel roof");
            var post = DungeonPens.Bar(root.transform, new Vector3(0, 0.45f, 0.6f), new Vector3(0.14f, 0.9f, 0.14f), wood, true, "Kennel stake");
            var chain = DungeonPens.Bar(root.transform, new Vector3(0, 0.7f, 0.6f), new Vector3(0.24f, 0.09f, 0.24f), iron, true, "Kennel chain");
            chain.AddComponent<DungeonKennel>().controller = kennel; post.AddComponent<DungeonKennel>().controller = kennel;
            kennel.stake = post.transform.position; kennel.voice = root.AddComponent<DaggerfallAudioSource>();
            if (pen.Done) return;   // loosed on an earlier visit
            var definition = FortSoldierRegistry.Register(FortSoldierRegistry.HoundId); GameObjectHelper.EnemyDict[FortSoldierRegistry.HoundId] = definition;
            foreach (float x in new[] { -1.0f, 1.0f })
            {
                var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(FortSoldierRegistry.HoundId), (MobileTypes)FortSoldierRegistry.HoundId,
                    new Vector3(x, 1.0f, 1.2f), MobileGender.Male, root.transform);
                var body = go.GetComponent<DaggerfallEntityBehaviour>(); kennel.hounds.Add(body);
                var entity = body.Entity as EnemyEntity; if (entity != null) entity.SuppressInfighting = true;   // chained: no one's foe but the player's
            }
        }

        public void Activate(RaycastHit hit)
        {
            var kennel = controller; if (kennel == null || kennel.pen.Done) return;
            if (hit.distance > PlayerActivate.DefaultActivationDistance || GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Info) return;
            kennel.pen.Done = true; DaggerfallUI.AddHUDText("You unhook the chains. The hounds are loose!");
            foreach (var h in kennel.hounds.Where(x => x != null)) { var entity = h.Entity as EnemyEntity; if (entity != null) entity.SuppressInfighting = false; }
        }

        void Update()
        {
            if (controller != null || pen == null || hounds.Count == 0 || GameManager.IsGamePaused) return;
            var gm = GameManager.Instance; var player = gm.PlayerEntityBehaviour;
            foreach (var h in hounds)
            {
                if (h == null || h.Entity == null || h.Entity.CurrentHealth <= 0) continue;
                if (!pen.Done)
                {
                    Vector3 off = h.transform.position - stake; off.y = 0;   // on the chain
                    if (off.magnitude > Leash) { var p = stake + off.normalized * Leash; h.transform.position = new Vector3(p.x, h.transform.position.y, p.z); }
                    continue;
                }
                // Loose: the nearest living thing within 20 m, player or monster alike (looked for twice a second).
                var senses = h.GetComponent<EnemySenses>(); var motor = h.GetComponent<EnemyMotor>(); if (senses == null || motor == null) continue;
                if (senses.Target != null && senses.Target.Entity != null && senses.Target.Entity.CurrentHealth > 0 && Time.frameCount % 30 != 0) continue;
                DaggerfallEntityBehaviour best = player; float bestD = Vector3.Distance(h.transform.position, player.transform.position);
                foreach (var other in ActiveGameObjectDatabase.GetActiveEnemyBehaviours())
                {
                    if (other == null || other == h || hounds.Contains(other) || other.Entity == null || other.Entity.CurrentHealth <= 0) continue;
                    float d = Vector3.Distance(h.transform.position, other.transform.position); if (d < bestD && d < 20) { best = other; bestD = d; }
                }
                motor.IsHostile = true; senses.Target = best; senses.SecondaryTarget = best;
                senses.OldLastKnownTargetPos = senses.LastKnownTargetPos = senses.PredictedTargetPos = best.transform.position; motor.GiveUpTimer = 200;
            }
            if (pen.Done || Time.time < barkAt) return;
            // Chained hounds bark at a player they see (not sneaking) and call the dungeon's foes within 30 m.
            var eye = hounds.FirstOrDefault(x => x != null && x.Entity != null && x.Entity.CurrentHealth > 0); if (eye == null) return;
            float dist = Vector3.Distance(eye.transform.position, player.transform.position);
            RaycastHit blocked;
            bool sees = dist < 15 && !gm.SpeedChanger.isSneaking && (!Physics.Linecast(eye.transform.position + Vector3.up * 0.3f, player.transform.position, out blocked, ~(1 << eye.gameObject.layer), QueryTriggerInteraction.Ignore) ||
                blocked.collider.GetComponentInParent<PlayerEnterExit>() != null);
            if (!sees) return;
            barkAt = Time.time + 2.5f + Random.value * 2; voice.PlayOneShot(SoundClips.AnimalDog);
            if (alarmed) return;
            alarmed = true; DaggerfallUI.AddHUDText("The hounds bark furiously!");
            foreach (var foe in ActiveGameObjectDatabase.GetActiveEnemyBehaviours())
            {
                if (foe == null || hounds.Contains(foe) || Vector3.Distance(foe.transform.position, transform.position) > 30) continue;
                var m = foe.GetComponent<EnemyMotor>(); var s = foe.GetComponent<EnemySenses>(); if (m == null || s == null || !m.IsHostile) continue;
                s.Target = player; s.SecondaryTarget = player; s.OldLastKnownTargetPos = s.LastKnownTargetPos = s.PredictedTargetPos = player.transform.position; m.GiveUpTimer = 200;
            }
        }
    }
}
