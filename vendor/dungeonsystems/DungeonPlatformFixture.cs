using System;
using System.Collections;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;
using DaggerfallWorkshop.Utility;

namespace DungeonSystems
{
    [DefaultExecutionOrder(-200)]
    public class DungeonPlatformTestInput : MonoBehaviour
    {
        public float Walk;
        public bool Jump;
        void FixedUpdate()
        {
            InputManager.Instance.enabled = false; InputManager.Instance.ClearAllActions();
            InputManager.Instance.ApplyVerticalForce(Walk * 100);
            if (Jump) { InputManager.Instance.AddAction(InputManager.Actions.Jump); Jump = false; }
        }
    }
    public class DungeonPlatformFallProbe : MonoBehaviour
    {
        public int Falls;
        void ApplyPlayerFallDamage(float distance) { Falls++; }
    }
    public static class DungeonPlatformFixture
    {
        sealed class Fixture
        {
            public GameObject Root, LiftGroup, TraverseGroup, LeverObject;
            public DungeonSession Session;
            public DungeonPlatform Lift, Traverse;
            public CharacterController Actor;
            public DungeonTrigger Lever, Once;
            public DungeonDelay Cooldown;
            public DungeonTrigger Repeat;
            public GameObject CooldownSwitch;
            public int Activations;
            public Fixture(DungeonSystemsMod host, Vector3 origin)
            {
                Root = new GameObject("Synthetic grouped translation"); Root.transform.position = origin;
                Session = host.Open(Root, "dungeonsystems-test:platform-v1");
                Box(Root.transform, "catch floor", new Vector3(0,-6.25f,10), new Vector3(80,0.5f,80));
                LiftGroup = Group("lift", Vector3.zero);
                TraverseGroup = Group("traverse", Vector3.forward * 20);
                Lift = Session.AddPlatform("lift", LiftGroup.transform, Vector3.up * 8, 2);
                Traverse = Session.AddPlatform("traverse", TraverseGroup.transform, Vector3.right * 6, 1);
                Lift.enabled = false; Traverse.enabled = false;
                var actor = new GameObject("Synthetic rider"); actor.transform.SetParent(Root.transform, false);
                Actor = actor.AddComponent<CharacterController>(); Actor.height = 1.8f; Actor.radius = 0.3f;
                Put(Actor, LiftGroup.transform.position + Vector3.right * 2);
                Lift.AddRider(Actor); Lift.AddRider(Actor);
                LeverObject = Box(Root.transform,"lift lever",new Vector3(0,1.5f,-5),Vector3.one*0.5f);
                Lever = Session.AddTrigger(LeverObject,"lift lever",false,()=>Lift.Motion.Toggle());
                Once = Session.AddTrigger(Root,"once",true,()=>Lift.Motion.Toggle());
                CooldownSwitch=Box(Root.transform,"repeat switch",new Vector3(3,1.5f,-5),Vector3.one*0.5f);
                Cooldown=Session.AddDelay("repeat cooldown",2,()=>{});Cooldown.enabled=false;
                Repeat=Session.AddTrigger(CooldownSwitch,"repeat switch",false,()=>{Cooldown.StartCountdown();Activations++;},()=>!Cooldown.State.Running);
                Physics.SyncTransforms();
            }
            GameObject Group(string name, Vector3 position)
            {
                var go = new GameObject(name); go.transform.SetParent(Root.transform,false); go.transform.localPosition = position;
                Box(go.transform,"deck",Vector3.zero,new Vector3(8,0.5f,8));
                Box(go.transform,"rail",new Vector3(-3.5f,0.75f,0),new Vector3(0.5f,1,8));
                return go;
            }
        }
        static GameObject Box(Transform parent,string name,Vector3 position,Vector3 scale)
        {
            var go=GameObject.CreatePrimitive(PrimitiveType.Cube);go.name=name;go.transform.SetParent(parent,false);
            go.transform.localPosition=position;go.transform.localScale=scale;return go;
        }
        static void Put(CharacterController body, Vector3 deck)
        {
            body.enabled=false;body.transform.position=deck+Vector3.up*(0.25f+body.height/2-body.center.y+0.1f);body.enabled=true;
            body.Move(Vector3.down*0.2f);Physics.SyncTransforms();
        }
        public static IEnumerator Run(DungeonSystemsMod host, Action<bool,string> check)
        {
            var gm=GameManager.Instance;var saves=SaveLoadManager.Instance;var body=gm.PlayerObject.GetComponent<CharacterController>();
            var free=host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            var driver=host.gameObject.AddComponent<DungeonPlatformTestInput>();
            var falls=gm.PlayerObject.AddComponent<DungeonPlatformFallProbe>();
            Vector3 original=body.transform.position,origin=original+new Vector3(200,100,0);
            bool god=gm.PlayerEntity.GodMode,ai=gm.DisableAI,motor=gm.PlayerMotor.enabled;
            Fixture f=null;GameObject obstacle=null;int saveKey=-1;
            string saveName="WadImportTest-Platform-"+Guid.NewGuid().ToString("N");
            try
            {
                gm.DisableAI=true;gm.PlayerEntity.GodMode=false;gm.PlayerEntity.SetHealth(gm.PlayerEntity.MaxHealth);
                f=new Fixture(host,origin);
                bool rejected=false;try{f.Lift.AddRider(body);}catch(ArgumentException){rejected=true;}
                check(rejected,"platform: native player cannot be registered for a second carry");
                foreach(var travel in new[]{Vector3.zero,new Vector3(float.NaN,0,0)})
                {
                    rejected=false;try{f.Session.AddPlatform("invalid",f.LiftGroup.transform,travel,1);}catch(ArgumentException){rejected=true;}
                    check(rejected,"platform: invalid travel rejected without registering geometry");
                }
                rejected=false;try{f.Lift.Advance(-1);}catch(ArgumentException){rejected=true;}
                check(rejected,"platform: invalid elapsed time rejected");
                rejected=false;try{f.Session.AddPlatform("invalid",f.LiftGroup.transform,Vector3.up,0);}catch(ArgumentException){rejected=true;}
                check(rejected,"platform: zero speed is rejected before registration");
                rejected=false;try{f.Session.AddPlatform("lift",f.LiftGroup.transform,Vector3.up,1);}catch(ArgumentException){rejected=true;}
                check(rejected,"platform: duplicate live identity is rejected");
                var unsupported=GameObject.CreatePrimitive(PrimitiveType.Sphere);unsupported.SetActive(false);
                rejected=false;try{f.Session.AddPlatform("invalid",unsupported.transform,Vector3.up,1);}catch(ArgumentException){rejected=true;}
                check(rejected,"platform: unsupported collider shape is rejected");UnityEngine.Object.Destroy(unsupported);
                var badRecord=f.Session.Record("bad-saved");badRecord.Motion=new MotionState{Initialized=true,Value=99};
                rejected=false;try{f.Session.AddPlatform("bad-saved",f.LiftGroup.transform,Vector3.up,1);}catch(ArgumentException){rejected=true;}
                check(rejected&&f.Session.GetComponentsInChildren<DungeonPlatform>().All(p=>p.Id!="bad-saved"),"platform: invalid saved motion leaves no active partial component");badRecord.Motion=null;
                DungeonDelaySelfTest.Warp(origin+Vector3.up*(0.35f+body.height/2));
                yield return new WaitForSecondsRealtime(0.8f);
                float feet=body.bounds.min.y,actorY=f.Actor.transform.position.y;int health=gm.PlayerEntity.CurrentHealth;
                RaycastHit hit;
                bool aimed=Physics.Raycast(f.LeverObject.transform.position-Vector3.forward*2,Vector3.forward,out hit,3)&&hit.transform==f.LeverObject.transform;
                if(aimed)hit.transform.GetComponent<IPlayerActivable>().Activate(hit);
                check(aimed&&f.Lift.Motion.State.Target==8,"platform: native activation ray starts grouped translation");
                f.Lift.enabled=true;yield return new WaitForSecondsRealtime(4.5f);f.Lift.enabled=false;
                check(Mathf.Abs(f.Lift.Motion.State.Value-8)<0.01f&&Mathf.Abs(body.bounds.min.y-feet-8)<0.2f,"platform: native player rides full ascent");
                check(Mathf.Abs(f.Actor.transform.position.y-actorY-8)<0.1f,"platform: registered actor rides ascent once despite duplicate registration");
                check(Mathf.Abs(f.LiftGroup.transform.GetChild(1).position.y-f.LiftGroup.transform.GetChild(0).position.y-0.75f)<0.001f,
                    "platform: multipart solid geometry retains relative transforms");
                f.Lever.TryActivate();f.Lift.enabled=true;yield return new WaitForSecondsRealtime(4.5f);f.Lift.enabled=false;
                check(Mathf.Abs(body.bounds.min.y-feet)<0.2f&&gm.PlayerEntity.CurrentHealth==health&&falls.Falls==0,"platform: descent preserves native grounding and health outside god mode");
                check(Mathf.Abs(f.Actor.transform.position.y-actorY)<0.1f,"platform: registered actor rides full descent");
                yield return new WaitForEndOfFrame();DungeonDelaySelfTest.Capture("platform-riders",check);

                DungeonDelaySelfTest.Warp(original);Put(f.Actor,origin+Vector3.right*20);
                obstacle=Box(f.Root.transform,"thin group obstruction",new Vector3(0,4,0),new Vector3(12,0.1f,12));Physics.SyncTransforms();
                f.Lift.Motion.MoveTo(8,20);f.Lift.Advance(1);
                Debug.Log("[DungeonSystems] Obstruction start value="+f.Lift.Motion.State.Value);
                check(Mathf.Abs(f.Lift.Motion.State.Value)<0.001f&&f.Lift.Motion.State.Target==8,"platform: swept multipart boxes refuse tunnelling through a thin obstruction");
                obstacle.SetActive(false);f.Lift.Advance(0.1f);
                Debug.Log("[DungeonSystems] Obstruction cleared value="+f.Lift.Motion.State.Value);
                check(Mathf.Abs(f.Lift.Motion.State.Value-2)<0.001f,"platform: pending motion resumes after obstruction clears");
                obstacle.SetActive(true);f.Lift.Advance(1);
                check(Mathf.Abs(f.Lift.Motion.State.Value-2)<0.001f,"platform: obstruction retains intermediate progress");
                f.Lift.Motion.MoveTo(0,20);f.Lift.Advance(1);
                check(Mathf.Abs(f.Lift.Motion.State.Value)<0.001f,"platform: command can reverse away from an obstruction");
                UnityEngine.Object.Destroy(obstacle);obstacle=null;yield return null;
                DungeonDelaySelfTest.Warp(origin+Vector3.up*(0.35f+body.height/2));yield return new WaitForSecondsRealtime(0.5f);
                obstacle=Box(f.Root.transform,"rider ceiling",new Vector3(0,3.1f,0),new Vector3(12,0.2f,12));Physics.SyncTransforms();
                f.Lift.Motion.MoveTo(1,2);f.Lift.Advance(0.5f);
                check(f.Lift.Motion.State.Value==0&&body.bounds.max.y<origin.y+3,"platform: native rider headroom stops group before ceiling collision");
                DungeonDelaySelfTest.Warp(original);Put(f.Actor,origin+Vector3.right*2);f.Lift.Advance(0.5f);
                check(f.Lift.Motion.State.Value==0,"platform: registered actor headroom independently stops group");
                UnityEngine.Object.Destroy(obstacle);obstacle=null;yield return null;f.Lift.Advance(0.5f);
                check(f.Lift.Motion.State.Value==1&&Mathf.Abs(f.Actor.transform.position.y-actorY-1)<0.1f,"platform: actor resumes through collision Move when ceiling is removed");
                f.Lift.Motion.MoveTo(0,2);f.Lift.Advance(0.5f);
                f.Lift.RemoveRider(f.Actor);f.Lift.Motion.MoveTo(1,2);f.Lift.Advance(0.5f);
                check(f.Lift.Motion.State.Value==0,"platform: unregistered actor is an obstruction instead of being pushed");
                f.Lift.AddRider(f.Actor);Put(f.Actor,origin+Vector3.right*20);actorY=f.Actor.transform.position.y;f.Lift.Advance(0.5f);
                check(f.Lift.Motion.State.Value==1&&f.Actor.transform.position.y==actorY,"platform: registered actor off the surface is not carried");
                Put(f.Actor,f.LiftGroup.transform.position+Vector3.right*2);actorY=f.Actor.transform.position.y;
                f.Lift.Motion.MoveTo(2,2);f.Lift.Advance(0.5f);
                check(Mathf.Abs(f.Actor.transform.position.y-actorY-1)<0.1f,"platform: actor is carried again after re-entering the surface");
                var rat=GameObjectHelper.CreateEnemy("Platform native actor",MobileTypes.Rat,origin+Vector3.up*4);rat.transform.SetParent(f.Root.transform,true);rat.SetActive(true);
                yield return null;
                foreach(var component in rat.GetComponentsInChildren<EnemyMotor>())component.enabled=false;
                foreach(var component in rat.GetComponentsInChildren<EnemyAttack>())component.enabled=false;
                Put(f.Actor,origin+Vector3.right*20);var nativeActor=rat.GetComponent<CharacterController>();Put(nativeActor,f.LiftGroup.transform.position+Vector3.right*2);
                f.Lift.AddRider(nativeActor);float ratY=rat.transform.position.y;f.Lift.Motion.MoveTo(3,2);f.Lift.Advance(0.5f);
                check(Mathf.Abs(rat.transform.position.y-ratY-1)<0.1f,"platform: real native enemy controller uses registered rider movement");
                Debug.Log("[DungeonSystems] Rat carry "+ratY+" -> "+rat.transform.position+", progress="+f.Lift.Motion.State.Value+", radius="+nativeActor.radius);
                UnityEngine.Object.Destroy(rat);yield return null;f.Lift.Motion.MoveTo(0,20);f.Lift.Advance(1);
                check(f.Once.TryActivate()&&!f.Once.TryActivate(),"platform: existing one-use trigger commands the platform once");f.Lift.Stop();
                string stopped=SaveLoadManager.Serialize(host.SaveDataType,host.GetSaveData());f.Lift.Motion.MoveTo(8,2);
                host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType,stopped));
                check(!f.Lift.Motion.State.Moving&&f.Lift.Motion.State.Target==f.Lift.Motion.State.Value,"platform: explicit stop survives serializer rebinding");
                bool repeatRay=Physics.Raycast(f.CooldownSwitch.transform.position-Vector3.forward*2,Vector3.forward,out hit,3)&&hit.transform==f.CooldownSwitch.transform;
                if(repeatRay)hit.transform.GetComponent<IPlayerActivable>().Activate(hit);
                check(repeatRay&&f.Activations==1&&!f.Repeat.TryActivate(),"Quake-style repeat trigger fires immediately and rejects rapid reuse");
                f.Cooldown.Advance(1);check(!f.Repeat.TryActivate(),"Quake-style repeat trigger keeps its configured wait");
                f.Cooldown.Advance(1);check(f.Repeat.TryActivate()&&f.Activations==2,"Quake-style repeat trigger re-arms after its wait");
                DungeonDelaySelfTest.Warp(f.TraverseGroup.transform.position+Vector3.up*(0.35f+body.height/2));yield return new WaitForSecondsRealtime(0.7f);
                float startX=body.transform.position.x;f.Traverse.Motion.Open();f.Traverse.enabled=true;
                yield return new WaitForSecondsRealtime(1);
                check(body.transform.position.x-startX>0.7f&&body.transform.position.x-startX<1.3f,"platform: native adhesion carries horizontal travel without double movement");
                float beforeJump=body.bounds.min.y;driver.Jump=true;yield return new WaitForSecondsRealtime(0.15f);
                check(body.bounds.min.y-beforeJump>0.2f,"platform: native jump action works with unattended input disabled");
                float jumpX=body.transform.position.x;yield return new WaitForSecondsRealtime(0.15f);
                check(Mathf.Abs(body.transform.position.x-jumpX)<0.08f,"platform: jumping detaches player from horizontal adhesion");
                yield return new WaitForSecondsRealtime(0.7f);startX=body.transform.position.x;yield return new WaitForSecondsRealtime(0.4f);
                check(body.transform.position.x-startX>0.2f,"platform: landing re-establishes native adhesion");
                gm.PauseGame(true);float progress=f.Traverse.Motion.State.Value;
                yield return new WaitForSecondsRealtime(0.3f);check(f.Traverse.Motion.State.Value==progress,"platform: native pause freezes translation");gm.PauseGame(false);
                health=gm.PlayerEntity.CurrentHealth;driver.Walk=1;yield return new WaitForSecondsRealtime(3);driver.Walk=0;yield return new WaitForSecondsRealtime(0.4f);
                check(body.transform.position.z>f.TraverseGroup.transform.position.z+4&&body.bounds.min.y<origin.y-5.5f,"platform: ordinary native walking leaves the surface and falls to the lower floor");
                check(falls.Falls>0&&gm.PlayerEntity.CurrentHealth<health,"platform: ordinary falls still invoke native damage");
                f.Traverse.enabled=false;f.Traverse.Motion.MoveTo(0,20);f.Traverse.Advance(1);
                DungeonDelaySelfTest.Warp(f.TraverseGroup.transform.position+Vector3.up*(0.35f+body.height/2));yield return new WaitForSecondsRealtime(0.5f);
                f.Traverse.Motion.MoveTo(2,1);f.Traverse.enabled=true;startX=body.transform.position.x;
                yield return new WaitForSecondsRealtime(0.6f);f.Traverse.enabled=false;
                check(body.transform.position.x-startX>0.4f,"platform: re-entering the moving surface restores native riding");
                DungeonDelaySelfTest.Warp(original);f.Lift.Motion.MoveTo(4,20);f.Lift.Advance(1);f.Lift.Motion.MoveTo(8,2);
                DungeonDelaySelfTest.Warp(f.LiftGroup.transform.position+Vector3.up*(0.35f+body.height/2));yield return new WaitForSecondsRealtime(0.5f);
                Vector3 savedPlayer=body.transform.position;float savedFloor=f.LiftGroup.transform.position.y;
                f.Cooldown.Advance(0.75f);
                saves.Save(gm.PlayerEntity.Name,saveName);yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();saveKey=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,saveName);
                check(saveKey>=0,"platform: native mid-action checkpoint stores grouped motion and rider position");if(saveKey<0)yield break;
                gm.PlayerMotor.enabled=false;UnityEngine.Object.Destroy(f.Root);f=null;yield return null;
                saves.Load(saveKey);float deadline=Time.realtimeSinceStartup+90;
                do{if(!saves.LoadInProgress){DaggerfallUI.Instance.PopToHUD();gm.PauseGame(false);}yield return new WaitForSecondsRealtime(0.25f);}
                while((saves.LoadInProgress||!gm.IsPlayingGame())&&Time.realtimeSinceStartup<deadline);
                f=new Fixture(host,origin);
                check(f.Lift.Motion.State.Value==4&&f.Lift.Motion.State.Target==8&&f.Lift.Motion.State.MoveSpeed==2&&Mathf.Abs(f.LiftGroup.transform.position.y-savedFloor)<0.01f,
                    "platform: native load rebuilds exact intermediate geometry, target and speed");
                check(Vector3.Distance(body.transform.position,savedPlayer)<0.15f&&!f.Once.TryActivate(),"platform: load preserves native rider position and used trigger without carrying during restore");
                check(f.Cooldown.State.Remaining==1.25f&&!f.Repeat.TryActivate()&&f.Activations==0,"Quake-style cooldown survives native load without replaying its action");
                f.Cooldown.Advance(1.25f);check(f.Repeat.TryActivate(),"Quake-style repeat trigger can activate after its restored cooldown");
                gm.PlayerMotor.enabled=motor;f.Lift.enabled=true;yield return new WaitForSecondsRealtime(2.5f);f.Lift.enabled=false;
                Debug.Log("[DungeonSystems] Loaded platform progress="+f.Lift.Motion.State.Value+", target="+f.Lift.Motion.State.Target+", feet="+body.bounds.min.y+", deck="+f.LiftGroup.transform.position.y+", player="+body.enabled+"/"+motor+", paused="+GameManager.IsGamePaused);
                check(f.Lift.Motion.State.Value==8&&Mathf.Abs(body.bounds.min.y-f.LiftGroup.transform.position.y-0.25f)<0.2f,"platform: loaded rider and motion continue to the endpoint");
                DungeonDelaySelfTest.Warp(original);UnityEngine.Object.Destroy(f.Root);f=null;yield return null;f=new Fixture(host,origin);
                check(f.Lift.Motion.State.Value==8&&Mathf.Abs(f.LiftGroup.transform.localPosition.y-8)<0.01f,"platform: unloading and re-entry preserve terminal geometry");
                DungeonDelaySelfTest.Warp(f.LiftGroup.transform.position+Vector3.up*(0.35f+body.height/2));yield return new WaitForSecondsRealtime(0.5f);
                yield return new WaitForEndOfFrame();DungeonDelaySelfTest.Capture("platform-loaded",check);
                check(!InputManager.Instance.enabled&&Cursor.lockState==CursorLockMode.None,"platform: unattended fixture leaves mouse free and external input disabled");
            }
            finally
            {
                driver.Walk=0;driver.Jump=false;InputManager.Instance.ClearAllActions();
                gm.PlayerMotor.enabled=motor;DungeonDelaySelfTest.Warp(original);gm.PlayerEntity.GodMode=god;gm.DisableAI=ai;gm.PauseGame(false);
                if(f!=null)UnityEngine.Object.Destroy(f.Root);if(obstacle!=null)UnityEngine.Object.Destroy(obstacle);
                if(saveKey>=0){saves.DeleteSaveFolder(saveKey);saves.EnumerateSaves();}
                UnityEngine.Object.Destroy(driver);UnityEngine.Object.Destroy(falls);host.StopCoroutine(free);
            }
        }
    }
}
