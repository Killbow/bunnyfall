using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport.ModSettings;
using Wenzil.Console;
using DfuModSettings = DaggerfallWorkshop.Game.Utility.ModSupport.ModSettings.ModSettings;

namespace DungeonTraps
{
    /// <summary>
    /// Mod entry point: each time a dungeon is built (entering, loading a save, teleporting in) it lays spike and
    /// arrow traps on spots of the dungeon's own random enemy and treasure markers. The same dungeon always gets
    /// the same traps; nothing is saved. Castles in cities get none.
    /// </summary>
    public class DungeonTrapsMod : MonoBehaviour
    {
        public const string LogPrefix = "[DungeonTraps] ";
        public const string Section = "Traps";

        public static DungeonTrapsMod Instance { get; private set; }
        /// <summary>Percent of the suitable spots that get a trap.</summary>
        public static int DensityPercent = 30;
        /// <summary>Trap damage in percent.</summary>
        public static int DamagePercent = 100;
        /// <summary>Settings section of each kind, indexed by TrapKind.</summary>
        public static readonly string[] KindSections = { "Spikes", "Arrows", "Blades", "Crushers", "Boulders", "Rockfall", "Logs", "Glyphs", "GasVents",
                                                         "SquareCeilings", "RectCeilings", "BearTraps", "PoisonDarts", "AlarmPlates", "Nets",
                                                         "FlameJets", "SpearWalls", "TrappedChests", "ClosingWalls", "TrappedDoors" };
        static readonly int[] DefaultMax = { 10, 8, 4, 2, 1, 4, 3, 4, 4, 1, 1, 4, 4, 3, 3, 3, 3, 3, 1, 3 };
        /// <summary>Per kind (indexed by TrapKind): switched on, and the most of it in one dungeon.</summary>
        public static readonly bool[] Enabled = { true, true, true, true, true, true, true, true, true, true, true,
                                                  true, true, true, true, true, true, true, true, true };
        public static readonly int[] MaxPerDungeon = { 10, 8, 4, 2, 1, 4, 3, 4, 4, 1, 1, 4, 4, 3, 3, 3, 3, 3, 1, 3 };
        /// <summary>Glyph spells beyond the original four (Glyphs section): silence, curse, blindness, teleport.</summary>
        public static readonly string[] GlyphSpellKeys = { "Silence", "Curse", "Blindness", "Teleport" };
        public static readonly bool[] GlyphSpells = { true, true, true, true };
        /// <summary>Percent of trapped chests that are mimics (TrappedChests section).</summary>
        public static int MimicPercent = 35;
        /// <summary>Mimics use DFU's own creature sounds instead of their recorded voice (TrappedChests section).</summary>
        public static bool MimicVanillaSounds;
        /// <summary>Chest and mimic sprites: 0 low, 1 standard, 2 HD (TrappedChests section).</summary>
        public static int MimicTextures = 1;
        /// <summary>Seconds a descending ceiling takes to bring its spikes down to head height.</summary>
        public static int CeilingSeconds = 15;
        /// <summary>Triggers stay hidden until the player notices them (Stealth, Luck, sneaking).</summary>
        public static bool HiddenTraps = true;
        /// <summary>Who besides the player sets traps off: TrapRules.EnemiesNever, EnemiesNearPlayer or EnemiesAlways.</summary>
        public static int EnemyTriggers = TrapRules.EnemiesNearPlayer;
        /// <summary>Traps hurt monsters (off: they set traps off but take no harm).</summary>
        public static bool EnemiesHurt = true;
        /// <summary>Followers (DFU's PlayerAlly team: summons, Language Skills Overhaul, ANPC companions) set traps off.</summary>
        public static bool FollowersTrigger = false;
        /// <summary>Traps hurt followers.</summary>
        public static bool FollowersHurt = true;
        /// <summary>Self-test only: a fixed d100 roll for noticing traps (0: random).</summary>
        public static int TestDetectRoll;
        float nextDetect;
        /// <summary>Self-test only: added to the dungeon's seed to try other layouts.</summary>
        public static int TestSeedOffset;

        /// <summary>Traps of the current dungeon.</summary>
        public readonly List<Trap> Traps = new List<Trap>();
        /// <summary>Suitable spots found in the current dungeon.</summary>
        public int Spots;
        public string LastReport = "No dungeon yet.";

        static Mod mod;
        const float FlashSeconds = 0.4f;
        float flashStart = -10f;
        float flashAlpha;
        /// <summary>Red flashes shown since the game started (self-test).</summary>
        public int Flashes;

        [Invoke(StateManager.StateTypes.Start, 0)]
        public static void Init(InitParams initParams)
        {
            mod = initParams.Mod;
            Mimic.Register(); // before DFU builds its enemy table; leaves it to Daggerfall Enemy Expansion if that is on
            GameObject go = new GameObject("DungeonTraps");
            DontDestroyOnLoad(go);
            Instance = go.AddComponent<DungeonTrapsMod>();
            if (mod.HasSettings)
            {
                mod.LoadSettingsCallback = Instance.ApplySettings;
                mod.LoadSettings();
            }
            PlayerEnterExit.OnTransitionDungeonInterior += Instance.OnDungeonInterior;
            ConsoleCommandsDatabase.RegisterCommand("dungeon_traps",
                "Dungeon Traps: traps in this dungeon, the nearest one, and the settings. 'dungeon_traps next': go to the next trap.", "dungeon_traps [next]", InfoCommand);
            // The self-test (survey, showcase, playtest starts) is left out of release builds.
            Type selfTest = Type.GetType("DungeonTraps.SelfTest");
            if (selfTest != null)
                selfTest.GetMethod("Register").Invoke(null, new object[] { Instance });
            mod.IsReady = true;
        }

        void OnDungeonInterior(PlayerEnterExit.TransitionEventArgs args)
        {
            ClearTraps();
            StartCoroutine(PlaceNextFrame(args.DaggerfallDungeon));
        }

        /// <summary>
        /// One frame later, so mods that rebuild the dungeon on the same event (Arena in Daggerfall hides DFU's blocks and
        /// builds its own level) have finished, whatever the load order.
        /// </summary>
        System.Collections.IEnumerator PlaceNextFrame(DaggerfallDungeon dungeon)
        {
            yield return null;
            if (dungeon == null)
                yield break;
            try
            {
                PlaceTraps(dungeon);
            }
            catch (Exception e)
            {
                // A layout this code did not expect must never break entering the dungeon.
                LogError("placing traps failed: " + e);
            }
        }

        /// <summary>
        /// Part of the dungeon as it is played: inside a DFU block, if the block is active (DFU keeps its random-monster
        /// markers inactive in live blocks); elsewhere (a mod's own level), if active. Hidden blocks are not.
        /// </summary>
        public static bool Live(Component c)
        {
            for (Transform t = c.transform; t != null; t = t.parent)
                if (t.GetComponent<DaggerfallRDBBlock>() != null)
                    return t.gameObject.activeInHierarchy;
            return c.gameObject.activeInHierarchy;
        }

        void AddSpot(Vector3 p, List<float[]> candidates, List<RaycastHit> floors, ref int noFloor)
        {
            RaycastHit floor;
            if (!FloorAt(p, out floor))
                noFloor++;
            else
            {
                candidates.Add(Point(floor.point));
                floors.Add(floor);
            }
        }

        void ApplySettings(DfuModSettings settings, ModSettingsChange change)
        {
            DensityPercent = Mathf.Clamp(Read(delegate { return settings.GetInt(Section, "Density"); }, 30), 0, 100);
            DamagePercent = Mathf.Clamp(Read(delegate { return settings.GetInt(Section, "Damage"); }, 100), 25, 300);
            HiddenTraps = Read(delegate { return settings.GetBool(Section, "HiddenTraps"); }, true);
            CeilingSeconds = Mathf.Clamp(Read(delegate { return settings.GetInt(Section, "CeilingSeconds"); }, 15), 5, 60);
            EnemyTriggers = Mathf.Clamp(Read(delegate { return settings.GetInt(Section, "EnemyTriggers"); }, TrapRules.EnemiesNearPlayer),
                TrapRules.EnemiesNever, TrapRules.EnemiesAlways);
            EnemiesHurt = Read(delegate { return settings.GetBool(Section, "EnemiesHurt"); }, true);
            FollowersTrigger = Read(delegate { return settings.GetBool(Section, "FollowersTrigger"); }, false);
            FollowersHurt = Read(delegate { return settings.GetBool(Section, "FollowersHurt"); }, true);
            string kinds = "";
            for (int k = 0; k < TrapRules.KindCount; k++)
            {
                string section = KindSections[k];
                Enabled[k] = Read(delegate { return settings.GetBool(section, "Enabled"); }, true);
                MaxPerDungeon[k] = Mathf.Clamp(Read(delegate { return settings.GetInt(section, "MaxPerDungeon"); }, DefaultMax[k]), 0, 30);
                kinds += ", " + section.ToLowerInvariant() + " " + (Enabled[k] ? "up to " + MaxPerDungeon[k] : "off");
            }
            for (int g = 0; g < GlyphSpells.Length; g++)
            {
                string key = GlyphSpellKeys[g];
                GlyphSpells[g] = Read(delegate { return settings.GetBool("Glyphs", key); }, true);
                if (!GlyphSpells[g])
                    kinds += ", no " + key.ToLowerInvariant() + " glyphs";
            }
            MimicPercent = Mathf.Clamp(Read(delegate { return settings.GetInt("TrappedChests", "MimicPercent"); }, 35), 0, 100);
            MimicVanillaSounds = Read(delegate { return settings.GetInt("TrappedChests", "MimicSounds"); }, 0) == 1;
            MimicTextures = Mathf.Clamp(Read(delegate { return settings.GetInt("TrappedChests", "MimicTextures"); }, 1), 0, 2);
            kinds += ", mimics " + MimicPercent + "% of chests (registered by " + Mimic.RegisteredBy + ", " + (MimicVanillaSounds ? "vanilla sounds" : "mimic voice") + ", " +
                new[] { "low", "standard", "HD" }[MimicTextures] + " textures)";
            Log("Settings: density " + DensityPercent + "%, damage " + DamagePercent + "%, hidden traps " + HiddenTraps +
                ", enemies set off traps " + new[] { "never", "near the player", "always" }[EnemyTriggers] +
                ", enemies hurt " + EnemiesHurt + ", followers set off traps " + FollowersTrigger + ", followers hurt " + FollowersHurt + kinds + " (from the next dungeon on).");
        }

        static T Read<T>(Func<T> get, T fallback)
        {
            try
            {
                return get();
            }
            catch (Exception)
            {
                return fallback;
            }
        }

        /// <summary>A red flash over the screen that fades out; share: damage as a part of max health (stronger for bigger hits).</summary>
        public void Flash(float share)
        {
            flashStart = Time.unscaledTime;
            flashAlpha = Mathf.Clamp(0.3f + share, 0.3f, 0.6f);
            Flashes++;
        }

        float blindUntil = -10f;

        /// <summary>A blindness glyph: the screen goes almost black, clearing over the last second.</summary>
        public void Blind(float seconds)
        {
            blindUntil = Time.time + seconds;
        }

        public bool Blinded { get { return Time.time < blindUntil; } }

        void OnGUI()
        {
            if (Event.current.type == EventType.Repaint && Time.time < blindUntil)
            {
                GUI.depth = -99;
                Color was = GUI.color;
                GUI.color = new Color(0f, 0f, 0f, 0.95f * Mathf.Clamp01(blindUntil - Time.time));
                GUI.DrawTexture(new Rect(0, 0, Screen.width, Screen.height), Texture2D.whiteTexture);
                GUI.color = was;
            }
            float t = (Time.unscaledTime - flashStart) / FlashSeconds;
            if (t >= 1f || Event.current.type != EventType.Repaint)
                return;
            GUI.depth = -100; // over the HUD
            Color old = GUI.color;
            GUI.color = new Color(0.75f, 0f, 0f, flashAlpha * (1f - t));
            GUI.DrawTexture(new Rect(0, 0, Screen.width, Screen.height), Texture2D.whiteTexture);
            GUI.color = old;
        }

        const float ShakeSeconds = 0.6f;
        float shakeStart = -10f, shakeStrength;
        /// <summary>Camera shakes since the game started (self-test).</summary>
        public int Shakes;

        /// <summary>Shakes the camera for a crash at this point: full within 5 m of the player, nothing beyond 20 m.</summary>
        public void Shake(Vector3 at)
        {
            GameObject player = GameManager.Instance.PlayerObject;
            if (player == null)
                return;
            float strength = Mathf.Clamp01(1f - (Vector3.Distance(player.transform.position, at) - 5f) / 15f);
            if (strength <= 0f)
                return;
            shakeStart = Time.time;
            shakeStrength = strength;
            Shakes++;
        }

        /// <summary>
        /// Twice a second: each hidden trap the player comes within DetectRange of, in sight, gets one roll to be
        /// noticed per approach (DetectChance). Noticing it shows its trigger, says so and trains Stealth.
        /// </summary>
        /// <summary>Arrows, target spells and thrown Physical Items striking trip wires and levers.</summary>
        public readonly ShotTracker Shots = new ShotTracker();

        void Update()
        {
            if (!GameManager.IsGamePaused && Traps.Count > 0)
            {
                Shots.Update(Traps);
                RecordWalked();
            }
            if (!HiddenTraps || Time.time < nextDetect || GameManager.IsGamePaused || Traps.Count == 0)
                return;
            nextDetect = Time.time + 0.5f;
            GameObject player = GameManager.Instance.PlayerObject;
            Camera cam = GameManager.Instance.MainCamera;
            if (player == null || cam == null)
                return;
            PlayerEntity entity = GameManager.Instance.PlayerEntity;
            foreach (Trap t in Traps)
            {
                if (t == null || t.Detected)
                    continue;
                if (Vector3.Distance(player.transform.position, t.transform.position) > TrapRules.DetectRange)
                {
                    t.RolledNear = false;
                    continue;
                }
                if (t.RolledNear || Physics.Linecast(cam.transform.position, t.transform.position + Vector3.up * 0.2f, Trap.GeometryMask, QueryTriggerInteraction.Ignore))
                    continue;
                t.RolledNear = true;
                int chance = TrapRules.DetectChance(entity.Skills.GetLiveSkillValue(DFCareer.Skills.Stealth), entity.Stats.LiveLuck,
                    GameManager.Instance.SpeedChanger.isSneaking);
                int roll = TestDetectRoll > 0 ? TestDetectRoll : UnityEngine.Random.Range(1, 101);
                if (roll > chance)
                    continue;
                t.Reveal();
                entity.TallySkill(DFCareer.Skills.Stealth, 1);
                DaggerfallUI.AddHUDText("You notice a " + t.TriggerName + ".");
            }
        }

        void LateUpdate()
        {
            float t = (Time.time - shakeStart) / ShakeSeconds;
            Camera cam = GameManager.Instance.MainCamera;
            if (t >= 1f || cam == null || GameManager.IsGamePaused)
                return;
            // Mouse look sets the camera's rotation afresh every frame, so this nudge never adds up.
            float a = shakeStrength * (1f - t) * 2.5f;
            cam.transform.localRotation *= Quaternion.Euler(UnityEngine.Random.Range(-a, a), UnityEngine.Random.Range(-a, a), 0f);
        }

        public void ClearTraps()
        {
            foreach (Trap t in Traps)
            {
                if (t == null)
                    continue;
                ChestTrap chest = t as ChestTrap;
                if (chest != null)
                    chest.ReleaseLoot();
                Destroy(t.gameObject);
            }
            Traps.Clear();
            Shots.Clear();
            Spots = 0;
            SpotFloors.Clear();
            Walked.Clear();
        }

        /// <summary>Floor points of the dungeon's suitable spots (teleport glyphs send people to one).</summary>
        public readonly List<Vector3> SpotFloors = new List<Vector3>();

        /// <summary>Teleports done by glyphs (self-test).</summary>
        public int Teleports;

        /// <summary>
        /// Floor points the player has walked on in this dungeon, 4 m apart. Teleport glyphs land only on or within sight of
        /// these: dungeons have unused segments no corridor leads to, and markers there are as valid as any.
        /// </summary>
        public readonly List<Vector3> Walked = new List<Vector3>();
        const float WalkedSpacing = 4f, WalkedSight = 12f;

        void RecordWalked()
        {
            PlayerMotor motor = GameManager.Instance.PlayerMotor;
            CharacterController cc = GameManager.Instance.PlayerController;
            if (motor == null || cc == null || !motor.IsGrounded || motor.IsSwimming)
                return;
            Vector3 floor = cc.transform.position + Vector3.down * (cc.height / 2f);
            if (Walked.Count > 0 && Vector3.Distance(Walked[Walked.Count - 1], floor) < WalkedSpacing)
                return;
            foreach (Vector3 w in Walked)
                if (Vector3.Distance(w, floor) < WalkedSpacing)
                    return;
            Walked.Add(floor);
        }

        /// <summary>Trap spots in clear sight of a walked point, and the walked points: places the player can walk from.</summary>
        public List<Vector3> ReachableFloors()
        {
            List<Vector3> result = new List<Vector3>(Walked);
            foreach (Vector3 p in SpotFloors)
                foreach (Vector3 w in Walked)
                    if (Vector3.Distance(p, w) < WalkedSight &&
                        !Physics.Linecast(w + Vector3.up, p + Vector3.up, Trap.GeometryMask, QueryTriggerInteraction.Ignore))
                    {
                        result.Add(p);
                        break;
                    }
            return result;
        }

        /// <summary>Moves someone to a random reachable spot at least 15 m away, clear of traps. False if none.</summary>
        public bool TeleportAway(DaggerfallEntityBehaviour target, Vector3 from)
        {
            CharacterController cc = target.GetComponent<CharacterController>();
            List<Vector3> floors = ReachableFloors();
            if (cc == null || floors.Count == 0)
                return false;
            for (int attempt = 0; attempt < 30; attempt++)
            {
                Vector3 p = floors[UnityEngine.Random.Range(0, floors.Count)];
                if (Vector3.Distance(p, from) < 15f)
                    continue;
                bool nearTrap = false;
                foreach (Trap t in Traps)
                    if (t != null && Vector3.Distance(t.transform.position, p) < 3f)
                        nearTrap = true;
                if (nearTrap)
                    continue;
                cc.enabled = false;
                target.transform.position = p + Vector3.up * (cc.height / 2f + 0.05f);
                cc.enabled = true;
                Teleports++;
                return true;
            }
            return false;
        }

        /// <summary>Lays this dungeon's traps (again), replacing any it has.</summary>
        public void PlaceTraps(DaggerfallDungeon dungeon)
        {
            ClearTraps();
            if (dungeon == null)
                return;
            DFLocation location = dungeon.Summary.LocationData;
            string name = location.Name;
            if (location.MapTableData.LocationType == DFRegion.LocationTypes.TownCity)
            {
                LastReport = name + ": a city castle, no traps.";
                Log(LastReport);
                return;
            }

            List<float[]> candidates = new List<float[]>();
            List<RaycastHit> floors = new List<RaycastHit>();
            List<float[]> safe = new List<float[]>();
            List<float[]> clear = new List<float[]>();
            int markers = 0, noFloor = 0, wet = 0;
            foreach (Billboard b in dungeon.GetComponentsInChildren<Billboard>(true))
            {
                BillboardSummary s = b.Summary;
                if (s.FlatType != FlatTypes.Editor || !Live(b))
                    continue;
                Vector3 p = b.transform.position;
                if (s.EditorFlatType == EditorFlatTypes.Enter || s.EditorFlatType == EditorFlatTypes.Start)
                {
                    safe.Add(Point(p));
                }
                // DFU tags only Enter/Start; TEXTURE.199 records 15 (random monster, inactive) and 19 (random treasure) per RDBLayout.
                else if (s.Archive == TextureReader.EditorFlatsTextureArchive && (s.Record == 15 || s.Record == 19))
                {
                    markers++;
                    RaycastHit floor;
                    if (!FloorAt(p, out floor))
                        noFloor++;
                    else if (UnderWater(floor.point, b.GetComponentInParent<DaggerfallRDBBlock>()))
                        wet++;
                    else
                    {
                        candidates.Add(Point(floor.point));
                        floors.Add(floor);
                    }
                }
            }
            if (markers == 0)
            {
                // No DFU markers in play: a mod built this level (Arena in Daggerfall). Use its loot, its decorations and
                // the floor beside its doors, all laid the same way each time, so the traps are too.
                foreach (DaggerfallLoot loot in dungeon.GetComponentsInChildren<DaggerfallLoot>())
                    AddSpot(loot.transform.position, candidates, floors, ref noFloor);
                foreach (Billboard b in dungeon.GetComponentsInChildren<Billboard>())
                    if (b.Summary.FlatType != FlatTypes.Editor && Live(b))
                        AddSpot(b.transform.position, candidates, floors, ref noFloor);
                foreach (DaggerfallActionDoor d in dungeon.GetComponentsInChildren<DaggerfallActionDoor>())
                {
                    if (!Live(d))
                        continue;
                    Renderer r = d.GetComponentInChildren<Renderer>();
                    Vector3 c = r != null ? r.bounds.center : d.transform.position;
                    foreach (Vector3 axis in new Vector3[] { dungeon.transform.forward, dungeon.transform.right })
                    {
                        AddSpot(c + axis * 2f, candidates, floors, ref noFloor);
                        AddSpot(c - axis * 2f, candidates, floors, ref noFloor);
                    }
                }
            }
            GameObject player = GameManager.Instance.PlayerObject;
            if (player != null)
                safe.Add(Point(player.transform.position)); // a loaded save may stand anywhere
            foreach (DaggerfallMarker m in dungeon.GetComponentsInChildren<DaggerfallMarker>(true))
                if (Live(m))
                    clear.Add(Point(m.transform.position));
            foreach (DaggerfallActionDoor d in dungeon.GetComponentsInChildren<DaggerfallActionDoor>(true))
                if (Live(d))
                    AddFootprint(d.gameObject, clear);
            foreach (DaggerfallAction a in dungeon.GetComponentsInChildren<DaggerfallAction>(true))
                if (Live(a))
                    AddFootprint(a.gameObject, clear);

            int seed = location.MapTableData.MapId + TestSeedOffset;
            List<int> sites = TrapRules.PickSites(seed, candidates, safe, clear, DensityPercent);
            System.Random rng = new System.Random(seed ^ 0x5eed);
            int[] counts = new int[TrapRules.KindCount];
            List<BoulderRun> boulderPaths = PlaceBoulders(dungeon, rng, safe, counts);
            List<CeilingRoom> ceilingRooms = PlaceCeilings(dungeon, rng, safe, counts);
            foreach (RaycastHit f in floors)
                SpotFloors.Add(f.point);
            List<DaggerfallLoot> loots = new List<DaggerfallLoot>();
            foreach (DaggerfallLoot l in dungeon.GetComponentsInChildren<DaggerfallLoot>())
                if (Live(l) && l.ContainerType == LootContainerTypes.RandomTreasure)
                    loots.Add(l);
            int treasure = loots.Count;
            foreach (int i in sites)
            {
                RaycastHit floor = floors[i];
                Vector3 wallPoint, direction, pivot, swingDirection;
                float amplitude, ceilingY;
                bool canShoot = FindWall(floor.point, dungeon.transform, rng, out wallPoint, out direction);
                bool canSwing = BladeTrap.FindSwing(floor.point, dungeon.transform, out pivot, out swingDirection, out amplitude);
                bool canCrush = CrusherTrap.FindCeiling(floor.point, out ceilingY);
                // A raised crusher, a blade or a log would stop a boulder or clash with a descending ceiling.
                bool nearBoulder = NearPath(floor.point, boulderPaths) || InRoom(floor.point, ceilingRooms);
                float rockCeiling;
                bool canRockfall = !InRoom(floor.point, ceilingRooms) & RockfallTrap.FindCeiling(floor.point, out rockCeiling);
                Vector3 logPivot, logDirection;
                float logArm, logLength;
                bool canLog = !nearBoulder & LogTrap.FindSwing(floor.point, dungeon.transform, out logPivot, out logDirection, out logArm, out logLength);
                float netCeiling;
                bool canNet = !nearBoulder & RockfallTrap.FindCeiling(floor.point, out netCeiling);
                Vector3 flamePoint, flameDirection, spearPoint, spearDirection;
                bool canFlame = FindWall(floor.point, dungeon.transform, rng, out flamePoint, out flameDirection, 1.5f, FlameJetTrap.MaxReach, FlameJetTrap.JetHeight);
                bool canSpear = FindWall(floor.point, dungeon.transform, rng, out spearPoint, out spearDirection, SpearWallTrap.MinReach, SpearWallTrap.MaxReach, 1.05f);
                bool[] fits = { true, canShoot, canSwing && !nearBoulder, canCrush && !nearBoulder, false, canRockfall, canLog, true, true, false, false,
                                true, canShoot, true, canNet, canFlame, canSpear, false, false, false };
                bool[] allowed = new bool[TrapRules.KindCount];
                for (int k = 0; k < allowed.Length; k++)
                    allowed[k] = fits[k] && Enabled[k] && counts[k] < MaxPerDungeon[k];
                TrapKind kind;
                if (!TrapRules.TryChooseKind(rng, allowed, out kind))
                    continue; // every kind that fits here is off or at its maximum
                int trapSeed = rng.Next();
                counts[(int)kind]++;

                GameObject go = new GameObject("DungeonTrap " + kind);
                go.transform.SetParent(dungeon.transform, true);
                go.transform.position = floor.point;
                go.transform.rotation = dungeon.transform.rotation;
                Material floorMaterial = MaterialAt(floor);
                if (kind == TrapKind.Arrows)
                {
                    ArrowTrap t = go.AddComponent<ArrowTrap>();
                    t.Setup(trapSeed, floorMaterial, wallPoint, direction);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Blade)
                {
                    BladeTrap t = go.AddComponent<BladeTrap>();
                    t.Setup(trapSeed, pivot, swingDirection, amplitude);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Crusher)
                {
                    CrusherTrap t = go.AddComponent<CrusherTrap>();
                    t.Setup(trapSeed, floorMaterial, ceilingY);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Rockfall)
                {
                    RockfallTrap t = go.AddComponent<RockfallTrap>();
                    t.Setup(trapSeed, floorMaterial, rockCeiling, floorMaterial);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Log)
                {
                    LogTrap t = go.AddComponent<LogTrap>();
                    t.Setup(trapSeed, floorMaterial, logPivot, logDirection, logArm, logLength);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Glyph)
                {
                    GlyphTrap t = go.AddComponent<GlyphTrap>();
                    t.Setup(trapSeed);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Gas)
                {
                    GasVentTrap t = go.AddComponent<GasVentTrap>();
                    t.Setup(trapSeed);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.BearTrap)
                {
                    BearTrap t = go.AddComponent<BearTrap>();
                    t.Setup(trapSeed);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Dart)
                {
                    DartTrap t = go.AddComponent<DartTrap>();
                    t.SetupDart(trapSeed, floorMaterial, wallPoint, direction);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Alarm)
                {
                    AlarmTrap t = go.AddComponent<AlarmTrap>();
                    t.Setup(trapSeed, floorMaterial);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.Net)
                {
                    NetTrap t = go.AddComponent<NetTrap>();
                    t.Setup(trapSeed, netCeiling);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.FlameJet)
                {
                    FlameJetTrap t = go.AddComponent<FlameJetTrap>();
                    t.Setup(trapSeed, floorMaterial, flamePoint, flameDirection);
                    Traps.Add(t);
                }
                else if (kind == TrapKind.SpearWall)
                {
                    SpearWallTrap t = go.AddComponent<SpearWallTrap>();
                    t.Setup(trapSeed, floorMaterial, spearPoint, spearDirection);
                    Traps.Add(t);
                }

                else
                {
                    SpikeTrap t = go.AddComponent<SpikeTrap>();
                    t.Setup(trapSeed);
                    Traps.Add(t);
                }
            }
            PlaceChests(dungeon, rng, safe, loots, counts);
            PlaceDoors(dungeon, rng, safe, ceilingRooms, counts);
            Spots = candidates.Count;
            string kindCounts = "";
            for (int k = 0; k < counts.Length; k++)
                kindCounts += (k > 0 ? ", " : "") + counts[k] + " " + KindSections[k].ToLowerInvariant();
            LastReport = name + ": " + Traps.Count + " traps (" + kindCounts + ") on " +
                         candidates.Count + " suitable spots, density " + DensityPercent + "% (" + markers + " markers; " + noFloor +
                         " without room for a plate, " + wet + " under water; " + treasure + " treasure piles).";
            Log(LastReport);
        }

        /// <summary>Boulders in corridors that have room for one, descending ones first; their paths.</summary>
        List<BoulderRun> PlaceBoulders(DaggerfallDungeon dungeon, System.Random rng, List<float[]> safe, int[] counts)
        {
            List<BoulderRun> placed = new List<BoulderRun>();
            int k = (int)TrapKind.Boulder;
            if (!Enabled[k] || MaxPerDungeon[k] <= 0 || DensityPercent <= 0)
                return placed;
            List<BoulderRun> runs = BoulderRuns.Find(dungeon);
            for (int i = runs.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                BoulderRun t = runs[i];
                runs[i] = runs[j];
                runs[j] = t;
            }
            List<BoulderRun> ordered = runs.FindAll(delegate (BoulderRun r) { return r.Drop > 0.5f; });
            ordered.AddRange(runs.FindAll(delegate (BoulderRun r) { return r.Drop <= 0.5f; }));
            foreach (BoulderRun run in ordered)
            {
                if (placed.Count >= MaxPerDungeon[k])
                    break;
                bool clash = false;
                foreach (BoulderRun p in placed)
                    if (BoulderRuns.DistanceToPath(run.Top, p) < 4f || BoulderRuns.DistanceToPath(run.PointAt(run.PathLength), p) < 4f ||
                        BoulderRuns.DistanceToPath(p.Top, run) < 4f)
                        clash = true;
                foreach (float[] s in safe)
                    if (BoulderRuns.DistanceToPath(new Vector3(s[0], s[1], s[2]), run) < TrapRules.SafeRadius)
                        clash = true;
                if (clash)
                    continue;
                GameObject go = new GameObject("DungeonTrap Boulder");
                go.transform.SetParent(dungeon.transform, true);
                BoulderTrap trap = go.AddComponent<BoulderTrap>();
                trap.Setup(rng.Next(), run, WallMaterial(run));
                Traps.Add(trap);
                placed.Add(run);
                counts[k]++;
            }
            return placed;
        }

        /// <summary>Descending ceilings in closed rooms that have none of the safe points (entrance, player) inside.</summary>
        List<CeilingRoom> PlaceCeilings(DaggerfallDungeon dungeon, System.Random rng, List<float[]> safe, int[] counts)
        {
            List<CeilingRoom> placed = new List<CeilingRoom>();
            int sq = (int)TrapKind.SquareCeiling, rc = (int)TrapKind.RectCeiling, cw = (int)TrapKind.ClosingWalls;
            if (DensityPercent <= 0 || ((!Enabled[sq] || MaxPerDungeon[sq] <= 0) && (!Enabled[rc] || MaxPerDungeon[rc] <= 0) &&
                (!Enabled[cw] || MaxPerDungeon[cw] <= 0)))
                return placed;
            List<CeilingRoom> rooms = CeilingRooms.Find(dungeon);
            for (int i = rooms.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                CeilingRoom t = rooms[i];
                rooms[i] = rooms[j];
                rooms[j] = t;
            }
            foreach (CeilingRoom room in rooms)
            {
                int k = room.Square ? sq : rc;
                Vector3 axis;
                float halfAlong, halfSide;
                bool ceilingOk = Enabled[k] && counts[k] < MaxPerDungeon[k];
                bool wallsOk = Enabled[cw] && counts[cw] < MaxPerDungeon[cw] && room.WallAxis(out axis, out halfAlong, out halfSide);
                if (!ceilingOk && !wallsOk)
                    continue;
                bool walls = wallsOk && (!ceilingOk || rng.Next(2) == 0);
                bool occupied = false;
                foreach (float[] s in safe)
                    if (room.Contains(new Vector3(s[0], s[1], s[2]), -1f))
                        occupied = true;
                if (occupied)
                    continue;
                if (walls)
                {
                    room.WallAxis(out axis, out halfAlong, out halfSide);
                    RaycastHit side;
                    Material wall = Physics.Raycast(room.Center + Vector3.up * 1.2f, axis, out side, halfAlong + 1f, Trap.GeometryMask, QueryTriggerInteraction.Ignore)
                        ? MaterialAt(side) : null;
                    GameObject wgo = new GameObject("DungeonTrap ClosingWalls");
                    wgo.transform.SetParent(dungeon.transform, true);
                    ClosingWallsTrap wt = wgo.AddComponent<ClosingWallsTrap>();
                    wt.SetupWalls(rng.Next(), room, wall, axis, halfAlong, halfSide);
                    Traps.Add(wt);
                    placed.Add(room);
                    counts[cw]++;
                    continue;
                }
                RaycastHit up;
                Material ceiling = Physics.Raycast(room.Center + Vector3.up * 0.5f, Vector3.up, out up, 8f, Trap.GeometryMask, QueryTriggerInteraction.Ignore)
                    ? MaterialAt(up) : null;
                GameObject go = new GameObject("DungeonTrap Ceiling");
                go.transform.SetParent(dungeon.transform, true);
                CeilingTrap trap = go.AddComponent<CeilingTrap>();
                trap.Setup(rng.Next(), room, ceiling);
                Traps.Add(trap);
                placed.Add(room);
                counts[k]++;
            }
            return placed;
        }

        static bool InRoom(Vector3 point, List<CeilingRoom> rooms)
        {
            foreach (CeilingRoom r in rooms)
                if (r.Contains(point, -1f))
                    return true;
            return false;
        }

        static bool NearPath(Vector3 point, List<BoulderRun> paths)
        {
            foreach (BoulderRun r in paths)
                if (BoulderRuns.DistanceToPath(point, r) < 2.5f)
                    return true;
            return false;
        }

        /// <summary>The corridor wall's material at the boulder, so the rock looks hewn from the same stone.</summary>
        static Material WallMaterial(BoulderRun run)
        {
            RaycastHit h;
            Vector3 side = Vector3.Cross(Vector3.up, run.Direction);
            return Physics.Raycast(run.Top + Vector3.up, side, out h, 3f, Trap.GeometryMask, QueryTriggerInteraction.Ignore) ? MaterialAt(h) : null;
        }

        /// <summary>
        /// The floor under a marker, if a whole plate fits there: level, the same height under every corner, no wall
        /// in the space above it and head room.
        /// </summary>
        public static bool FloorAt(Vector3 marker, out RaycastHit hit)
        {
            const QueryTriggerInteraction ignore = QueryTriggerInteraction.Ignore;
            if (!Physics.Raycast(marker + Vector3.up * 0.5f, Vector3.down, out hit, 6f, Trap.GeometryMask, ignore) || hit.normal.y < 0.95f)
                return false;
            Vector3 f = hit.point;
            Vector3 middle = f + Vector3.up * 0.5f;
            float r = Trap.PlateSize / 2;
            Vector3[] corners = { new Vector3(r, 0f, r), new Vector3(r, 0f, -r), new Vector3(-r, 0f, r), new Vector3(-r, 0f, -r) };
            foreach (Vector3 c in corners)
            {
                RaycastHit under;
                if (!Physics.Raycast(middle + c, Vector3.down, out under, 1f, Trap.GeometryMask, ignore) ||
                    Mathf.Abs(under.point.y - f.y) > 0.1f)
                    return false;
            }
            // Nothing of the dungeon in the space above the plate: walls, pillars, furniture, cage bars.
            if (Physics.CheckBox(f + Vector3.up * 0.95f, new Vector3(r, 0.85f, r), Quaternion.identity, Trap.GeometryMask, ignore))
                return false;
            return !Physics.Raycast(f + Vector3.up * 0.1f, Vector3.up, 1.9f, Trap.GeometryMask, ignore);
        }

        /// <summary>A wall 2.5-9 m away, square to one of the dungeon's axes, that can shoot across the plate.</summary>
        public static bool FindWall(Vector3 floor, Transform frame, System.Random rng, out Vector3 wallPoint, out Vector3 direction)
        {
            return FindWall(floor, frame, rng, out wallPoint, out direction, 2.5f, 9f, ArrowTrap.ShotHeight);
        }

        /// <summary>A wall minDistance-maxDistance away at this height, square to one of the dungeon's axes, not a door.</summary>
        public static bool FindWall(Vector3 floor, Transform frame, System.Random rng, out Vector3 wallPoint, out Vector3 direction,
                                    float minDistance, float maxDistance, float height)
        {
            Vector3 origin = floor + Vector3.up * height;
            Vector3[] dirs = { frame.forward, frame.right, -frame.forward, -frame.right };
            List<int> ok = new List<int>();
            Vector3[] points = new Vector3[4];
            for (int i = 0; i < 4; i++)
            {
                RaycastHit h;
                if (Physics.Raycast(origin, dirs[i], out h, maxDistance, Trap.GeometryMask, QueryTriggerInteraction.Ignore) &&
                    h.distance >= minDistance && Vector3.Dot(h.normal, -dirs[i]) > 0.8f &&
                    h.collider.GetComponentInParent<DaggerfallActionDoor>() == null)
                {
                    ok.Add(i);
                    points[i] = h.point;
                }
            }
            wallPoint = Vector3.zero;
            direction = Vector3.zero;
            if (ok.Count == 0)
                return false;
            int k = ok[rng.Next(ok.Count)];
            wallPoint = points[k];
            direction = -dirs[k];
            return true;
        }

        /// <summary>
        /// Trapped chests on the dungeon's random treasure piles (half of them at density 100, at most MaxPerDungeon),
        /// away from the entrance, the player and other traps.
        /// </summary>
        void PlaceChests(DaggerfallDungeon dungeon, System.Random rng, List<float[]> safe, List<DaggerfallLoot> loots, int[] counts)
        {
            int k = (int)TrapKind.Chest;
            if (!Enabled[k] || MaxPerDungeon[k] <= 0 || DensityPercent <= 0)
                return;
            // Sorted by position first so the scene's object order does not change the result.
            loots.Sort(delegate (DaggerfallLoot a, DaggerfallLoot b) { return a.transform.position.x != b.transform.position.x ?
                a.transform.position.x.CompareTo(b.transform.position.x) : a.transform.position.z.CompareTo(b.transform.position.z); });
            for (int i = loots.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                DaggerfallLoot t = loots[i];
                loots[i] = loots[j];
                loots[j] = t;
            }
            int wanted = Mathf.Min(MaxPerDungeon[k], Mathf.CeilToInt(loots.Count * DensityPercent / 200f));
            foreach (DaggerfallLoot loot in loots)
            {
                if (counts[k] >= wanted)
                    break;
                Vector3 floor = LootFloor(loot, loot.transform.position);
                if (TrapRules.Near(Point(floor), safe, TrapRules.SafeRadius))
                    continue;
                // Open floor for the chest and a mimic to hop out: not inside a coffin, crate or cage.
                if (Physics.CheckBox(floor + Vector3.up * 0.7f, new Vector3(0.7f, 0.55f, 0.7f), Quaternion.identity, Trap.GeometryMask, QueryTriggerInteraction.Ignore))
                    continue;
                bool crowded = false;
                foreach (Trap t in Traps)
                    if (t != null && Vector3.Distance(t.transform.position, floor) < 2.5f)
                        crowded = true;
                if (crowded)
                    continue;
                GameObject go = new GameObject("DungeonTrap Chest");
                go.transform.SetParent(dungeon.transform, true);
                go.transform.position = floor;
                go.transform.rotation = dungeon.transform.rotation;
                ChestTrap chest = go.AddComponent<ChestTrap>();
                chest.Setup(rng.Next(), loot, MimicPercent);
                Traps.Add(chest);
                counts[k]++;
            }
        }

        static Vector3 LootFloor(DaggerfallLoot loot, Vector3 fallback)
        {
            RaycastHit h;
            return loot != null && Physics.Raycast(loot.transform.position + Vector3.up * 0.5f, Vector3.down, out h, 3f, Trap.GeometryMask, QueryTriggerInteraction.Ignore)
                ? h.point : fallback;
        }

        /// <summary>Trapped doors: closed doors away from the entrance, the player and the trap rooms, in a shuffled order.</summary>
        void PlaceDoors(DaggerfallDungeon dungeon, System.Random rng, List<float[]> safe, List<CeilingRoom> rooms, int[] counts)
        {
            int k = (int)TrapKind.TrappedDoor;
            if (!Enabled[k] || MaxPerDungeon[k] <= 0 || DensityPercent <= 0)
                return;
            List<DaggerfallActionDoor> doors = new List<DaggerfallActionDoor>();
            foreach (DaggerfallActionDoor d in dungeon.GetComponentsInChildren<DaggerfallActionDoor>())
                if (Live(d) && d.IsClosed && d.GetType() == typeof(DaggerfallActionDoor))
                    doors.Add(d);
            // Sorted by position first so the scene's object order does not change the result.
            doors.Sort(delegate (DaggerfallActionDoor a, DaggerfallActionDoor b) { return a.transform.position.x != b.transform.position.x ?
                a.transform.position.x.CompareTo(b.transform.position.x) : a.transform.position.z.CompareTo(b.transform.position.z); });
            for (int i = doors.Count - 1; i > 0; i--)
            {
                int j = rng.Next(i + 1);
                DaggerfallActionDoor t = doors[i];
                doors[i] = doors[j];
                doors[j] = t;
            }
            // A third of the doors at density 100, at most MaxPerDungeon.
            int wanted = Mathf.Min(MaxPerDungeon[k], Mathf.CeilToInt(doors.Count * DensityPercent / 300f));
            foreach (DaggerfallActionDoor door in doors)
            {
                if (counts[k] >= wanted)
                    break;
                Renderer r = door.GetComponentInChildren<Renderer>();
                Vector3 c = r != null ? r.bounds.center : door.transform.position;
                if (TrapRules.Near(Point(c), safe, TrapRules.SafeRadius))
                    continue;
                bool roomDoor = false;
                foreach (CeilingRoom room in rooms)
                    if (room.Doors.Contains(door))
                        roomDoor = true;
                if (roomDoor)
                    continue;
                GameObject go = new GameObject("DungeonTrap Door");
                go.transform.SetParent(dungeon.transform, true);
                TrappedDoor t = go.AddComponent<TrappedDoor>();
                t.Setup(rng.Next(), door);
                Traps.Add(t);
                counts[k]++;
            }
        }

        /// <summary>Whether the point is under this block's water (DFU keeps the level on the block's start marker).</summary>
        static bool UnderWater(Vector3 point, DaggerfallRDBBlock block)
        {
            if (block == null || block.StartMarkers == null || block.StartMarkers.Length == 0)
                return false;
            Billboard marker = block.StartMarkers[0].GetComponent<Billboard>();
            if (marker == null || marker.Summary.WaterLevel == 10000)
                return false;
            return point.y < marker.Summary.WaterLevel * -1 * MeshReader.GlobalScale + 0.1f;
        }

        /// <summary>The material of the floor triangle that was hit, so the plate looks like the floor around it.</summary>
        static Material MaterialAt(RaycastHit hit)
        {
            MeshRenderer renderer = hit.collider.GetComponent<MeshRenderer>();
            if (renderer == null)
                return null;
            Material[] materials = renderer.sharedMaterials;
            MeshCollider meshCollider = hit.collider as MeshCollider;
            if (meshCollider != null && meshCollider.sharedMesh != null && hit.triangleIndex >= 0)
            {
                Mesh mesh = meshCollider.sharedMesh;
                int index = hit.triangleIndex * 3;
                for (int s = 0; s < mesh.subMeshCount && s < materials.Length; s++)
                {
                    UnityEngine.Rendering.SubMeshDescriptor d = mesh.GetSubMesh(s);
                    if (index >= d.indexStart && index < d.indexStart + d.indexCount)
                        return materials[s];
                }
            }
            return materials.Length > 0 ? materials[0] : null;
        }

        /// <summary>Middle and corners of an object's visible bounds: doors and lifts larger than ClearRadius stay clear too.</summary>
        static void AddFootprint(GameObject go, List<float[]> clear)
        {
            Renderer r = go.GetComponentInChildren<Renderer>();
            if (r == null)
            {
                clear.Add(Point(go.transform.position));
                return;
            }
            Bounds b = r.bounds;
            clear.Add(Point(b.center));
            clear.Add(Point(new Vector3(b.min.x, b.center.y, b.min.z)));
            clear.Add(Point(new Vector3(b.min.x, b.center.y, b.max.z)));
            clear.Add(Point(new Vector3(b.max.x, b.center.y, b.min.z)));
            clear.Add(Point(new Vector3(b.max.x, b.center.y, b.max.z)));
        }

        static float[] Point(Vector3 v)
        {
            return new float[] { v.x, v.y, v.z };
        }

        int tourIndex = -1;

        /// <summary>Stands the player 3.5 m from the trap, on open floor (across a blade's or log's swing), facing it.</summary>
        public string GoTo(Trap trap)
        {
            GameObject player = GameManager.Instance.PlayerObject;
            CharacterController cc = player.GetComponent<CharacterController>();
            Transform f = trap.transform;
            Vector3[] dirs = { f.forward, f.right, -f.forward, -f.right };
            BladeTrap blade = trap as BladeTrap;
            LogTrap log = trap as LogTrap;
            if (blade != null || log != null)
            {
                Vector3 across = Vector3.Cross(Vector3.up, blade != null ? blade.SwingDirection : log.SwingDirection);
                dirs = new Vector3[] { across, -across, f.forward, f.right, -f.forward, -f.right };
            }
            Vector3 away = dirs[0];
            foreach (Vector3 d in dirs)
            {
                if (!Physics.Raycast(f.position + Vector3.up, d, 4f, Trap.GeometryMask, QueryTriggerInteraction.Ignore))
                {
                    away = d;
                    break;
                }
            }
            Vector3 stand = f.position + away * 3.5f + Vector3.up * (cc.height / 2f + 0.05f);
            cc.enabled = false;
            player.transform.position = stand;
            cc.enabled = true;
            GameManager.Instance.PlayerMouseLook.SetFacing(f.position - (stand + Vector3.up * 0.7f));
            return trap.Kind + (trap.Detected ? "" : " (hidden)") + (trap.Disarmed ? " (disarmed)" : "");
        }

        static string InfoCommand(string[] args)
        {
            DungeonTrapsMod m = Instance;
            if (m == null)
                return "Dungeon Traps is not running.";
            if (args.Length > 0 && args[0] == "next")
            {
                if (m.Traps.Count == 0)
                    return "No traps in this dungeon.";
                m.tourIndex = (m.tourIndex + 1) % m.Traps.Count;
                return "Trap " + (m.tourIndex + 1) + " of " + m.Traps.Count + ": " + m.GoTo(m.Traps[m.tourIndex]) + ". Close the console to look around.";
            }
            string text = m.LastReport + " Damage " + DamagePercent + "%.";
            GameObject player = GameManager.Instance.PlayerObject;
            Trap nearest = null;
            float best = float.MaxValue;
            int fired = 0, hits = 0;
            foreach (Trap t in m.Traps)
            {
                if (t == null)
                    continue;
                fired += t.Fired;
                hits += t.Hits;
                float d = player != null ? Vector3.Distance(player.transform.position, t.transform.position) : 0f;
                if (d < best)
                {
                    best = d;
                    nearest = t;
                }
            }
            if (m.Traps.Count > 0)
                text += "\nSet off " + fired + " times, " + hits + " hits.";
            if (nearest != null)
                text += " Nearest: " + nearest.Kind + " " + best.ToString("0.0") + " m away" +
                        (nearest.LastHit.Length > 0 ? ", last hit " + nearest.LastHit : "") + ".";
            return text;
        }

        public static void Log(string message)
        {
            Debug.Log(LogPrefix + message);
        }

        public static void LogError(string message)
        {
            Debug.LogError(LogPrefix + message);
        }
    }
}
