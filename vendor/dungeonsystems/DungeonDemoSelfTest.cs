using System;
using System.Collections;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Reflection;
using UnityEngine;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Game.Utility;
using DaggerfallWorkshop.Game.Utility.ModSupport;
using DaggerfallWorkshop.Game.UserInterfaceWindows;
using DungeonSystems;

namespace DungeonSystemsDemo
{
    // Explicit unattended flag only; normal dungeon_systems_demo commands never disable input or release mouse look.
    public static partial class DungeonDemoSelfTest
    {
        static int checks, failures;
        static DungeonPlatformTestInput controls;
        static void Check(bool ok,string message)
        {
            checks++; if(!ok) failures++;
            Debug.Log("[DungeonSystemsDemo] SELFTEST " + (ok ? "PASS " : "FAIL ") + message);
        }
        public static void TryStart(DungeonDemoMod host)
        {
            string flag = Path.Combine(Application.streamingAssetsPath,"ArenaImport/selftest-autorun.txt");
            if(!File.Exists(flag) || !File.ReadAllLines(flag).Contains("dungeonsystemsdemo")) return;
            File.Delete(flag); host.StartCoroutine(Run(host));
        }
        static IEnumerator FreeMouse()
        {
            while(true)
            {
                InputManager.Instance.enabled = false; InputManager.Instance.ClearAllActions();
                var look = GameManager.Instance.PlayerMouseLook; look.ForceHideCursor(false); look.cursorActive = true; look.lockCursor = false;
                Cursor.lockState = CursorLockMode.None; yield return null;
            }
        }
        static IEnumerator Run(DungeonDemoMod host)
        {
            Application.runInBackground = true; host.StartCoroutine(FreeMouse());
            var stack = new Stack<IEnumerator>(); stack.Push(Exercise(host));
            while(stack.Count > 0)
            {
                object next;
                try
                {
                    var routine = stack.Peek();
                    if(!routine.MoveNext()) { var disposable = stack.Pop() as IDisposable; if(disposable != null) disposable.Dispose(); continue; }
                    next = routine.Current;
                }
                catch(Exception ex)
                {
                    Check(false,ex.ToString());
                    while(stack.Count > 0) { var disposable = stack.Pop() as IDisposable; if(disposable != null) disposable.Dispose(); } break;
                }
                var nested = next as IEnumerator;
                if(nested != null) { stack.Push(nested); continue; }
                yield return next;
            }
            Debug.Log("[DungeonSystemsDemo] SELFTEST DONE with " + failures + " failure(s), " + checks + " checks.");
            Debug.Log("[ArenaImport] SELFTEST DONE with " + failures + " failure(s) (Clockwork Chapel).");
            yield return new WaitForSecondsRealtime(1); Application.Quit();
        }
        static IEnumerator WaitForWorld(DungeonDemoMod host)
        {
            float deadline = Time.realtimeSinceStartup + 120;
            do
            {
                if(!SaveLoadManager.Instance.LoadInProgress) { DaggerfallUI.Instance.PopToHUD(); GameManager.Instance.PauseGame(false); }
                yield return new WaitForSecondsRealtime(0.25f);
            } while((host.Busy || GameManager.Instance.PlayerEnterExit.IsRespawning || SaveLoadManager.Instance.LoadInProgress || !GameManager.Instance.IsPlayingGame()) && Time.realtimeSinceStartup < deadline);
            yield return new WaitForSecondsRealtime(0.3f);
        }
        static void Face(float yaw)
        {
            var gm = GameManager.Instance; gm.PlayerMouseLook.SetFacing(yaw,0);
            gm.PlayerObject.transform.rotation = Quaternion.Euler(0,yaw,0); gm.MainCamera.transform.rotation = Quaternion.Euler(0,yaw,0);
        }
        static IEnumerator Walk(Vector3 floor,float timeout = 15)
        {
            var gm = GameManager.Instance; float deadline = Time.realtimeSinceStartup + timeout;
            while(Time.realtimeSinceStartup < deadline)
            {
                Vector3 delta = floor - gm.PlayerObject.transform.position; delta.y = 0;
                if(delta.magnitude < 0.3f) break;
                Face(Mathf.Atan2(delta.x,delta.z)*Mathf.Rad2Deg); controls.Walk = 1;
                yield return null;
            }
            controls.Walk = 0; yield return new WaitForSecondsRealtime(0.25f);
            Vector3 error = floor - gm.PlayerObject.transform.position; error.y = 0;
            Check(error.magnitude < 0.55f,"native walking reaches " + floor + "; error=" + error.magnitude);
            if(error.magnitude >= 0.55f)
            {
                Debug.Log("[DungeonSystemsDemo] Blocked native controller bounds: " + gm.PlayerObject.GetComponent<CharacterController>().bounds);
                yield return new WaitForEndOfFrame(); Shot("blocked-walk"); throw new InvalidOperationException("The native route is blocked; stop and correct the layout.");
            }
        }
        static bool Hit(GameObject target,Vector3 approach,bool attack)
        {
            var collider = target.GetComponent<Collider>(); Physics.SyncTransforms(); RaycastHit hit;
            if(!Physics.Raycast(collider.bounds.center-approach*1.8f,approach,out hit,2.2f,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore) || hit.transform != target.transform) return false;
            if(attack) GameManager.Instance.WeaponManager.WeaponEnvDamage(null,hit);
            else
            {
                var native = target.GetComponent<DaggerfallAction>(); if(native != null) native.Receive(GameManager.Instance.PlayerObject,DaggerfallAction.TriggerTypes.Direct);
                target.GetComponent<IPlayerActivable>().Activate(hit);
            }
            return true;
        }
        static void Shot(string name)
        {
            var texture = ScreenCapture.CaptureScreenshotAsTexture();
            bool visible = texture.GetPixels32().Any(p => p.r>24 || p.g>24 || p.b>24);
            Check(visible,"rendered nonblack dungeon_systems_demo screenshot: " + name);
            if(!visible) { UnityEngine.Object.Destroy(texture); throw new InvalidOperationException("Black rendered frame; abort background test."); }
            string directory = Path.Combine(DaggerfallUnity.Settings.PersistentDataPath,"DungeonSystemsDemoSelfTest"); Directory.CreateDirectory(directory);
            File.WriteAllBytes(Path.Combine(directory,name+".png"),texture.EncodeToPNG()); UnityEngine.Object.Destroy(texture);
        }
        static IEnumerator Save(string name,Action<int> result)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance;
            saves.Save(gm.PlayerEntity.Name,name); yield return new WaitForSecondsRealtime(2); saves.EnumerateSaves();
            int key = saves.FindSaveFolderByNames(gm.PlayerEntity.Name,name);
            Check(key >= 0,"native checkpoint written: " + name); result(key);
        }
        static IEnumerator Exercise(DungeonDemoMod host)
        {
            var gm = GameManager.Instance; var saves = SaveLoadManager.Instance; var savedKeys = new List<int>();
            string unique = "DungeonDemoTest-" + Guid.NewGuid().ToString("N");
            float deadline = Time.realtimeSinceStartup+60;
            while(!saves.IsReady() && Time.realtimeSinceStartup < deadline) yield return new WaitForSecondsRealtime(0.5f);
            yield return new WaitForSecondsRealtime(2);
            gm.StartGameBehaviour.CharacterDocument = null; gm.StartGameBehaviour.StartMethod = StartGameBehaviour.StartMethods.NewCharacter;
            deadline = Time.realtimeSinceStartup+150;
            while((!gm.PlayerEnterExit.IsPlayerInsideDungeon || !gm.IsPlayingGame()) && Time.realtimeSinceStartup < deadline)
            {
                var video = DaggerfallUI.UIManager.TopWindow as DaggerfallVidPlayerWindow;
                if(video != null)
                {
                    typeof(DaggerfallVidPlayerWindow).GetMethod("RaiseOnVideoFinishedHandler",BindingFlags.Instance|BindingFlags.NonPublic).Invoke(video,null);
                    typeof(DaggerfallVidPlayerWindow).GetMethod("RaiseOnVideoEndGlobalEvent",BindingFlags.Instance|BindingFlags.NonPublic).Invoke(video,null);
                    video.CloseWindow(); gm.PlayerMouseLook.ForceHideCursor(false);
                }
                DaggerfallUI.Instance.PopToHUD(); yield return new WaitForSecondsRealtime(0.5f);
            }
            DaggerfallUI.Instance.PopToHUD(); DaggerfallUI.Instance.FadeBehaviour.ClearFade(); gm.PauseGame(false);
            yield return new WaitForSecondsRealtime(2);
            yield return WaitForWorld(host);
            Check(gm.IsPlayingGame() && gm.PlayerEnterExit.IsPlayerInsideDungeon,"new disposable native game starts");
            if(!gm.IsPlayingGame()) yield break;
            bool oldAI = gm.DisableAI; gm.DisableAI = true; gm.PlayerEntity.GodMode = false;
            if(gm.PlayerEntity.BackStory == null) gm.PlayerEntity.BackStory = new List<string>();
            controls = new GameObject("Chapel unattended movement").AddComponent<DungeonPlatformTestInput>();
            try
            {
                var original = SaveLoadManager.StateManager.SerializablePlayer.GetPlayerPositionData();
                gm.PlayerEnterExit.RespawnPlayer(original.worldPosX,original.worldPosZ,false,false,null,false,false); yield return WaitForWorld(host);
                var outside = SaveLoadManager.StateManager.SerializablePlayer.GetPlayerPositionData();
                string entry = host.Enter(); Check(host.Busy && entry.StartsWith("Travelling"),"public dungeon_systems_demo command enters from native outdoors"); yield return WaitForWorld(host);
                Check(host.Inside && host.Level != null && host.Data.Inside,"independent location and geometry replace only the dungeon_systems_demo's host blocks");
                if(host.Level == null) yield break;
                var f = host.Level;
                Check(gm.PlayerEnterExit.Dungeon.GetComponentsInChildren<DaggerfallRDBBlock>().Length == 0,"native template blocks are inactive in this location only");
                Check(f.GetComponentsInChildren<Renderer>().Count(r => r.sharedMaterial != null && r.sharedMaterial.mainTexture != null) > 70,"vanilla textures and furnishings render in the complete layout");
                Check(f.Session.Id == "dungeonsystems:demo-v1" && f.ChapelGate.Motion.State.Value == 0 && !f.Window.Breakable.IsBroken,"new dungeon begins with its own closed mechanisms");
                yield return new WaitForEndOfFrame(); Shot("01-dungeon_systems_demo");
                yield return Walk(f.Point(0,0,14)); yield return Walk(f.Point(-2.7f,0,16.2f));
                Check(Hit(f.BellHandle,Vector3.forward,false),"native Activate ray reaches the bell handle");
                yield return new WaitForSecondsRealtime(0.4f); gm.PauseGame(true);
                float remaining = f.BellDelay.State.Remaining;
                Check(f.BellLever.Used && f.BellDelay.State.Running && remaining>0 && f.ChapelGate.Motion.State.Value == 0,"bell use arms a saved delay before moving the paired gate");
                yield return new WaitForSecondsRealtime(0.3f); Check(f.BellDelay.State.Remaining == remaining,"pause freezes the actual dungeon_systems_demo countdown");
                int key = -1; yield return Save(unique+"-bell",k => key = k); if(key<0) yield break; savedKeys.Add(key);
                string folder = saves.GetSaveFolder(key);
                Check(File.ReadAllText(Path.Combine(folder,"mod_dungeonsystems.txt")).Contains("\"Demo\"") && File.ReadAllText(Path.Combine(folder,"mod_dungeonsystems.txt")).Contains("dungeonsystems:demo-v1"),"native save separates dungeon_systems_demo return context and library mechanism state");
                saves.Load(key); yield return WaitForWorld(host); f = host.Level;
                Check(f != null && f.BellLever.Used && f.BellDelay.State.Running && f.BellDelay.State.Remaining<=remaining+0.01f,"native load rebuilds the dungeon_systems_demo with the pending bell and used handle");
                yield return new WaitForSecondsRealtime(5);
                Check(Mathf.Abs(f.ChapelGate.Motion.State.Value-2.05f)<0.001f && f.ChapelGate.Motion.State.StayOpen,"both dungeon_systems_demo gate leaves reach their permanent open pose");
                int health = gm.PlayerEntity.CurrentHealth;
                yield return Walk(f.Point(0,0,17.3f)); yield return Walk(f.Point(0,-1,22)); yield return Walk(f.Point(0,-4,30));
                Check(gm.PlayerEntity.CurrentHealth == health,"ordinary native descent through twenty stairs causes no fall damage");
                Face(0); yield return new WaitForEndOfFrame(); Shot("02-crypt");
                yield return Walk(f.Point(2.7f,-4,31)); yield return Walk(f.Point(2.7f,-4,36.5f));
                Check(gm.PlayerEntity.CurrentHealth == health,"safe side route bypasses the active ash vents");
                DungeonDemoMod.Warp(f.Point(0,-4,34),0); yield return new WaitForSecondsRealtime(1.2f);
                Check(gm.PlayerEntity.CurrentHealth == health-3,"exposed native player receives exactly one three-health ash tick");
                DungeonDemoMod.Warp(f.Point(-1.5f,-4,36.9f),0); yield return new WaitForSecondsRealtime(0.3f);
                Check(Hit(f.LowerCall.gameObject,Vector3.forward,false) && f.VentsSealed.Used,"lower native control permanently seals the vents and calls the hoist");
                yield return Walk(f.Point(0,-4,40));
                var body = gm.PlayerObject.GetComponent<CharacterController>(); body.Move(Vector3.forward*4);
                Check(body.transform.position.z<f.Point(0,0,42).z,"lower shaft stop prevents walking into the void beneath the upper floor");
                DungeonDemoMod.Warp(f.Point(0,-4,40),0); yield return new WaitForSecondsRealtime(0.3f);
                Check(Hit(f.HoistHandle,Vector3.forward,true),"native melee environment hit reaches the travelling hoist control");
                yield return new WaitForSecondsRealtime(1.4f); gm.PauseGame(true);
                float liftHeight = f.Hoist.Motion.State.Value;
                Check(liftHeight>0.5f && liftHeight<3.5f && Mathf.Abs(gm.PlayerObject.GetComponent<CharacterController>().bounds.min.y-(-4+liftHeight))<0.2f,"hoist carries the native player during actual play");
                key = -1; yield return Save(unique+"-hoist",k => key = k); if(key<0) yield break; savedKeys.Add(key);
                saves.Load(key); yield return WaitForWorld(host); f = host.Level;
                Check(f.Hoist.Motion.State.Value>=liftHeight-0.05f && f.VentsSealed.Used,"native mid-ride load restores the lift pose and sealed vents");
                yield return new WaitForSecondsRealtime(5);
                Check(Mathf.Abs(f.Hoist.Motion.State.Value-4)<0.001f && gm.PlayerObject.GetComponent<CharacterController>().bounds.min.y>-0.15f,"native ground motor completes the loaded ride onto the upper landing");
                Check(gm.PlayerEntity.CurrentHealth == health-3,"saved hoist ride preserves native health and fall behaviour without god mode");
                RaycastHit pit;
                Check(Physics.Raycast(f.Point(0,-4,40),Vector3.down,out pit,1,~(1<<LayerMask.NameToLayer("Player")),QueryTriggerInteraction.Ignore) && pit.collider.name=="Hoist pit floor","empty hoist shaft has a solid shallow pit floor");
                body = gm.PlayerObject.GetComponent<CharacterController>(); body.Move(Vector3.back*4);
                Check(body.transform.position.z>f.Point(0,0,38).z,"upper shaft guard prevents stepping back into the lower crypt");
                DungeonDemoMod.Warp(f.Point(0,0,40),0); yield return new WaitForSecondsRealtime(0.3f);
                yield return Walk(f.Point(0,0,45)); Face(180); yield return new WaitForEndOfFrame(); Shot("03-hoist");
                yield return Walk(f.Point(-2.7f,0,50.4f));
                Check(Hit(f.VaultHandle,Vector3.forward,true),"native attack activates the reliquary handle"); yield return new WaitForSecondsRealtime(0.3f);
                float cooldown = f.LeverCooldown.State.Remaining;
                Check(f.LeverCooldown.State.Running && !f.VaultLever.TryActivate() && f.LeverCooldown.State.Remaining == cooldown,"shared saved cooldown rejects immediate repeat activation");
                yield return new WaitForSecondsRealtime(2);
                yield return Walk(f.Point(0,0,51)); yield return Walk(f.Point(0,0,52));
                f.VaultGate.Advance(9);
                Check(f.VaultGate.Motion.State.Target == f.VaultGate.Motion.End && gm.PlayerEntity.CurrentHealth == health-3,"occupied timed doorway reopens safely without crushing the player");
                yield return Walk(f.Point(0,0,55)); Face(0); yield return new WaitForEndOfFrame(); Shot("04-reliquary");
                int gold = gm.PlayerEntity.GoldPieces;
                Check(Hit(f.Treasure.gameObject,Vector3.forward,false) && f.Treasure.Used && gm.PlayerEntity.GoldPieces == gold+150,"native altar activation awards its one-use gold reward");
                Check(!f.Treasure.TryActivate() && gm.PlayerEntity.GoldPieces == gold+150,"repeat use cannot duplicate the reward");
                // Return along the same route, then physically enter the optional chamber through its broken window.
                f.InnerVaultLever.TryActivate(); yield return new WaitForSecondsRealtime(2.3f);
                yield return Walk(f.Point(0,0,49)); yield return Walk(f.Point(0,0,40));
                Check(Hit(f.HoistHandle,Vector3.forward,false),"normal Activate also operates the travelling control"); yield return new WaitForSecondsRealtime(5);
                Check(f.Hoist.Motion.State.Value==0,"hoist returns to the crypt with the player");
                yield return Walk(f.Point(0,-4,36.5f)); yield return Walk(f.Point(2.7f,-4,36)); yield return Walk(f.Point(2.7f,-4,30));
                yield return Walk(f.Point(0,-4,29)); yield return Walk(f.Point(0,0,17.2f));
                yield return Walk(f.Point(-2.7f,0,17)); yield return Walk(f.Point(-2.7f,0,14));
                yield return Walk(f.Point(0,0,13.2f)); yield return Walk(f.Point(5.1f,0,13.2f)); yield return Walk(f.Point(5.1f,0,10));
                Check(Hit(f.Window.Pane,Vector3.right,true),"native attack strikes the inset glass pane"); yield return new WaitForSecondsRealtime(0.3f);
                Check(f.Window.Breakable.IsBroken && !f.Window.Pane.activeSelf,"broken window removes its own rendering and collision");
                controls.Jump = true; yield return Walk(f.Point(8.3f,0,10),8);
                Check(gm.PlayerObject.transform.position.x>f.Point(7,0,10).x,"native player crosses the actual wall opening after breaking the pane");
                Check(Hit(f.Offering.gameObject,Vector3.right,false) && f.Offering.Used && gm.PlayerEntity.GoldPieces==gold+190,"optional vanilla chest offering gives its separate saved reward");
                DungeonDemoMod.Warp(f.Point(8.3f,0,10),270); yield return new WaitForEndOfFrame(); Shot("05-vestry");
                gm.PauseGame(true); key = -1; yield return Save(unique+"-complete",k => key = k); if(key<0) yield break; savedKeys.Add(key);
                saves.Load(key); yield return WaitForWorld(host); f = host.Level;
                Check(f.Window.Breakable.IsBroken && f.Treasure.Used && f.Offering.Used && f.VentsSealed.Used && gm.PlayerEntity.GoldPieces==gold+190,"native completed checkpoint restores broken glass, both rewards, vents and native gold");
                yield return Workshop(host,unique,savedKeys); f = host.Level;
                host.Return(); yield return WaitForWorld(host);
                var returned = SaveLoadManager.StateManager.SerializablePlayer.GetPlayerPositionData();
                Check(!host.Inside && !host.Data.Inside && !gm.PlayerEnterExit.IsPlayerInside && outside.worldPosX==returned.worldPosX && outside.worldPosZ==returned.worldPosZ,"native return restores the original outdoor world context");
                host.Enter(); yield return WaitForWorld(host); f = host.Level;
                Check(f.Window.Breakable.IsBroken && f.Treasure.Used && f.Offering.Used && f.ChapelGate.Motion.State.StayOpen,"leaving and revisiting retains completed mechanisms without replaying rewards");
                yield return Walk(f.Point(0,0,2));
                var exit = f.GetComponentsInChildren<DungeonTrigger>().First(t => t.Id=="entry-return");
                Check(Hit(exit.gameObject,Vector3.back,false),"native Activate operates the dungeon_systems_demo's blue return door");
                yield return WaitForWorld(host);
                if(ModManager.Instance.GetModFromGUID("46a3091a-79cb-491d-8be5-a7553d75617a") != null)
                {
                    // Optional consumer smoke check, without a production or compilation dependency on WAD Import.
                    var type = AppDomain.CurrentDomain.GetAssemblies().Select(a => a.GetType("WadImport.WadDungeon")).First(t => t != null);
                    var wad = type.GetField("Instance").GetValue(null);
                    Check((bool)type.GetMethod("Enter").Invoke(wad,null),"unchanged WAD consumer can enter its own dungeon with the dungeon_systems_demo enabled");
                    yield return WaitForWorld(host);
                    var dungeon = gm.PlayerEnterExit.Dungeon;
                    Check(dungeon != null && dungeon.Summary.LocationData.Exterior.RecordElement.Header.LocationId == 62000 && !host.Inside,"WAD geometry and its location remain separate from the dungeon_systems_demo host");
                    type.GetMethod("Return").Invoke(wad,null); yield return WaitForWorld(host);
                    Check(!gm.PlayerEnterExit.IsPlayerInside,"unchanged WAD consumer returns normally after the dungeon_systems_demo playthrough");
                }
                Check(!InputManager.Instance.enabled && Cursor.lockState==CursorLockMode.None,"unattended play kept hardware input disabled and mouse released");
            }
            finally
            {
                if(controls != null) UnityEngine.Object.Destroy(controls.gameObject); controls = null; gm.DisableAI = oldAI;
                foreach(int key in savedKeys) { saves.DeleteSaveFolder(key); } saves.EnumerateSaves();
            }
        }
    }
}
