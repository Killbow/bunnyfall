using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Utility;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    internal static class DungeonPrisoners
    {
        public static bool Enabled = true;
        public static int Chance = 25, Maximum = 3;
        static DaggerfallDungeon current;
        static List<FortPrisoner> currentPrisoners;

        internal static void Init()
        {
            PlayerEnterExit.OnTransitionDungeonInterior += args => FortMod.Guard("dungeon prisoners", () => Schedule(args.DaggerfallDungeon));
            PlayerEnterExit.OnTransitionDungeonExterior += args => FortMod.Guard("dungeon prisoners leave", Leave);
            SaveLoadManager.OnStartLoad += args => { current = null; currentPrisoners = null; };
            SaveLoadManager.OnLoad += args => FortMod.Guard("dungeon prisoners load", () =>
            {
                var player = GameManager.Instance.PlayerEnterExit;
                if (player.IsPlayerInsideDungeon) Schedule(player.Dungeon);
            });
        }

        static void Schedule(DaggerfallDungeon dungeon)
        {
            if (dungeon != null && Enabled && Maximum > 0)
                FortMod.Instance.StartCoroutine(Build(dungeon));
        }

        static void Leave()
        {
            if (currentPrisoners != null)
                foreach (var prisoner in currentPrisoners)
                    if (prisoner.State == FortPrisoner.Told) prisoner.State = FortPrisoner.AtInn;
            current = null;
            currentPrisoners = null;
        }

        static IEnumerator Build(DaggerfallDungeon dungeon)
        {
            // Dungeon Traps lays its objects on the first frame after entry, independent of mod load order.
            yield return null;
            yield return null;
            var host = FortMod.Instance;
            var enterExit = GameManager.Instance.PlayerEnterExit;
            if (!Enabled || host.Loading || !enterExit.IsPlayerInsideDungeon || dungeon == null ||
                dungeon != enterExit.Dungeon || dungeon == current || dungeon.StartMarker == null) yield break;

            var location = dungeon.Summary.LocationData;
            int mapId = location.MapTableData.MapId;
            if (mapId <= 0 || enterExit.IsPlayerInsideDungeonCastle ||
                location.MapTableData.LocationType == DFRegion.LocationTypes.TownCity ||
                FortMod.IsFortLocation(FortMod.FortKey(location.Exterior.RecordElement.Header.LocationId)) ||
                location.Name == "Privateer's Hold" || !dungeon.StartMarker.activeInHierarchy) yield break;

            var blocks = dungeon.GetComponentsInChildren<DaggerfallRDBBlock>();
            if (blocks.Length == 0) yield break;
            current = dungeon;
            Physics.SyncTransforms();
            List<FortPrisoner> records;
            var traps = DungeonTrapClearance.Read(dungeon.transform);
            if (!host.Data.DungeonPrisoners.TryGetValue(mapId, out records))
            {
                records = new List<FortPrisoner>();
                host.Data.DungeonPrisoners.Add(mapId, records);
                var random = new System.Random(unchecked((int)DaggerfallUnity.NextUID));
                if (random.Next(100) >= Chance) yield break;
                int target = random.Next(1, Mathf.Clamp(Maximum, 1, 8) + 1);
                var protectedPoints = blocks.SelectMany(b => b.GetComponentsInChildren<Billboard>(true))
                    .Where(b => b.Summary.FlatType == FlatTypes.Editor && (b.Summary.Record == 8 ||
                        b.Summary.EditorFlatType == EditorFlatTypes.Enter || b.Summary.EditorFlatType == EditorFlatTypes.Start))
                    .Select(b => b.transform.position).ToList();
                protectedPoints.AddRange(dungeon.GetComponentsInChildren<DaggerfallActionDoor>().Select(d => d.transform.position));
                protectedPoints.AddRange(dungeon.GetComponentsInChildren<DaggerfallMarker>().Select(m => m.transform.position));
                protectedPoints.Add(GameManager.Instance.PlayerObject.transform.position);
                var candidates = blocks.SelectMany(b => b.GetComponentsInChildren<Billboard>(true))
                    .Where(b => b.Summary.FlatType == FlatTypes.Editor && (b.Summary.Record == 15 || b.Summary.Record == 19))
                    .OrderBy(b => random.Next()).Take(350);
                foreach (var candidate in candidates)
                {
                    var order = Enumerable.Range(0, 4).OrderBy(n => random.Next()).ToArray();
                    foreach (int yaw in order)
                    {
                        Vector3 floor;
                        if (!TrySite(candidate.transform.position, yaw, dungeon.transform, out floor) ||
                            protectedPoints.Any(p => Vector3.Distance(floor, p) < 4f) ||
                            traps.Any(b => b.Intersects(CageBounds(floor, yaw, dungeon.transform)))) continue;
                        int look = FortPrisoners.RollLook(random);
                        records.Add(new FortPrisoner
                        {
                            LoadId = DaggerfallUnity.NextUID, Position = dungeon.transform.InverseTransformPoint(floor),
                            Yaw = yaw, Kind = look, FortName = location.Name,
                            FortX = mapId % 1000, FortY = mapId / 1000,
                            Name = FortPrisoners.NameFor(look)
                        });
                        protectedPoints.Add(floor);
                        break;
                    }
                    if (records.Count >= target) break;
                }
            }

            currentPrisoners = records;
            int placed = 0;
            foreach (var prisoner in records.Take(Mathf.Clamp(Maximum, 0, 8)))
            {
                Vector3 floor = dungeon.transform.TransformPoint(prisoner.Position);
                if (traps.Any(b => b.Intersects(CageBounds(floor, prisoner.Yaw, dungeon.transform)))) continue;
                DungeonPrisonerCage.Build(dungeon, prisoner, floor);
                placed++;
            }
            if (placed > 0) Debug.Log("[Forts] " + location.Name + ": placed " + placed + " prisoner cages.");
        }

        internal static Bounds CageBounds(Vector3 floor, int yaw, Transform dungeon)
        {
            var turn = dungeon.rotation * Quaternion.Euler(0, yaw * 90, 0);
            return new Bounds(floor + Vector3.up * 1.15f + turn * Vector3.forward * 0.45f, new Vector3(3.2f, 2.3f, 3.2f));
        }

        static bool TrySite(Vector3 marker, int yaw, Transform dungeon, out Vector3 floor)
        {
            floor = Vector3.zero;
            Quaternion turn = dungeon.rotation * Quaternion.Euler(0, yaw * 90, 0);
            Vector3 forward = turn * Vector3.forward;
            RaycastHit wall, ground;
            // Put the cage against a wall beside the marker, leaving the room and its through route open.
            if (!Physics.Raycast(marker + Vector3.up * 0.8f, -forward, out wall, 5f, ~0, QueryTriggerInteraction.Ignore) ||
                wall.collider.GetComponentInParent<DaggerfallRDBBlock>() == null ||
                Vector3.Dot(wall.normal, forward) < 0.85f ||
                !Physics.Raycast(wall.point + forward * 1.15f + Vector3.up * 0.6f, Vector3.down,
                    out ground, 3.5f, ~0, QueryTriggerInteraction.Ignore) || ground.normal.y < 0.94f) return false;
            var block = ground.collider.GetComponentInParent<DaggerfallRDBBlock>();
            if (block == null) return false;
            var start = block.StartMarkers == null ? null : block.StartMarkers.FirstOrDefault();
            var water = start == null ? null : start.GetComponent<Billboard>();
            if (water != null && water.Summary.WaterLevel != 10000 &&
                ground.point.y < water.Summary.WaterLevel * -MeshReader.GlobalScale + 0.1f) return false;
            floor = ground.point;
            if (Physics.CheckBox(floor + Vector3.up * 1.12f + forward * 0.55f, new Vector3(1.07f, 1.02f, 1.49f),
                turn, ~0, QueryTriggerInteraction.Ignore)) return false;
            foreach (float x in new[] { -0.9f, 0f, 0.9f })
                foreach (float z in new[] { -0.8f, 0f, 1.9f })
                {
                    RaycastHit support;
                    if (!Physics.Raycast(floor + turn * new Vector3(x, 0.18f, z), Vector3.down,
                        out support, 0.35f, ~0, QueryTriggerInteraction.Ignore) || support.normal.y < 0.9f) return false;
                }
            return true;
        }
    }

    public sealed class DungeonPrisonerCage : MonoBehaviour, IPlayerActivable
    {
        FortPrisoner prisoner;
        Transform door;
        DaggerfallAudioSource sound;
        const float HalfWidth = 0.96f, HalfDepth = 0.85f, Height = 2.04f;

        internal static void Build(DaggerfallDungeon dungeon, FortPrisoner prisoner, Vector3 floor)
        {
            var root = new GameObject("Dungeon prisoner cage");
            root.transform.SetParent(dungeon.transform, false);
            root.transform.SetPositionAndRotation(floor, dungeon.transform.rotation * Quaternion.Euler(0, prisoner.Yaw * 90, 0));
            var cage = root.AddComponent<DungeonPrisonerCage>();
            cage.prisoner = prisoner;
            var iron = DungeonArt.Material(DungeonArt.WornIron());
            DungeonArt.Own(root, iron);
            var sides = new[]
            {
                new Vector3(0, 0, -HalfDepth), new Vector3(-HalfWidth, 0, 0), new Vector3(HalfWidth, 0, 0)
            };
            foreach (var side in sides)
            {
                bool alongZ = side.x != 0;
                float half = alongZ ? HalfDepth : HalfWidth;
                for (int n = -4; n <= 4; n++)
                    cage.Bar(root.transform, side + Vector3.up * (Height / 2) + (alongZ ? Vector3.forward : Vector3.right) * (n * half / 4),
                        new Vector3(0.06f, Height, 0.06f), iron, false);
                cage.Bar(root.transform, side + Vector3.up * (Height / 2),
                    alongZ ? new Vector3(0.09f, Height, half * 2) : new Vector3(half * 2, Height, 0.09f), iron, true).GetComponent<Renderer>().enabled = false;
            }
            for (int n = -4; n <= 4; n++)
                cage.Bar(root.transform, new Vector3(n * HalfWidth / 4, Height, 0), new Vector3(0.06f, 0.06f, 2 * HalfDepth), iron, false);

            var hinge = new GameObject("Cage door hinge");
            hinge.transform.SetParent(root.transform, false);
            hinge.transform.localPosition = new Vector3(-HalfWidth, 0, HalfDepth);
            cage.door = hinge.transform;
            for (int n = 0; n <= 8; n++)
                cage.Bar(cage.door, new Vector3(n * HalfWidth / 4, Height / 2, 0), new Vector3(0.06f, Height, 0.06f), iron, false);
            cage.Bar(cage.door, new Vector3(HalfWidth, Height / 2, 0), new Vector3(2 * HalfWidth, Height, 0.09f), iron, true).GetComponent<Renderer>().enabled = false;
            cage.Bar(cage.door, new Vector3(HalfWidth, 0.4f, 0), new Vector3(2 * HalfWidth, 0.06f, 0.08f), iron, false);
            cage.Bar(cage.door, new Vector3(HalfWidth, 1.65f, 0), new Vector3(2 * HalfWidth, 0.06f, 0.08f), iron, false);
            var handle = cage.Bar(root.transform, new Vector3(HalfWidth, 1.15f, HalfDepth + 0.12f), new Vector3(0.22f, 0.35f, 0.16f), iron, true);
            handle.AddComponent<DungeonPrisonerCage>().controller = cage;
            cage.sound = handle.AddComponent<DaggerfallAudioSource>();
            if (prisoner.State != FortPrisoner.Caged) cage.Open();
            if (prisoner.State >= FortPrisoner.AtInn) return;

            FortSoldierRegistry.Register(prisoner.Look);
            bool held = prisoner.State == FortPrisoner.Caged;
            var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(prisoner.Look), (MobileTypes)prisoner.Look,
                new Vector3(0, 1, held ? 0 : 1.65f), FortPrisoners.GenderOf(prisoner.Look), root.transform, MobileReactions.Passive);
            var walker = go.AddComponent<FortSoldier>();
            walker.Peaceful = true; walker.Radius = 1.2f; walker.Speed = 1;
            walker.Held = () => prisoner.State == FortPrisoner.Caged;
            walker.Init(root.transform.TransformPoint(new Vector3(0, 1, 1.65f)));
            var entity = go.GetComponent<DaggerfallEntityBehaviour>().Entity;
            var guard = dungeon.GetComponentsInChildren<DaggerfallEnemy>()
                .Where(e => e.gameObject != go && e.GetComponent<FortPrisonerTalk>() == null && e.GetComponent<EnemyMotor>().IsHostile)
                .OrderBy(e => (e.transform.position - floor).sqrMagnitude).FirstOrDefault();
            if (guard != null) walker.SetTeam(guard.GetComponent<DaggerfallEntityBehaviour>().Entity.Team);
            if (held)
            {
                walker.Route.Enqueue(root.transform.TransformPoint(new Vector3(0, go.transform.localPosition.y, 0.9f)));
                walker.Route.Enqueue(root.transform.TransformPoint(new Vector3(0, go.transform.localPosition.y, 1.65f)));
            }
            entity.OnDeath += dead => FortPrisoners.Died(prisoner);
            var talk = go.AddComponent<FortPrisonerTalk>();
            talk.Record = prisoner; talk.DungeonRegion = dungeon.Summary.RegionName;
        }

        GameObject Bar(Transform parent, Vector3 at, Vector3 size, Material material, bool solid)
        {
            var part = GameObject.CreatePrimitive(PrimitiveType.Cube);
            part.name = "Prison cage ironwork";
            part.transform.SetParent(parent, false);
            part.transform.localPosition = at;
            part.transform.localScale = size;
            part.GetComponent<Renderer>().sharedMaterial = material;
            part.GetComponent<Collider>().enabled = solid;
            return part;
        }

        DungeonPrisonerCage controller;
        public void Activate(RaycastHit hit)
        {
            var cage = controller;
            if (cage == null || hit.distance > PlayerActivate.DefaultActivationDistance ||
                GameManager.Instance.PlayerActivate.CurrentMode != PlayerActivateModes.Grab ||
                cage.prisoner.State != FortPrisoner.Caged) return;
            cage.Open();
            cage.prisoner.State = FortPrisoner.Free;
            cage.sound.PlayOneShot(SoundClips.ActivateGrind);
        }

        void Open() { door.localRotation = Quaternion.Euler(0, 90, 0); }
    }
}
