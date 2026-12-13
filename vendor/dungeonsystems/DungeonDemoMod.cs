using System;
using System.Collections;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DungeonSystems;
using Wenzil.Console;

namespace DungeonSystemsDemo
{
    [Serializable]
    public class DungeonDemoSave
    {
        public int Version = 1;
        public bool Inside;
        public PlayerPositionData_v1 ReturnPosition;
    }

    public class DungeonDemoMod : MonoBehaviour
    {
        public const int LocationId = 47188;   // 0.9.21 (owner 2026-11-24): was 62003; moved with Forts to the 47000 block
        public static DungeonDemoMod Instance;
        public Mod Assets { get; private set; }
        public DungeonDemoLevel Level { get; private set; }
        public bool Busy { get; private set; }
        public DungeonDemoSave Data = new DungeonDemoSave();
        public bool Inside { get { var d = GameManager.Instance.PlayerEnterExit.Dungeon; return d != null && d.Summary.LocationData.Exterior.RecordElement.Header.LocationId == LocationId; } }

        public static void Init(Mod assets)
        {
            Instance = new GameObject("The Mechanist's Trial").AddComponent<DungeonDemoMod>();
            DontDestroyOnLoad(Instance.gameObject); Instance.Assets = assets;
            PlayerEnterExit.OnTransitionDungeonInterior += a => { if (Instance.Inside && !SaveLoadManager.Instance.LoadInProgress) Instance.Build(); };
            PlayerEnterExit.OnTransitionDungeonExterior += a => Instance.Leave();
            PlayerEnterExit.OnTransitionExterior += a => Instance.Leave();
            SaveLoadManager.OnStartLoad += a => Instance.Clear();
            SaveLoadManager.OnLoad += a => Instance.AfterLoad();
            StartGameBehaviour.OnNewGame += Instance.Clear;
            ConsoleCommandsDatabase.RegisterCommand("dungeon_systems_demo", "Visit The Mechanist's Trial from outdoors.", "dungeon_systems_demo", a => a.Length == 0 ? Instance.Enter() : "Use dungeon_systems_demo outdoors.");
            ConsoleCommandsDatabase.RegisterCommand("dungeon_systems_return", "Return to your dungeon_systems_demo entry point.", "dungeon_systems_return", a => { if (!Instance.Inside && !Instance.Data.Inside) return "You are not in the dungeon_systems_demo."; Instance.Return(); return "Returning from the dungeon_systems_demo."; });
            DungeonDemoSelfTest.TryStart(Instance);
            Debug.Log("[DungeonSystemsDemo] Ready 0.1.0; Dungeon Systems consumer; use dungeon_systems_demo outdoors.");
        }

        bool FindLocation(out DFLocation location)
        {
            var reader = DaggerfallUnity.Instance.ContentReader;
            return reader.GetLocation("Daggerfall", "The Mechanist's Trial", out location) &&
                location.Exterior.RecordElement.Header.LocationId == LocationId && location.MapTableData.MapId == 155234 && reader.LocationIdToMapId(LocationId) == 155234;
        }
        public string Enter()
        {
            var gm = GameManager.Instance; DFLocation location;
            if (Busy || !gm.StateManager.GameInProgress || SaveLoadManager.Instance.LoadInProgress || gm.PlayerEnterExit.IsPlayerInside) return "Use dungeon_systems_demo while standing outdoors in a running game.";
            if (DungeonSystemsMod.Instance == null || !FindLocation(out location)) return "Enable Dungeon Systems 0.4.0 and The Mechanist's Trial; its location must be free of conflicts.";
            Data.ReturnPosition = SaveLoadManager.StateManager.SerializablePlayer.GetPlayerPositionData();
            Busy = true; DaggerfallUI.Instance.FadeBehaviour.SmashHUDToBlack();
            var h = location.Exterior.RecordElement.Header;
            gm.PlayerEnterExit.RespawnPlayer(h.X, h.Y, true, false, null, false, false);
            StartCoroutine(FinishEntry()); return "Travelling to The Mechanist's Trial.";
        }
        void Build()
        {
            if (Level != null || !Inside) return;
            var dungeon = GameManager.Instance.PlayerEnterExit.Dungeon;
            foreach (var block in dungeon.GetComponentsInChildren<DaggerfallRDBBlock>())
            {
                foreach (var component in block.GetComponentsInChildren<MonoBehaviour>(true))
                {
                    var saved = component as ISerializableGameObject;
                    if (saved != null) SaveLoadManager.DeregisterSerializableGameObject(saved);
                }
                block.gameObject.SetActive(false);
            }
            var root = new GameObject("The Mechanist's Trial layout v1");
            root.transform.SetParent(dungeon.transform, true); root.transform.position = new Vector3(-7000, 0, 7000);
            Level = root.AddComponent<DungeonDemoLevel>(); Level.Build(this);
            foreach (var marker in new[] { dungeon.StartMarker, dungeon.EnterMarker })
                if (marker != null) { marker.transform.SetParent(dungeon.transform, true); marker.transform.position = Level.Point(0,1,3); marker.SetActive(true); }
        }
        IEnumerator FinishEntry()
        {
            float deadline = Time.realtimeSinceStartup + 90;
            while (GameManager.Instance.PlayerEnterExit.IsRespawning && Time.realtimeSinceStartup < deadline) yield return null;
            yield return new WaitForEndOfFrame();
            if (Level != null)
            {
                Warp(Level.Point(0,0,3), 0); Data.Inside = true;
                DaggerfallUI.AddHUDText("The Mechanist's Trial. Read the plaques; use or strike the brass levers. The blue doors return you home.", 8);
            }
            else { Data.Inside = true; DaggerfallUI.AddHUDText("Chapel entry failed. Use dungeon_systems_return to recover.", 8); }
            Busy = false; DaggerfallUI.Instance.FadeBehaviour.FadeHUDFromBlack();
        }
        public static void Warp(Vector3 floor, float yaw)
        {
            var gm = GameManager.Instance; var controller = gm.PlayerObject.GetComponent<CharacterController>();
            controller.enabled = false; controller.transform.position = floor + Vector3.up * (controller.height / 2 + 0.1f); controller.enabled = true;
            gm.PlayerMotor.CancelMovement = true; gm.PlayerMotor.FreezeMotor = 0.1f;
            gm.PlayerObject.GetComponent<PlayerGroundMotor>().ClearActivePlatform(); gm.AcrobatMotor.ClearFallingDamage();
            gm.PlayerMouseLook.SetFacing(yaw,0); gm.PlayerObject.transform.rotation = Quaternion.Euler(0,yaw,0);
            gm.MainCamera.transform.rotation = Quaternion.Euler(0,yaw,0); Physics.SyncTransforms();
        }
        public void Return()
        {
            if (Busy || (!Inside && !Data.Inside) || Data.ReturnPosition == null) return;
            Busy = true; StartCoroutine(ReturnToWorld());
        }
        IEnumerator ReturnToWorld()
        {
            var gm = GameManager.Instance; var position = Data.ReturnPosition;
            DaggerfallUI.Instance.FadeBehaviour.SmashHUDToBlack();
            gm.PlayerEnterExit.RestorePositionHelper(position,false,false);
            float deadline = Time.realtimeSinceStartup + 90;
            do { yield return null; } while (gm.PlayerEnterExit.IsRespawning && Time.realtimeSinceStartup < deadline);
            yield return new WaitForEndOfFrame();
            SaveLoadManager.StateManager.SerializablePlayer.RestorePosition(position);
            gm.PlayerMotor.CancelMovement = true; gm.PlayerMotor.FreezeMotor = 0.1f;
            gm.PlayerObject.GetComponent<PlayerGroundMotor>().ClearActivePlatform(); gm.AcrobatMotor.ClearFallingDamage();
            Level = null; Data.Inside = false; Busy = false;
            DaggerfallUI.Instance.FadeBehaviour.FadeHUDFromBlack();
        }
        void Leave() { if (!Busy) { Level = null; Data.Inside = false; } }
        void Clear() { if (Level != null) Destroy(Level.gameObject); Level = null; Data = new DungeonDemoSave(); Busy = false; }
        void AfterLoad()
        {
            if (Inside) { Build(); Data.Inside = true; GameManager.Instance.PlayerMotor.CancelMovement = true; }
            else if (Data.Inside && Data.ReturnPosition != null) Return();
        }
        public Type SaveDataType { get { return typeof(DungeonDemoSave); } }
        public object NewSaveData() { return new DungeonDemoSave(); }
        public object GetSaveData() { Data.Inside = Inside; return Data; }
        public void RestoreSaveData(object saved)
        {
            var data = saved as DungeonDemoSave;
            if (data == null || data.Version != 1 || (data.Inside && data.ReturnPosition == null) ||
                (data.ReturnPosition != null && (data.ReturnPosition.insideBuilding || data.ReturnPosition.insideDungeon))) throw new ArgumentException("Invalid dungeon_systems_demo return context.");
            Data = data;
        }
    }
}
