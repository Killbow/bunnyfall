using System;
using System.Collections;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.MagicAndEffects;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    public static class DungeonBreakableSelfTest
    {
        sealed class Fixture
        {
            public GameObject Root, LeverObject, OnceObject, Door;
            public DungeonSession Session;
            public DungeonWindow Window;
            public DungeonTrigger Lever, Once;
            public DungeonMover DoorMotion;
            public int Uses, OnceUses, Breaks;
            public bool Allowed=true;
            public Fixture(DungeonSystemsMod host,Vector3 origin)
            {
                Root=new GameObject("Breakable and dual activation fixture");Root.transform.position=origin;
                Session=host.Open(Root,"dungeonsystems-test:breakables-v1");
                Box(Root.transform,"floor",new Vector3(2,-0.25f,0),new Vector3(20,0.5f,20));
                Window=DungeonWindow.Create(Session,"window",Root.transform,3);Window.Breakable.Broken+=()=>Breaks++;
                LeverObject=Box(Root.transform,"dual lever",new Vector3(4,1.4f,0),new Vector3(0.4f,0.8f,0.4f));
                OnceObject=Box(Root.transform,"once lever",new Vector3(7,1.4f,0),new Vector3(0.4f,0.8f,0.4f));
                Door=Box(Root.transform,"lever door",new Vector3(4,1.2f,2),new Vector3(2,2.4f,0.2f));
                DoorMotion=Session.AddMover("lever door",0,3,10,0,false,value=>Door.transform.localPosition=new Vector3(4,1.2f+value,2));DoorMotion.enabled=false;
                Lever=Session.AddAttackTrigger(LeverObject,"dual lever",false,()=>{Uses++;DoorMotion.Toggle();},()=>Allowed);
                Once=Session.AddAttackTrigger(OnceObject,"once lever",true,()=>OnceUses++);
                Physics.SyncTransforms();
            }
        }
        static GameObject Box(Transform parent,string name,Vector3 position,Vector3 size)
        {
            var go=GameObject.CreatePrimitive(PrimitiveType.Cube);go.name=name;go.transform.SetParent(parent,false);
            go.transform.localPosition=position;go.transform.localScale=size;return go;
        }
        static bool Ray(GameObject target,out RaycastHit hit)
        {
            var collider=target.GetComponent<Collider>();Physics.SyncTransforms();
            return Physics.Raycast(collider.bounds.center-Vector3.forward*2,Vector3.forward,out hit,3,~0,QueryTriggerInteraction.Ignore)&&hit.transform==target.transform;
        }
        static bool Strike(GameObject target)
        {
            RaycastHit hit;if(!Ray(target,out hit))return false;
            GameManager.Instance.WeaponManager.WeaponEnvDamage(null,hit);return true;
        }
        static bool Use(GameObject target)
        {
            RaycastHit hit;if(!Ray(target,out hit))return false;
            var native=target.GetComponent<DaggerfallAction>();if(native!=null)native.Receive(GameManager.Instance.PlayerObject,DaggerfallAction.TriggerTypes.Direct);
            target.GetComponent<IPlayerActivable>().Activate(hit);return true;
        }
        static DaggerfallMissile Shoot(Vector3 point,bool arrow)
        {
            var gm=GameManager.Instance;
            var missile=arrow?UnityEngine.Object.Instantiate(gm.WeaponManager.ArrowMissilePrefab):gm.PlayerEffectManager.InstantiateSpellMissile(ElementTypes.Fire);
            missile.Caster=gm.PlayerEntityBehaviour;missile.TargetType=TargetTypes.SingleTargetAtRange;
            missile.ElementType=arrow?ElementTypes.None:ElementTypes.Fire;missile.IsArrow=arrow;
            missile.PostImpactLifespanInSeconds=3;
            missile.CustomAimPosition=point-Vector3.forward*4;missile.CustomAimDirection=Vector3.forward;
            return missile;
        }
        public static IEnumerator Run(DungeonSystemsMod host,Action<bool,string> check)
        {
            var gm=GameManager.Instance;var saves=SaveLoadManager.Instance;var body=gm.PlayerObject.GetComponent<CharacterController>();
            var free=host.StartCoroutine(DungeonDelaySelfTest.FreeMouse());
            bool ai=gm.DisableAI,god=gm.PlayerEntity.GodMode,motor=gm.PlayerMotor.enabled;
            Vector3 original=body.transform.position,origin=original+new Vector3(200,100,0);
            Fixture f=null;GameObject wall=null;DaggerfallMissile missile=null;var keys=new List<int>();
            string name="WadImportTest-Breakables-"+Guid.NewGuid().ToString("N");
            try
            {
                gm.DisableAI=true;gm.PlayerEntity.GodMode=true;f=new Fixture(host,origin);
                DungeonDelaySelfTest.Warp(origin+new Vector3(0,body.height/2+0.1f,-2));yield return new WaitForSecondsRealtime(0.5f);
                bool rejected=false;try{f.Window.Breakable.Damage(0);}catch(ArgumentException){rejected=true;}
                check(rejected&&f.Window.Breakable.State.Remaining==3,"breakable: non-positive damage preserves intact state");
                var nativeOwner=Box(f.Root.transform,"existing native action",new Vector3(9,1,0),Vector3.one);
                var native=nativeOwner.AddComponent<DaggerfallAction>();native.TriggerFlag=DFBlock.RdbTriggerFlags.Direct;
                rejected=false;try{f.Session.AddAttackTrigger(nativeOwner,"bad",false,()=>{});}catch(ArgumentException){rejected=true;}
                check(rejected&&native.TriggerFlag==DFBlock.RdbTriggerFlags.Direct,"attack: opt-in adapter refuses to replace an existing native action");
                check(Use(f.LeverObject)&&f.Uses==1,"attack: native Direct plus IPlayerActivable dispatch activates lever exactly once");
                f.DoorMotion.Advance(1);check(f.DoorMotion.Motion.State.Value==3,"attack: ordinary Activate opens the lever's physical door");
                check(Strike(f.LeverObject),"attack: native environment melee ray reaches dual lever");
                host.GetSaveData();f.DoorMotion.Advance(1);
                check(f.Uses==2&&f.DoorMotion.Motion.State.Value==0,"attack: melee strike runs the same lever action and closes its door");
                f.Allowed=false;Use(f.LeverObject);Strike(f.LeverObject);host.GetSaveData();
                check(f.Uses==2,"attack: activation condition applies to both Use and attack");f.Allowed=true;
                Use(f.OnceObject);Strike(f.OnceObject);host.GetSaveData();
                check(f.OnceUses==1&&f.Once.Used,"attack: Use and attack share one saved one-use flag");
                var attackFirst=Box(f.Root.transform,"attack first lever",new Vector3(10,1.4f,0),new Vector3(0.4f,0.8f,0.4f));int attackFirstUses=0;
                var attackOnce=f.Session.AddAttackTrigger(attackFirst,"attack first",true,()=>attackFirstUses++);
                Strike(attackFirst);host.GetSaveData();Use(attackFirst);
                check(attackOnce.Used&&attackFirstUses==1,"attack: attacking first also consumes the one-use flag for ordinary Activate");
                var plain=Box(f.Root.transform,"ordinary unmodified object",new Vector3(9,1,-3),Vector3.one);
                check(Strike(plain)&&plain.GetComponent<DaggerfallAction>()==null,"attack: ordinary objects remain outside the adapter");
                check(Strike(f.Window.Pane),"breakable: native melee hit reaches glass");
                string partial=SaveLoadManager.Serialize(host.SaveDataType,host.GetSaveData());
                check(f.Window.Breakable.State.Remaining==2&&f.Window.Pane.activeSelf,"breakable: save capture flushes a same-frame native hit into partial durability");
                int breaks=f.Breaks;f.Window.Breakable.Damage(int.MaxValue);
                check(f.Window.Breakable.IsBroken&&!f.Window.Pane.activeSelf&&f.Breaks==breaks+1,"breakable: damage clamps at zero and breaks once");
                check(!f.Window.Breakable.Damage()&&f.Breaks==breaks+1,"breakable: repeated damage cannot replay destruction");
                host.RestoreSaveData(SaveLoadManager.Deserialize(host.SaveDataType,partial));
                check(f.Window.Breakable.State.Remaining==2&&f.Window.Pane.activeSelf&&f.Breaks==breaks+1,"breakable: live serializer restore reapplies intact collision without a break event");
                foreach(var shard in f.Window.GetComponentsInChildren<Rigidbody>())UnityEngine.Object.Destroy(shard.gameObject);
                var record=((DungeonSystemsSaveData)host.GetSaveData()).Sessions.First(s=>s.Id==f.Session.Id).Records.First(r=>r.Id=="window");
                var valid=record.Breakable;record.Breakable=new BreakableState{Initialized=true,Remaining=4};
                rejected=false;try{f.Window.Breakable.Restore(record);}catch(ArgumentException){rejected=true;}record.Breakable=valid;
                check(rejected&&f.Window.Breakable.State==valid,"breakable: invalid saved durability cannot replace live state");
                yield return new WaitForEndOfFrame();DungeonDelaySelfTest.Capture("window-intact",check);
                gm.PlayerMotor.enabled=false;body.Move(Vector3.forward*4);
                check(body.transform.position.z<origin.z,"breakable: intact glass blocks native player collision");
                DungeonDelaySelfTest.Warp(origin+new Vector3(0,body.height/2+0.1f,-2));gm.PlayerMotor.enabled=motor;
                saves.Save(gm.PlayerEntity.Name,name+"-partial");yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();
                int partialKey=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,name+"-partial");if(partialKey>=0)keys.Add(partialKey);
                check(partialKey>=0,"breakable: native checkpoint records partial durability and lever flags");if(partialKey<0)yield break;
                Strike(f.Window.Pane);Strike(f.Window.Pane);host.GetSaveData();
                check(f.Window.Breakable.IsBroken&&!f.Window.Pane.activeSelf,"breakable: two further native melee hits shatter the saved damaged pane");
                var shards=f.Window.GetComponentsInChildren<Rigidbody>();
                check(shards.Length==24&&shards.All(s=>s.GetComponent<Collider>()==null&&s.GetComponent<MeshFilter>().sharedMesh.vertexCount==18),"window: original asset emits twenty-four nonblocking triangular shards");var clip=DungeonWindow.BundledShatter();check(clip!=null&&clip.length>0.9f&&clip.length<1.1f,"window: shatter plays the bundled glass recording");
                gm.PlayerMotor.enabled=false;body.Move(Vector3.forward*4);
                check(body.transform.position.z>origin.z+1,"breakable: broken window admits native player passage");
                DungeonDelaySelfTest.Warp(origin+new Vector3(0,body.height/2+0.1f,-2));gm.PlayerMotor.enabled=motor;
                yield return new WaitForEndOfFrame();DungeonDelaySelfTest.Capture("window-shattered",check);
                yield return new WaitForSecondsRealtime(2.2f);
                check(f.Window.GetComponentsInChildren<Rigidbody>().Length==0,"window: visual shards expire without persistent collision or save records");
                saves.Save(gm.PlayerEntity.Name,name+"-broken");yield return new WaitForSecondsRealtime(2);saves.EnumerateSaves();
                int brokenKey=saves.FindSaveFolderByNames(gm.PlayerEntity.Name,name+"-broken");if(brokenKey>=0)keys.Add(brokenKey);
                check(brokenKey>=0,"breakable: native checkpoint records terminal broken state");if(brokenKey<0)yield break;
                gm.PlayerMotor.enabled=false;UnityEngine.Object.Destroy(f.Root);f=null;yield return null;saves.Load(partialKey);
                float deadline=Time.realtimeSinceStartup+90;
                do{if(!saves.LoadInProgress){DaggerfallUI.Instance.PopToHUD();gm.PauseGame(false);}yield return new WaitForSecondsRealtime(0.25f);}
                while((saves.LoadInProgress||!gm.IsPlayingGame())&&Time.realtimeSinceStartup<deadline);
                f=new Fixture(host,origin);gm.PlayerMotor.enabled=motor;
                check(f.Window.Breakable.State.Remaining==2&&f.Window.Pane.activeSelf&&f.Breaks==0,"breakable: native load rebuilds partial intact window without replaying destruction");
                check(f.Once.Used&&!f.Once.TryActivate()&&f.OnceUses==0,"attack: one-use flag persists across native load without replay");
                DungeonDelaySelfTest.Warp(origin+new Vector3(0,body.height/2+0.1f,-5));yield return new WaitForSecondsRealtime(2);
                wall=Box(f.Root.transform,"projectile occluder",new Vector3(0,1.4f,-1.5f),new Vector3(5,3,0.3f));Physics.SyncTransforms();
                missile=Shoot(f.Window.Pane.transform.position,true);yield return new WaitForSecondsRealtime(1);
                Debug.Log("[DungeonSystems] Occluded arrow remaining="+f.Window.Breakable.State.Remaining+", position="+(missile!=null?missile.transform.position.ToString():"expired"));
                check(f.Window.Breakable.State.Remaining==2&&missile!=null&&missile.Targets.Length==0,
                    "attack: solid occluder prevents glass activation without hitting the arrow caster");
                if(missile!=null)UnityEngine.Object.Destroy(missile.gameObject);missile=null;UnityEngine.Object.Destroy(wall);wall=null;yield return null;
                missile=Shoot(f.Window.Pane.transform.position,true);missile.CustomAimPosition=Vector3.zero;missile.CustomAimDirection=Vector3.zero;
                yield return new WaitForSecondsRealtime(1);
                host.GetSaveData();bool arrowHit=f.Window.Breakable.State.Remaining==1;
                check(arrowHit,"attack: native arrow prefab impact damages glass exactly once");
                Debug.Log("[DungeonSystems] Arrow remaining="+f.Window.Breakable.State.Remaining+", position="+(missile!=null?missile.transform.position.ToString():"expired")+", targets="+(missile!=null?missile.Targets.Length:0));
                int arrowRemaining=f.Window.Breakable.State.Remaining;
                bool retained=missile!=null;
                if(arrowHit&&retained)f.Window.Pane.SendMessage("OnTriggerEnter",missile.GetComponent<Collider>(),SendMessageOptions.DontRequireReceiver);host.GetSaveData();
                check(arrowHit&&retained&&f.Window.Breakable.State.Remaining==arrowRemaining,"attack: duplicate collider reports from one missile are deduplicated");
                if(missile!=null)UnityEngine.Object.Destroy(missile.gameObject);missile=null;yield return null;
                int beforeFire=f.Window.Breakable.State.Remaining;
                missile=Shoot(f.Window.Pane.transform.position,false);yield return new WaitForSecondsRealtime(1);host.GetSaveData();
                check(beforeFire==1&&f.Window.Breakable.IsBroken&&f.Breaks==1,"attack: native ranged spell prefab impact shatters the remaining pane");
                if(missile!=null)UnityEngine.Object.Destroy(missile.gameObject);missile=null;
                gm.PlayerMotor.enabled=false;UnityEngine.Object.Destroy(f.Root);f=null;yield return null;saves.Load(brokenKey);deadline=Time.realtimeSinceStartup+90;
                do{if(!saves.LoadInProgress){DaggerfallUI.Instance.PopToHUD();gm.PauseGame(false);}yield return new WaitForSecondsRealtime(0.25f);}
                while((saves.LoadInProgress||!gm.IsPlayingGame())&&Time.realtimeSinceStartup<deadline);
                f=new Fixture(host,origin);gm.PlayerMotor.enabled=motor;
                check(f.Window.Breakable.IsBroken&&!f.Window.Pane.activeSelf&&f.Breaks==0&&f.Window.GetComponentsInChildren<Rigidbody>().Length==0,
                    "breakable: native load rebuilds broken collision without replaying shards or callbacks");
                Use(f.LeverObject);host.GetSaveData();check(f.Uses==1,"attack: a loaded lever still accepts ordinary Activate");
                Strike(f.LeverObject);host.GetSaveData();check(f.Uses==2,"attack: a loaded lever still accepts native melee");
                missile=Shoot(f.LeverObject.transform.position,true);yield return new WaitForSecondsRealtime(1);host.GetSaveData();
                check(f.Uses==3,"attack: native arrows activate the same loaded lever action once");
                if(missile!=null)UnityEngine.Object.Destroy(missile.gameObject);missile=null;yield return null;
                missile=Shoot(f.LeverObject.transform.position,false);yield return new WaitForSecondsRealtime(1);host.GetSaveData();
                check(f.Uses==4,"attack: native ranged spells activate the same loaded lever action once");
                if(missile!=null)UnityEngine.Object.Destroy(missile.gameObject);missile=null;
                UnityEngine.Object.Destroy(f.Root);f=null;yield return null;f=new Fixture(host,origin);
                check(f.Window.Breakable.IsBroken&&!f.Window.Pane.activeSelf,"breakable: unload and re-entry preserve broken state");
                var old=(DungeonSystemsSaveData)SaveLoadManager.Deserialize(host.SaveDataType,SaveLoadManager.Serialize(host.SaveDataType,host.GetSaveData()));
                old.Sessions.First(s=>s.Id==f.Session.Id).Records.First(r=>r.Id=="window").Breakable=null;host.RestoreSaveData(old);
                check(f.Window.Breakable.State.Remaining==3&&f.Window.Pane.activeSelf,"breakable: older schema-1 record without new field defaults to intact");
                check(!InputManager.Instance.enabled&&Cursor.lockState==CursorLockMode.None,"breakable: unattended tests retain disabled input and free mouse");
            }
            finally
            {
                gm.PlayerMotor.enabled=motor;DungeonDelaySelfTest.Warp(original);gm.DisableAI=ai;gm.PlayerEntity.GodMode=god;gm.PauseGame(false);
                if(f!=null)UnityEngine.Object.Destroy(f.Root);if(wall!=null)UnityEngine.Object.Destroy(wall);if(missile!=null)UnityEngine.Object.Destroy(missile.gameObject);
                foreach(int key in keys)saves.DeleteSaveFolder(key);saves.EnumerateSaves();host.StopCoroutine(free);
            }
        }
    }
}
