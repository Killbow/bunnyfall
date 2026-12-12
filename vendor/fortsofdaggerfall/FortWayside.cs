using System;
using System.Collections;
using System.Collections.Generic;
using System.Reflection;
using UnityEngine;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // 1.1.0 (owner 2026-11-24): with Daggerfall Living World's Wayside Politics, Forts soldiers, archers and Marshals march and fight
    // in its armies. Politics spawns plain DFU class enemies under one root object and gives about 60% of them its own soldier art;
    // the rest (its "native" 40%, the same hash as its WaysideSoldierLook.Apply) keep the vanilla class look. Forts dresses those in
    // the army's home-region colours (soldier or archer by role), and every army commander as that region's Marshal (owner).
    // Look only, as Wayside's own WaysideCharacterSprites.Apply: the entity (stats, team, Wayside's death tracking) stays.
    // No reference to the suite: reflection on its public/private names, decompiled from Alpha 2 (Politics 0.7.51). If they change
    // the swap stops and Wayside's own soldiers show; it never throws into the game. Only one root's children are read, never the scene.
    internal static class FortWayside
    {
        internal static bool Soldiers = true, Marshals = true;
        const string Title = "Wayside Politics", RootName = "Wayside Politics - local military presence";
        static readonly HashSet<int> seen = new HashSet<int>();
        static Transform root;
        static float nextFind;
        static bool resolved, broken;
        static PropertyInfo instanceProp, stateProp, roleProp;
        static FieldInfo armiesField, armyIdField, indexField, idField, factionIdField, factionNameField, homeField, originField;
        static MethodInfo roleForIndex;
        // Wayside's components by Type: GetComponent("name") cannot see types of a mod assembly loaded at runtime.
        internal static Type ActorType, CombatantType, MountedType;
        // Swapped this session (the self-test reads them).
        internal static readonly List<GameObject> Dressed = new List<GameObject>();
        // Why soldiers were left alone, for the self-test log.
        internal static readonly Dictionary<string, int> Skipped = new Dictionary<string, int>();
        static void Skip(string why) { int n; Skipped.TryGetValue(why, out n); Skipped[why] = n + 1; }

        static readonly HashSet<string> SoldierRoles = new HashSet<string> { "Officer", "HeavyInfantry", "Spearman", "Swordsman", "Axeman",
            "ShieldBearer", "Infantry", "LightInfantry", "Skirmisher" };

        internal static bool Available
        {
            get
            {
                var manager = ModManager.Instance; if (manager == null) return false;
                var mod = manager.GetMod(Title);
                return mod != null && mod.Enabled && mod.IsReady;
            }
        }

        internal static void Init(MonoBehaviour host) { host.StartCoroutine(Watch()); }

        static IEnumerator Watch()
        {
            var wait = new WaitForSecondsRealtime(0.5f);   // real time: scanning a paused scene is harmless
            while (true)
            {
                yield return wait;
                if (broken || (!Soldiers && !Marshals) || !Available) continue;
                try { Scan(); }
                catch (Exception e) { broken = true; Debug.LogWarning("[Forts] Wayside Politics armies: stopped dressing soldiers (" + e.Message + ")"); }
            }
        }

        static bool Resolve()
        {
            if (resolved) return instanceProp != null;
            resolved = true;
            Type politics = null, actor = null, combatant = null, tactics = null, army = null, mounted = null;
            foreach (var assembly in AppDomain.CurrentDomain.GetAssemblies())
            {
                if (politics == null) politics = assembly.GetType("WaysidePoliticsMod.WaysidePolitics");
                if (actor == null) actor = assembly.GetType("WaysidePoliticsMod.PoliticalActorInteraction");
                if (combatant == null) combatant = assembly.GetType("WaysidePoliticsMod.WaysideCombatant");
                if (tactics == null) tactics = assembly.GetType("WaysidePoliticsMod.WaysideArmyTactics");
                if (army == null) army = assembly.GetType("WaysidePoliticsMod.ArmyRecord");
                if (mounted == null) mounted = assembly.GetType("WaysidePoliticsMod.WaysideMountedCavalry");
            }
            const BindingFlags any = BindingFlags.Public | BindingFlags.NonPublic | BindingFlags.Instance | BindingFlags.Static;
            if (politics == null || actor == null || combatant == null || tactics == null || army == null) { Missing("types"); return false; }
            ActorType = actor; CombatantType = combatant; MountedType = mounted;
            instanceProp = politics.GetProperty("Instance", any); stateProp = politics.GetProperty("State", any);
            var save = stateProp != null ? stateProp.PropertyType : null;
            armiesField = save != null ? save.GetField("Armies", any) : null;
            armyIdField = actor.GetField("armyId", any); indexField = actor.GetField("index", any);
            roleProp = combatant.GetProperty("Role", any);
            roleForIndex = tactics.GetMethod("RoleForArmyIndex", any);
            idField = army.GetField("Id"); factionIdField = army.GetField("FactionId"); factionNameField = army.GetField("FactionName");
            homeField = army.GetField("HomeRegion"); originField = army.GetField("OriginRegion");
            if (instanceProp == null || armiesField == null || armyIdField == null || indexField == null || roleProp == null || roleForIndex == null ||
                idField == null || factionIdField == null)
            { Missing("members"); instanceProp = null; return false; }
            Debug.Log("[Forts] Wayside Politics armies: Forts soldiers join its armies (soldiers " + Soldiers + ", Marshals " + Marshals + ")");
            return true;
        }
        static void Missing(string what) { Debug.LogWarning("[Forts] Wayside Politics armies: this Politics version has other " + what + "; Forts soldiers stay out of its armies."); }

        static void Scan()
        {
            if (root == null)
            {
                seen.Clear();
                if (Time.realtimeSinceStartup < nextFind) return;
                nextFind = Time.realtimeSinceStartup + 2;
                var found = GameObject.Find(RootName); if (found == null) return;
                if (!Resolve()) { broken = true; return; }
                root = found.transform;
            }
            for (int i = 0; i < root.childCount; i++)
            {
                var actor = root.GetChild(i).gameObject;
                if (!seen.Add(actor.GetInstanceID())) continue;
                Consider(actor);
            }
        }

        static void Consider(GameObject actor)
        {
            var interaction = actor.GetComponent(ActorType);   // soldiers only: siege crews and couriers carry none
            if (interaction == null) { Skip("no soldier"); return; }
            if (MountedType != null && actor.GetComponent(MountedType) != null) { Skip("mounted"); return; }
            string armyId = armyIdField.GetValue(interaction) as string; int index = (int)indexField.GetValue(interaction);
            object army = FindArmy(armyId); if (army == null) { Skip("no army " + armyId); return; }
            var combatant = actor.GetComponent(CombatantType);
            string role = combatant != null ? roleProp.GetValue(combatant, null) as string : roleForIndex.Invoke(null, new[] { army, (object)index }) as string;
            string region = RegionOf(army);
            string faction = factionNameField != null ? factionNameField.GetValue(army) as string : null;
            if (region == null || IsOrc(region) || (faction != null && faction.IndexOf("Orc", StringComparison.OrdinalIgnoreCase) >= 0)) { Skip("orc or no region " + region); return; }
            int kind = KindFor(role, region, Native(armyId, index));
            if (kind == 0) { Skip("role " + role); return; }
            if (Dress(actor, kind)) Dressed.Add(actor); else Skip("not dressed " + kind);
        }

        // Wayside's own share of vanilla-looking soldiers (WaysideSoldierLook.Apply, NativeSharePercent 40) and its StableHash.
        internal static bool Native(string armyId, int index) { return (StableHash((armyId ?? "army") + ":native:" + index) & 0x7FFFFFFF) % 100 < 40; }
        static int StableHash(string value)
        {
            int hash = 17;
            if (value != null) unchecked { foreach (char c in value) hash = hash * 31 + c; }
            return hash & 0x7FFFFFFF;
        }

        internal static int KindFor(string role, string region, bool native)
        {
            if (role == "Commander") return Marshals ? FortSoldierRegistry.MarshalFor(region) : 0;
            if (!Soldiers || !native) return 0;
            if (role == "Archer" || role == "Crossbowman") return FortSoldierRegistry.ArcherFor(FortSoldierRegistry.ForRegion(region));
            return SoldierRoles.Contains(role ?? "") ? FortSoldierRegistry.ForRegion(region) : 0;   // mages, healers, scouts, engineers stay Wayside's
        }
        static bool IsOrc(string region) { return region == "Orsinium" || region == "Wrothgarian Mountains"; }

        static object FindArmy(string id)
        {
            var politics = instanceProp.GetValue(null, null); if (politics == null || id == null) return null;
            var state = stateProp.GetValue(politics, null); if (state == null) return null;
            var armies = armiesField.GetValue(state) as IEnumerable; if (armies == null) return null;
            foreach (var army in armies) if (army != null && idField.GetValue(army) as string == id) return army;
            return null;
        }

        // The province the army serves (DFU faction regions are 0-based), else the region it set out from.
        internal static string RegionOf(object army)
        {
            FactionFile.FactionData faction;
            var factions = GameManager.Instance.PlayerEntity.FactionData;
            if (factions != null && factions.GetFactionData((int)factionIdField.GetValue(army), out faction) && faction.region >= 0 && faction.region < MapsFile.RegionNames.Length)
                return MapsFile.RegionNames[faction.region];
            string home = homeField != null ? homeField.GetValue(army) as string : null;
            return !string.IsNullOrEmpty(home) ? home : originField != null ? originField.GetValue(army) as string : null;
        }

        static bool Dress(GameObject actor, int kind)
        {
            var unit = actor.GetComponentInChildren<MobileUnit>();
            if (!GameObjectHelper.EnemyDict.ContainsKey(kind)) FortSoldierRegistry.EnsureRegistered();   // kinds join DFU's table lazily
            if (unit == null || !unit.IsSetup || !GameObjectHelper.EnemyDict.ContainsKey(kind)) return false;
            var old = unit.Enemy;
            var mobile = FortSoldierRegistry.Register(kind);
            mobile.Gender = FortSoldierRegistry.IsFemale(kind) ? MobileGender.Female : MobileGender.Male;
            mobile.Reactions = old.Reactions; mobile.Team = old.Team;
            var state = unit.EnemyState;
            // SetEnemy keeps the frame index: go through Move first, as FortSoldier.ApplySprites does.
            unit.ChangeEnemyState(MobileStates.Move);
            unit.SetEnemy(DaggerfallUnity.Instance, mobile, old.Reactions, unit.ClassicSpawnDistanceType);
            unit.ChangeEnemyState(state == MobileStates.Idle ? MobileStates.Idle : MobileStates.Move);
            FitBody(unit, actor);
            return true;
        }
        // The body follows the new sprite, feet kept on the ground (as Wayside's FitController; Forts' 2.05 m cap, FortSoldier).
        static void FitBody(MobileUnit unit, GameObject actor)
        {
            var body = actor.GetComponent<CharacterController>(); var sizes = unit.Summary.RecordSizes;
            if (body == null || sizes == null || sizes.Length == 0) return;
            float height = Mathf.Clamp(sizes[0].y, 1.55f, 2.05f);
            float feet = actor.transform.position.y + body.center.y - body.height * 0.5f;
            bool enabled = body.enabled; body.enabled = false;
            body.height = height; body.center = new Vector3(body.center.x, 0, body.center.z);
            var at = actor.transform.position; actor.transform.position = new Vector3(at.x, feet + height * 0.5f, at.z);
            body.enabled = enabled;
        }
    }
}
