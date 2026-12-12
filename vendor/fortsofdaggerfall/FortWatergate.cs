using System;
using System.Collections;
using System.Linq;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        public static readonly Vector3 WatergateMouth = new Vector3(4.5f, 0.02f, 39.7f);
        public GameObject WatergateGrate { get; private set; }

        void BuildWatergate()
        {
            Vector3 mouth = WatergateMouth; mouth.y = MoatWater + 0.02f;   // 0.18.0: the sill sits at the sunken water
            var frame = MovingPart("Bodius watergate", mouth);
            foreach (float side in new[] { -1f, 1f })
                Box("Watergate stone jamb", new Vector3(side * 1.02f, 1.24f, -0.36f), new Vector3(0.52f, 2.48f, 1.5f), 0, frame);
            Box("Watergate stone lintel", new Vector3(0, 2.27f, -0.36f), new Vector3(2.56f, 0.42f, 1.5f), 0, frame);
            Box("Watergate sill", new Vector3(0, -0.06f, -0.33f), new Vector3(2.1f, 0.22f, 1.42f), 1, frame);
            var grate = new GameObject("Watergate iron grate"); grate.transform.SetParent(frame, false);
            for (int i = -3; i <= 3; i++)
                Box("Watergate bar", new Vector3(i * 0.23f, 0.94f, 0), new Vector3(0.075f, 1.88f, 0.075f), 4, grate.transform).GetComponent<Collider>().enabled = false;
            foreach (float y in new[] { 0.28f, 1.62f })
                Box("Watergate crossbar", new Vector3(0, y, 0), new Vector3(1.53f, 0.075f, 0.1f), 4, grate.transform).GetComponent<Collider>().enabled = false;
            var barrier = grate.AddComponent<BoxCollider>();
            barrier.center = new Vector3(0, 0.95f, 0);
            barrier.size = new Vector3(1.55f, 1.9f, 0.15f);
            var entry = new GameObject("Enter Bodius watergate"); entry.transform.SetParent(frame, false);
            entry.transform.localPosition = new Vector3(0, 0.94f, -0.9f);
            entry.AddComponent<BoxCollider>().size = new Vector3(1.45f, 1.8f, 0.12f);
            var use = entry.AddComponent<FortWatergate>();
            use.Use = () => FortWatergate.Enter(this, entry.transform);
            grate.AddComponent<FortWatergate>().Use = () => DaggerfallUI.AddHUDText("The watergate is barred from inside.");
            WatergateGrate = grate;
            RefreshWatergate();
        }

        internal void RefreshWatergate()
        {
            if (WatergateGrate == null) return;
            bool open = Host.Population(FortWatergate.BodiusId).WatergateOpen;
            WatergateGrate.transform.localPosition = Vector3.up * (open ? 1.85f : 0);
            WatergateGrate.GetComponent<Collider>().enabled = !open;
        }
    }

    public sealed class FortWatergate : MonoBehaviour, IPlayerActivable
    {
        public const int BodiusId = 62044;
        static bool returnThroughGate;
        public Action Use;
        public void Activate(RaycastHit hit)
        {
            if (hit.distance <= PlayerActivate.DefaultActivationDistance &&
                GameManager.Instance.PlayerActivate.CurrentMode == PlayerActivateModes.Grab) Use();
        }

        internal static void Init()
        {
            PlayerEnterExit.OnTransitionDungeonInterior += args => FortMod.Guard("watergate chain", () => BuildChain(args.DaggerfallDungeon));
            PlayerEnterExit.OnTransitionDungeonExterior += args => FortMod.Guard("watergate return", () =>
            {
                if (!returnThroughGate) return;
                returnThroughGate = false;
                FortMod.Instance.StartCoroutine(Return());
            });
            SaveLoadManager.OnStartLoad += args => returnThroughGate = false;
        }

        internal static void Enter(FortLevel fort, Transform entry)
        {
            var gm = GameManager.Instance;
            DFLocation location;
            if (!fort.Host.Population(BodiusId).WatergateOpen || gm.PlayerEnterExit.IsPlayerInside ||
                !fort.Host.Find(out location, BodiusId)) return;
            gm.PlayerEnterExit.TransitionDungeonInterior(entry, new StaticDoor { doorType = DoorTypes.DungeonEntrance }, location, true);
        }

        static void BuildChain(DaggerfallDungeon dungeon)
        {
            if (dungeon == null || dungeon.StartMarker == null ||
                FortMod.FortKey(dungeon.Summary.LocationData.Exterior.RecordElement.Header.LocationId) != BodiusId ||
                dungeon.transform.Find("Bodius watergate chain") != null) return;
            var marker = dungeon.StartMarker.transform;
            Physics.SyncTransforms();
            Vector3 origin = marker.position + Vector3.up * 0.35f;
            var exits = DaggerfallStaticDoors.FindDoorsInCollections(dungeon.StaticDoorCollections, DoorTypes.DungeonExit);
            Vector3 place = origin;
            foreach (var offset in new[] { Vector3.right, Vector3.left, Vector3.forward, Vector3.back }.Select(v => v * 2.1f))
            {
                RaycastHit floor;
                if (!Physics.Raycast(origin + offset + Vector3.up, Vector3.down, out floor, 3f, ~0, QueryTriggerInteraction.Ignore) ||
                    floor.normal.y < 0.9f ||
                    exits != null && exits.Any(d => (DaggerfallStaticDoors.GetDoorPosition(d) - floor.point).sqrMagnitude < 2.25f) ||
                    Physics.CheckBox(floor.point + Vector3.up, new Vector3(0.3f, 0.95f, 0.3f), Quaternion.identity, ~0, QueryTriggerInteraction.Ignore)) continue;
                place = floor.point;
                break;
            }
            var root = new GameObject("Bodius watergate chain");
            root.transform.SetParent(dungeon.transform, false);
            root.transform.position = place;
            var iron = DungeonArt.Material(DungeonArt.WornIron());
            DungeonArt.Own(root, iron);
            var chain = root.AddComponent<FortWatergate>();
            var handle = root.AddComponent<BoxCollider>();
            handle.center = Vector3.up * 1.12f; handle.size = new Vector3(0.38f, 1.35f, 0.36f);
            for (int i = 0; i < 11; i++)
            {
                var link = GameObject.CreatePrimitive(PrimitiveType.Cube);
                link.name = "Chain link";
                link.transform.SetParent(root.transform, false);
                link.transform.localPosition = Vector3.up * (0.54f + 0.12f * i);
                link.transform.localScale = new Vector3(0.11f, 0.14f, 0.045f);
                link.transform.localRotation = Quaternion.Euler(0, i % 2 * 90, 0);
                link.GetComponent<Renderer>().sharedMaterial = iron;
                link.GetComponent<Collider>().enabled = false;
            }
            chain.audioSource = root.AddComponent<DaggerfallAudioSource>();
            chain.Use = chain.PullChain;
        }

        DaggerfallAudioSource audioSource;
        internal void PullChain()
        {
            var host = FortMod.Instance;
            var state = host.Population(BodiusId);
            if (!state.WatergateOpen)
            {
                state.WatergateOpen = true;
                audioSource.PlayOneShot(SoundClips.ActivateGrind);
                var level = host.GetLevel(BodiusId);
                if (level != null) level.RefreshWatergate();
                DaggerfallUI.AddHUDText("The watergate rises. Use the chain again to leave by the moat.");
                return;
            }
            returnThroughGate = true;
            GameManager.Instance.PlayerEnterExit.TransitionDungeonExterior(true);
        }

        static IEnumerator Return()
        {
            yield return null;
            yield return new WaitForEndOfFrame();
            var host = FortMod.Instance;
            float deadline = Time.realtimeSinceStartup + 10;
            do
            {
                if (host.Loading || GameManager.Instance.PlayerEnterExit.IsPlayerInside) yield break;
                var fort = host.GetLevel(BodiusId);
                if (fort != null && fort.isActiveAndEnabled)
                {
                    fort.RefreshWatergate();
                    FortMod.Warp(fort.transform.TransformPoint(FortLevel.WatergateMouth + Vector3.forward * 1.15f), 0);
                    yield break;
                }
                yield return null;
            } while (Time.realtimeSinceStartup < deadline);
        }
    }
}
