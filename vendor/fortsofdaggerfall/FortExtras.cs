using System.Collections;
using System.Collections.Generic;
using System.Linq;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Items;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    // 0.19.0 fort extras (owner request 2026-11-15): slaughterfish in moats, a caged captured soldier, the keep's sconce puzzle,
    // treasure map scraps, the escape tunnel's trapdoor. Their actors are linked on population like the soldiers (FortSoldiers.cs).
    public partial class FortLevel
    {
        // Notes, epitaphs and map scraps: DFU's word-wrapping message box (owner: one long line ran off the parchment).
        static void Note(params string[] lines)
        {
            var box = new DaggerfallWorkshop.Game.UserInterfaceWindows.DaggerfallMessageBox(DaggerfallUI.UIManager, DaggerfallUI.UIManager.TopWindow, true);
            box.SetText(lines); box.ClickAnywhereToClose = true; box.Show();
        }
        // A free spot of keep ground floor (fort-local), away from the given points.
        bool KeepFloorSpot(Vector3 p, float w, float d, System.Random rng, Vector3 room, IEnumerable<Vector3> avoid, out Vector3 at)
        {
            var away = avoid.ToList();
            for (int tries = 0; tries < 60; tries++)
            {
                at = new Vector3(p.x + ((float)rng.NextDouble() * 2 - 1) * (w / 2 - 1.6f), 0.06f, p.z + ((float)rng.NextDouble() * 2 - 1) * (d / 2 - 1.6f));
                var spot = at;
                if (away.Any(a => (new Vector2(a.x, a.z) - new Vector2(spot.x, spot.z)).sqrMagnitude < 9)) continue;
                if (Clear(at + Vector3.up * (room.y / 2 + 0.05f), room, "Keep paving")) return true;
            }
            at = Vector3.zero; return false;
        }
        List<Vector3> KeepFeatureSpots()
        {
            var list = new List<Vector3>();
            if (CellarDoor != null) list.Add(transform.InverseTransformPoint(CellarDoor.transform.position));
            if (DartFlagstone != null) list.Add(DartFlagstone.transform.localPosition);
            if (CaltropPatch != null) list.AddRange(CaltropPatch.GetComponentsInChildren<Renderer>().Take(1).Select(r => transform.InverseTransformPoint(r.bounds.center)));
            if (TunnelHatch != null) list.Add(TunnelHatch.transform.localPosition);
            list.Add(KeepFoot);
            return list;
        }

        // --- Escape tunnel: the keep's trapdoor --------------------------------------------------------------------------------
        // A flagstone a finger proud of the floor with an iron ring; lifting it (or climbing down the old well outside) crawls the
        // player through a narrow tunnel under the walls to the other end.
        // shortcut: a fade and a warp, no tunnel geometry under the terrain; build a real tunnel if the owner asks for one.
        public GameObject TunnelHatch { get; private set; }
        public DungeonTrigger TunnelHatchUse { get; private set; }
        public int TunnelCrawls { get; private set; }
        void TunnelHatchIn(Vector3 p, float w, float d, System.Random rng)
        {
            Vector3 at;
            if (!KeepFloorSpot(p, w, d, rng, new Vector3(1.3f, 1.8f, 1.3f), KeepFeatureSpots(), out at)) return;
            var hatch = Box("Loose flagstone", at + Vector3.up * 0.03f, new Vector3(1.0f, 0.05f, 1.0f), 3);
            Box("Flagstone ring", at + new Vector3(0, 0.062f, 0.3f), new Vector3(0.18f, 0.015f, 0.05f), 4).GetComponent<Collider>().enabled = false;
            TunnelHatch = hatch;
            TunnelHatchUse = Session.AddTrigger(hatch, "gimmick-tunnel-hatch", false, () => StartCoroutine(Crawl(false)));
        }
        bool crawling;
        IEnumerator Crawl(bool fromWell)
        {
            if (crawling || TunnelHatch == null || TunnelWell == null) yield break;
            crawling = true;
            var fade = DaggerfallUI.Instance.FadeBehaviour;
            fade.SmashHUDToBlack();
            yield return new WaitForSecondsRealtime(0.6f);
            Vector3 floor; float yaw;
            if (fromWell) { floor = TunnelHatch.transform.position + transform.right * 1.1f; yaw = transform.eulerAngles.y; }
            else
            {
                floor = TunnelWell.position + TunnelWell.forward * 1.7f; yaw = TunnelWell.eulerAngles.y;
                // The tunnel comes up the well shaft: the cover is forced up from below, snapping its padlock (0.21.0).
                if (!TunnelWellPadlock.IsBroken) TunnelWellPadlock.Damage(TunnelWellPadlock.State.Remaining);
                if (TunnelWellCover.Motion.State.Target < 0.5f) TunnelWellCover.OpenPermanently();
            }
            RaycastHit hit;
            if (Physics.Raycast(floor + Vector3.up * 1.5f, Vector3.down, out hit, 4, ~0, QueryTriggerInteraction.Ignore)) floor = hit.point;
            FortMod.Warp(floor, yaw); TunnelCrawls++;
            DaggerfallUnity.Instance.WorldTime.Now.RaiseTime(240);
            PlayDs("earth-crumble.ogg", floor, 0.4f);   // loose earth trickling at the tunnel's mouth
            DaggerfallUI.AddHUDText(fromWell ? "You climb down the well and crawl along a narrow tunnel under the walls, up into the keep." :
                "Beneath the flagstone a narrow tunnel runs under the walls and up an old well. You force its cover open and climb out.");
            fade.FadeHUDFromBlack(1.0f);
            crawling = false;
        }

        // --- Hidden lever puzzle ---------------------------------------------------------------------------------------------
        // Three torch sconces on the keep's ground floor walls. Turned in the right order (the clue: a note in the keep, or one of
        // the graveyard's epitaphs when the fort has one) a stone panel at the foot of the north wall sinks: a niche with a chest.
        public readonly List<GameObject> Sconces = new List<GameObject>();
        // The torch flats stay upright on the fort root (a billboard cannot tilt with a turned bracket): SeatTorches keeps each
        // one over its cup after a turn.
        public readonly List<Transform> SconceTorches = new List<Transform>();
        readonly List<Vector3> torchLift = new List<Vector3>();
        void SeatTorches() { for (int i = 0; i < SconceTorches.Count; i++) SconceTorches[i].position = Sconces[i].transform.position + torchLift[i]; }
        public int[] SconceOrder { get; private set; }
        public DungeonMover NichePanel { get; private set; }
        public string LeverHint { get; private set; }
        public Vector3 NicheFloor { get; private set; }
        int sconceStep;
        void LeverPuzzle(Vector3 p, float w, float d, System.Random rng)
        {
            // Wall faces: by the door (south wall, east of the doorway), the east wall, the north wall.
            var spots = new[] {
                new { Name = "by the door", From = new Vector3(p.x + 2.6f, 2.1f, p.z - d / 2 + 1.6f), Dir = Vector3.back },
                new { Name = "on the east wall", From = new Vector3(p.x + w / 2 - 1.8f, 2.1f, p.z - 0.6f), Dir = Vector3.right },
                new { Name = "on the north wall", From = new Vector3(p.x + 1.2f, 2.1f, p.z + d / 2 - 1.8f), Dir = Vector3.forward } };
            var faces = new List<Vector3>();
            foreach (var s in spots)
            {
                RaycastHit hit;
                if (!Physics.Raycast(transform.TransformPoint(s.From), transform.TransformDirection(s.Dir), out hit, 3, ~0, QueryTriggerInteraction.Ignore)) return;
                faces.Add(transform.InverseTransformPoint(hit.point));
            }
            // The niche: a stone housing proud of the north wall, its front panel sinking into the floor.
            float north = p.z + d / 2 - 0.7f; Vector3 niche = Vector3.zero; bool room = false;
            for (float x = p.x + w / 2 - 2.6f; x > p.x - w / 2 + 4.2f && !room; x -= 0.4f)
            {
                niche = new Vector3(x, 0.06f, north - 0.35f);
                room = Mathf.Abs(x - faces[2].x) > 1.2f && Clear(niche + Vector3.up * 0.8f, new Vector3(1.5f, 1.5f, 0.7f), "Keep north wall", "Keep paving") &&
                    Clear(niche + new Vector3(0, 0.9f, -0.9f), new Vector3(1.2f, 1.6f, 0.9f), "Keep paving");
            }
            if (!room) return;
            var placed = new List<KeyValuePair<string, GameObject>>();
            for (int i = 0; i < 3; i++)
            {
                Vector3 n = -spots[i].Dir;
                var bracket = MovingPart("Torch sconce", faces[i] + n * 0.12f);
                bracket.localRotation = Quaternion.LookRotation(n);
                Box("Torch sconce plate", Vector3.back * 0.09f, new Vector3(0.2f, 0.3f, 0.04f), 4, bracket);
                Box("Torch sconce arm", Vector3.zero, new Vector3(0.06f, 0.06f, 0.2f), 4, bracket).GetComponent<Collider>().enabled = false;
                var cup = Box("Torch sconce cup", new Vector3(0, 0.08f, 0.08f), new Vector3(0.14f, 0.1f, 0.14f), 4, bracket);
                // PlaceFlat takes fort-local positions: the cup top, from bracket space (was bracket-local: the torches stood at the fort centre).
                var torch = PlaceFlat("Sconce torch", 210, 18, transform.InverseTransformPoint(bracket.TransformPoint(Vector3.up * 0.13f + Vector3.forward * 0.08f)), transform).transform;
                SconceTorches.Add(torch); torchLift.Add(torch.position - cup.transform.position);
                placed.Add(new KeyValuePair<string, GameObject>(spots[i].Name, cup));
            }
            Box("Keep niche housing", niche + new Vector3(-0.67f, 0.75f, 0), new Vector3(0.16f, 1.5f, 0.7f), 0);
            Box("Keep niche housing", niche + new Vector3(0.67f, 0.75f, 0), new Vector3(0.16f, 1.5f, 0.7f), 0);
            Box("Keep niche housing", niche + new Vector3(0, 1.42f, 0), new Vector3(1.5f, 0.16f, 0.7f), 0);
            var panel = MovingPart("Keep niche panel", niche + new Vector3(0, 0.67f, -0.3f));
            Box("Keep niche panel", Vector3.zero, new Vector3(1.18f, 1.34f, 0.1f), 0, panel);
            Vector3 closed = panel.localPosition; NicheFloor = niche;
            NichePanel = Session.AddMover("gimmick-sconce-niche", 0, 1.36f, 0.7f, 0, false, v => panel.localPosition = closed + Vector3.down * v);
            MotionSound(panel, NichePanel, 1.36f, SoundClips.ActivateGrind, SoundClips.ActivateGrind);
            SconceOrder = Enumerable.Range(0, 3).OrderBy(i => rng.Next()).ToArray();
            string[] ordinals = { "first", "then", "last" };
            LeverHint = "Turn the torches as the old sergeant did: " + string.Join(", ", SconceOrder.Select((s, k) => ordinals[k] + " the one " + placed[s].Key).ToArray()) + ".";
            for (int i = 0; i < placed.Count; i++)
            {
                int index = i; var bracket = placed[i].Value.transform.parent;
                Sconces.Add(placed[i].Value);
                Session.AddTrigger(placed[i].Value, "gimmick-sconce-" + i, false, () => TurnSconce(index, bracket));
            }
        }
        public void TurnSconce(int index, Transform bracket)
        {
            if (sconceStep >= 3 || NichePanel.Motion.State.Target > 0) return;
            AudioAt(bracket).PlayOneShot(SoundClips.ActivateLockUnlock);
            bracket.localRotation *= Quaternion.Euler(0, 0, 90); SeatTorches();
            if (SconceOrder[sconceStep] != index)
            {
                sconceStep = 0;
                StartCoroutine(After(0.4f, () =>
                {
                    foreach (var cup in Sconces) cup.transform.parent.localRotation = Quaternion.LookRotation(cup.transform.parent.localRotation * Vector3.forward);
                    SeatTorches();
                    AudioAt(bracket).PlayOneShot(SoundClips.ActivateGrind);
                    DaggerfallUI.AddHUDText("The sconces clank back into place.");
                }));
                return;
            }
            if (++sconceStep < 3) return;
            NichePanel.OpenPermanently();
            DaggerfallUI.AddHUDText("Stone grinds: a niche opens at the foot of the north wall.");
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, transform.TransformPoint(NicheFloor + Vector3.up * 0.02f), transform,
                205, 21, DaggerfallUnity.NextUID);
            loot.WorldContext = WorldContext.Exterior; loot.customDrop = true; loot.name = "Sconce niche chest";
            var rng = new System.Random(LocationId * 31);
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(150 + rng.Next(200)));
            loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomJewellery());
        }
        // The keep's note with the sconce clue, when no graveyard carries it.
        public GameObject LeverNoteObject { get; private set; }
        void LeverNote(Vector3 p, float d)
        {
            if (LeverHint == null) return;
            Vector3 at = new Vector3(p.x - 2.4f, 1.6f, p.z - d / 2 + 0.7f + 0.012f);
            var note = Box("Nailed note", at, new Vector3(0.3f, 0.4f, 0.02f), 2);
            var paper = DungeonArt.Material(DungeonArt.Parchment()); owned.Add(paper); note.GetComponent<Renderer>().sharedMaterial = paper;
            string text = LeverHint; LeverNoteObject = note;
            Session.AddTrigger(note, "gimmick-sconce-note", false, () => Note("A note is nailed to the wall: \"" + text + "\""));
        }

        // --- Treasure map scraps ---------------------------------------------------------------------------------------------
        // Dungeon forts with a plain keep are grouped in threes (FortDeck.MapSet). Each keeps a scrap of a map; with all three, a
        // cairn outside the first fort of the set can be dug for a buried chest.
        public GameObject MapScrap { get; private set; }
        public Transform Cairn { get; private set; }
        int[] mapSet;
        public int[] MapSetIds { get { return mapSet; } }
        void TreasureScrap(Vector3 p, float w, float d, System.Random rng)
        {
            mapSet = FortDeck.MapSet(Host, LocationId);
            if (mapSet == null) return;
            var save = Host.Data;
            Vector3 at;
            if (!save.MapPieces.Contains(LocationId) && KeepFloorSpot(p, w, d, rng, new Vector3(0.6f, 0.4f, 0.6f), KeepFeatureSpots(), out at))
            {
                var scrap = Box("Treasure map scrap", at + Vector3.up * 0.012f, new Vector3(0.34f, 0.012f, 0.26f), 2, null, Quaternion.Euler(0, rng.Next(360), 0));
                var paper = DungeonArt.Material(DungeonArt.Parchment()); owned.Add(paper); scrap.GetComponent<Renderer>().sharedMaterial = paper;
                MapScrap = scrap;
                Session.AddTrigger(scrap, "gimmick-map-scrap", false, () => TakeScrap(scrap));
            }
        }
        public void TakeScrap(GameObject scrap)
        {
            var save = Host.Data;
            if (save.MapPieces.Contains(LocationId)) return;
            save.MapPieces.Add(LocationId);
            scrap.SetActive(false);
            string text = UpdateTreasureMapNote(save, mapSet, false);
            var input = InputManager.Instance;
            var key = input.GetBinding(InputManager.Actions.NoteBook);
            string notebook = key == KeyCode.None ? "Notebook" : "Notebook (" + input.GetKeyString(key) + ")";
            Note(text, "The clue is recorded in your " + notebook + ".");
        }
        internal static string UpdateTreasureMapNote(FortSave save, int[] set, bool dug)
        {
            string place = FortMod.SiteName(set[0]);
            var missing = set.Where(id => !save.MapPieces.Contains(id)).Select(FortMod.SiteName).ToArray();
            string text = dug ? "I dug up the chest by the cairn outside " + place + "."
                : missing.Length > 0 ? "I found " + (set.Length - missing.Length) + " of " + set.Length +
                    " map scraps. The map shows a cairn outside " + place + ". Look for the remaining " +
                    (missing.Length == 1 ? "scrap at " : "scraps at ") + string.Join(" and ", missing) + "."
                : "The three scraps fit together. Dig at the cairn outside " + place + ".";

            string title = "Treasure map for " + place + ". ";
            var notebook = GameManager.Instance.PlayerEntity.Notebook;
            int index = notebook.GetNotes().FindIndex(note => string.Join(" ", note.Skip(2)
                .Where(token => !string.IsNullOrEmpty(token.text)).Select(token => token.text.Trim()))
                .StartsWith(title, System.StringComparison.Ordinal));
            if (index >= 0) notebook.RemoveNote(index);
            notebook.AddNote(title + text, Mathf.Max(0, index));
            return text;
        }
        public DungeonTrigger CairnDig { get; private set; }
        void BuildCairn(System.Random rng)
        {
            if (mapSet == null || mapSet[0] != LocationId) return;
            Vector3 outward = GateOutward(), side = Vector3.Cross(Vector3.up, outward);
            foreach (var dir in new[] { side, -side, -outward, outward })
            {
                Vector3 at = BeyondWalls(dir, 10f);
                if (!OutsideClear(at, new Vector3(2.2f, 1.6f, 2.2f))) continue;
                if ((TunnelWell != null && Vector3.Distance(at, TunnelWell.localPosition) < 6) || (Graveyard != null && Vector3.Distance(at, Graveyard.localPosition) < 9)) continue;
                var cairn = Cairn = OutsideRoot("Cairn", at, rng.Next(360));
                foreach (var s in new[] { new Vector4(0, 0.25f, 0, 0.62f), new Vector4(0.12f, 0.68f, 0.05f, 0.45f), new Vector4(-0.05f, 0.98f, -0.04f, 0.3f), new Vector4(0.5f, 0.12f, 0.3f, 0.3f) })
                    Box("Cairn stone", new Vector3(s.x, s.y, s.z), Vector3.one * s.w, 0, cairn, Quaternion.Euler(rng.Next(30), rng.Next(360), rng.Next(30)));
                var earth = Box("Cairn earth", new Vector3(-0.7f, 0.06f, 0.2f), new Vector3(1.0f, 0.12f, 1.2f), 8, cairn);
                CairnDig = Session.AddTrigger(earth, "gimmick-cairn", false, () => DigCairn(earth.transform));
                Session.AddTrigger(cairn.GetChild(0).gameObject, "gimmick-cairn-stone", false, () => DigCairn(earth.transform));
                return;
            }
        }
        public void DigCairn(Transform earth)
        {
            var state = Host.Population(LocationId); var save = Host.Data;
            if (state.TreasureDug) { DaggerfallUI.AddHUDText("Only the hole you dug remains."); return; }
            if (mapSet == null || !mapSet.All(id => save.MapPieces.Contains(id)))
            {
                Note("Stones have been piled here with care. Something may be buried beneath, but you would need to know where to dig.");
                return;
            }
            state.TreasureDug = true;
            AudioAt(earth).PlayOneShot(SoundClips.ActivateGrind);
            var loot = GameObjectHelper.CreateLootContainer(LootContainerTypes.RandomTreasure, InventoryContainerImages.Chest, earth.position + Vector3.up * 0.05f, transform,
                205, 21, DaggerfallUnity.NextUID);
            loot.WorldContext = WorldContext.Exterior; loot.customDrop = true; loot.name = "Buried treasure chest";
            var rng = new System.Random(LocationId * 17);
            loot.Items.AddItem(ItemBuilder.CreateGoldPieces(450 + rng.Next(400)));
            for (int i = 0; i < 3; i++) loot.Items.AddItem(ItemBuilder.CreateRandomGem());
            loot.Items.AddItem(ItemBuilder.CreateRandomJewellery());
            loot.Items.AddItem(ItemBuilder.CreateRandomPotion());
            DaggerfallUI.AddHUDText("You dig beneath the cairn and strike the lid of a buried chest!");
            UpdateTreasureMapNote(save, mapSet, true);
        }

        // --- Captured soldier ------------------------------------------------------------------------------------------------
        // Owner: a chance per fort (Gimmicks / CapturedSoldierChance) of a new cage in the courtyard holding a soldier of the region
        // (Redguards in Hammerfell). Its lever opens the cage; the soldier then fights at the player's side while they are here.
        // 1.0.5 (owner): one to three soldiers (half the cages hold one, 30% two, 20% three); opened, all of them join.
        public CageSpot CaptiveCage { get; private set; }
        public FortSoldier Captive { get { return Captives.Count > 0 ? Captives[0] : null; } }
        public readonly List<FortSoldier> Captives = new List<FortSoldier>();
        internal static int CaptiveCount(int fort) { int roll = new System.Random(fort * 13 + 7).Next(100); return roll < 50 ? 1 : roll < 80 ? 2 : 3; }
        void CaptiveCageIn(System.Random rng)
        {
            var spots = YardSpots(2.8f, 1.2f).Where(s => (s - Courtyard).sqrMagnitude > 49 && CageSpots.All(c => (s - c.Floor).sqrMagnitude > 36)).ToList();
            if (spots.Count == 0) return;
            var at = spots[rng.Next(spots.Count)];
            Cage(40, at, 1.45f, 1.6f, YardCageHeight);
            CaptiveCage = CageSpots[CageSpots.Count - 1]; CageSpots.RemoveAt(CageSpots.Count - 1);   // never a prisoner's cage
        }
        int CaptiveKind { get { return !string.IsNullOrEmpty(Plan.DesertPalette) ? FortSoldierRegistry.RedguardFor(RegionName) : FortSoldierRegistry.ForRegion(RegionName); } }
        void LinkCaptive(FortPopulation state)
        {
            if (CaptiveCage == null) return;
            int kind = CaptiveKind; FortSoldierRegistry.Register(kind);
            if (state.Captives == null && state.Captive != 0) state.Captives = new[] { state.Captive };   // an older save's single captive
            if (state.Captives == null)
            {
                int count = CaptiveCount(LocationId); var places = CaptiveCage.Places; state.Captives = new ulong[count];
                var band = FortSoldierRegistry.CageBand(kind, count);   // 1.0.7 (owner): of two or three, the last an archer
                for (int i = 0; i < count; i++)
                {
                    Vector3 at = places.Length > i ? places[i] : places[0] + new Vector3((i - 1) * 0.8f, 0, 0.6f);
                    FortSoldierRegistry.Register(band[i]);
                    var made = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(band[i]), (MobileTypes)band[i], at + Vector3.up, MobileGender.Male, transform, MobileReactions.Passive);
                    var e = made.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Captives[i] = DaggerfallUnity.NextUID;
                }
                state.Captive = state.Captives[0];
            }
            foreach (var e in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => state.Captives.Contains(x.LoadID) && x.GetComponent<FortSoldier>() == null).ToList())
                LinkOneCaptive(e.gameObject, state);
        }
        void LinkOneCaptive(GameObject go, FortPopulation state)
        {
            var walker = go.AddComponent<FortSoldier>();
            walker.Peaceful = !state.CaptiveFreed; walker.Radius = 3; walker.Speed = 1.4f;
            var cage = CaptiveCage;
            walker.Held = () => cage.Mover.Motion.State.Value < cage.OpenAt;
            walker.Init(go.transform.position);
            var enemyType = Plan.Enemies.Length > 0 ? (int)Plan.Enemies[0].Type : (int)MobileTypes.Barbarian;
            if (state.CaptiveFreed) { walker.SetTeam(MobileTeams.PlayerAlly); walker.Follow = GameManager.Instance.PlayerObject.transform; }
            else walker.SetTeam(EnemyBasics.Enemies.First(x => x.ID == enemyType).Team);   // the garrison leaves its captive be
            Captives.Add(walker);
            go.AddComponent<FortCaptive>().Init(this, walker, state);
        }
        // Not one of the fort's foes: soldiers, quest captives, prisoners and the caged captured soldiers. 1.0.9 (user report: Banish
        // the Conjurers finished only once the caged soldier was killed): captives and prisoners also by their saved LoadIDs, so one
        // DFU rebuilt without its FortSoldier still never counts as a foe.
        internal bool Bystander(DaggerfallEnemy e)
        {
            if (e.GetComponent<FortSoldier>() != null || e.GetComponent<FortUnharmed>() != null || FortSoldierRegistry.IsPrisoner(e.MobileUnit.Enemy.ID)) return true;
            var state = Host.Population(LocationId);
            bool held = state.Captives != null && state.Captives.Contains(e.LoadID) || state.Captive != 0 && state.Captive == e.LoadID ||
                Host.Data.Prisoners != null && Host.Data.Prisoners.Any(p => p.Fort == LocationId && p.LoadId == e.LoadID);
            if (held && unlinkedLogged.Add(e.LoadID)) Debug.LogWarning("[Forts] " + name + ": captive " + e.name + " (" + e.LoadID + ") has no FortSoldier; not counted as a foe");
            return held;
        }
        readonly HashSet<ulong> unlinkedLogged = new HashSet<ulong>();
        internal void FreeCaptive(FortSoldier opened, FortPopulation state)
        {
            state.CaptiveFreed = true;
            foreach (var walker in Captives.Where(w => w != null))
            {
                walker.Peaceful = false; walker.SetTeam(MobileTeams.PlayerAlly);
                if (CaptiveCage.Exit != null) foreach (var point in CaptiveCage.Exit) walker.Route.Enqueue(transform.TransformPoint(point));
                walker.Follow = GameManager.Instance.PlayerObject.transform;
            }
            int freed = Captives.Count(w => w != null); FortMod.Guard("legends captives", () => FortLegends.CaptivesFreed(LocationId, freed));
            DaggerfallUI.AddHUDText(Captives.Count > 1 ? "The captured soldiers step out: \"Thank the Divines! We'll fight at your side.\""
                : "The captured soldier steps out: \"Thank the Divines! I'll fight at your side.\"");
        }

        // --- Slaughterfish ---------------------------------------------------------------------------------------------------
        public readonly List<FortMoatFish> MoatFish = new List<FortMoatFish>();
        internal float MoatSurfaceLocal { get { return MoatWater; } }
        void LinkFish(FortPopulation state)
        {
            if (!Has(FortDeck.Slaughterfish) || MoatCells == 0) return;
            if (state.Fish == null)
            {
                var rng = new System.Random(LocationId);
                int count = 2 + rng.Next(2);
                state.Fish = new ulong[count];
                for (int i = 0; i < count; i++)
                {
                    var go = GameObjectHelper.CreateEnemy("Slaughterfish", MobileTypes.Slaughterfish, RandomWetCell(rng) + Vector3.up * 0.15f, parent: transform);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Fish[i] = DaggerfallUnity.NextUID;
                }
            }
            foreach (var e in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => state.Fish.Contains(x.LoadID) && x.GetComponent<FortMoatFish>() == null))
                MoatFish.Add(e.gameObject.AddComponent<FortMoatFish>().Init(this));
        }
        internal Vector3 RandomWetCell(System.Random rng)
        {
            var cells = Enumerable.Range(0, wet.Length).Where(i => wet[i]).ToList();
            int c = cells[rng.Next(cells.Count)];
            return Cell(c % Plan.Width + 0.5f, MoatWater, c / Plan.Width + 0.5f);
        }
    }

    // Watches a caged captive's cage; freed, he joins the player.
    public class FortCaptive : MonoBehaviour
    {
        FortLevel level; FortSoldier walker; FortPopulation state;
        public FortCaptive Init(FortLevel fort, FortSoldier soldier, FortPopulation population) { level = fort; walker = soldier; state = population; return this; }
        void Update()
        {
            if (level == null || walker == null || state.CaptiveFreed) return;
            var cage = level.CaptiveCage;
            if (cage != null && cage.Mover.Motion.State.Value >= cage.OpenAt) level.FreeCaptive(walker, state);
        }
    }

    // Slaughterfish in a fort moat. DFU only swims fish below a dungeon block's water level; outdoors this keeps them in the moat's
    // wet cells at the surface (half above the opaque water: fin and back), circling, and chasing a swimmer within 18 m.
    public class FortMoatFish : MonoBehaviour
    {
        FortLevel level; Vector3 goal; float wait; System.Random rng;
        DaggerfallEntityBehaviour entity; EnemySenses senses; EnemyMotor motor;
        public bool Chasing { get; private set; }
        public FortMoatFish Init(FortLevel fort)
        {
            level = fort; rng = new System.Random(GetInstanceID());
            entity = GetComponent<DaggerfallEntityBehaviour>(); senses = GetComponent<EnemySenses>(); motor = GetComponent<EnemyMotor>();
            goal = level.RandomWetCell(rng); return this;
        }
        void Update()
        {
            if (level == null || entity == null || entity.Entity.CurrentHealth <= 0 || Time.deltaTime <= 0) return;
            var root = level.transform; var player = GameManager.Instance.PlayerObject.transform;
            Vector3 me = root.InverseTransformPoint(transform.position), them = root.InverseTransformPoint(player.position);
            bool swimmer = level.IsMoat(player.position) && them.y < level.MoatSurfaceLocal + 1.6f;
            bool was = Chasing;
            Chasing = swimmer && (new Vector2(them.x, them.z) - new Vector2(me.x, me.z)).magnitude < 18;
            if (Chasing && !was) { var splash = GetComponent<DaggerfallAudioSource>(); if (splash == null) splash = gameObject.AddComponent<DaggerfallAudioSource>(); splash.PlayOneShot(SoundClips.SplashSmall); }
            Vector3 target = Chasing ? them : goal; float speed = Chasing ? 3.2f : 1.2f;
            if (!Chasing && (new Vector2(goal.x, goal.z) - new Vector2(me.x, me.z)).magnitude < 0.5f)
            {
                wait -= Time.deltaTime;
                if (wait <= 0) { goal = level.RandomWetCell(rng); wait = 1 + (float)rng.NextDouble() * 3; }
            }
            Vector3 step = target - me; step.y = 0;
            float distance = step.magnitude;
            if (Chasing && distance < 1.1f) step = Vector3.zero;   // in reach: DFU's own attack bites
            if (step.sqrMagnitude > 1e-6f)
            {
                float move = Mathf.Min(distance, speed * Time.deltaTime);
                Vector3 next = me + step.normalized * move;
                if (!Wet(next)) next = me + new Vector3(Mathf.Sign(step.x) * move, 0, 0);
                if (!Wet(next)) next = me + new Vector3(0, 0, Mathf.Sign(step.z) * move);
                if (!Wet(next)) next = me;
                me = new Vector3(next.x, me.y, next.z);
                transform.rotation = Quaternion.LookRotation(root.TransformDirection(step.normalized));
            }
            me.y = level.MoatSurfaceLocal + 0.15f;
            transform.position = root.TransformPoint(me);
            if (!swimmer && motor != null) motor.GiveUpTimer = 0;   // only swimmers are bitten
        }
        bool Wet(Vector3 local) { return level.IsMoat(level.transform.TransformPoint(local)); }
    }
}
