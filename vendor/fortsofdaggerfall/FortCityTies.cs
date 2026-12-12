using System.Collections.Generic;
using System.Linq;
using UnityEngine;
using DaggerfallConnect;
using DaggerfallConnect.Arena2;
using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Utility;

namespace FortsOfDaggerfall
{
    // City forts tied to their city (0.26.0, owner item 7).
    // - Patrols (Soldiers/CityPatrols): two soldiers walk from the fort's gate round the outside of its ground to the city's edge and
    //   back. They stop to fight anything that attacks.
    // - City quests (QuestList-FortsOfDaggerfall.txt): the city's shops (supplies) and nobles (orders, raiders) send the player to the
    //   nearest city fort (place row FodCityFort, FortQuestPools).
    public partial class FortLevel
    {
        public static bool CityPatrols = true;
        public readonly List<FortSoldier> Patrols = new List<FortSoldier>();
        // Fort-local walk: the gate, out to the path ring, round it to the city's side, the city's edge (15 m short of its walls).
        internal Vector3[] PatrolPath()
        {
            DFLocation fort, city;
            if (!FortMod.Instance.Find(out fort, LocationId)) return null;
            string cityName = fort.Name.EndsWith(" Fort") ? fort.Name.Substring(0, fort.Name.Length - " Fort".Length) : null;
            if (cityName == null || !DaggerfallUnity.Instance.ContentReader.GetLocation(fort.RegionName, cityName, out city)) return null;
            var rect = DaggerfallLocation.GetLocationRect(city);
            var origin = MapsFile.MapPixelToWorldCoord(MapPixel.x, MapPixel.y); var centre = FortMod.BlockCentre(fort);
            float fx = origin.X + centre.x / MeshReader.GlobalScale, fz = origin.Y + centre.z / MeshReader.GlobalScale;
            Vector3 edge = new Vector3(Mathf.Clamp(fx, rect.xMin, rect.xMax) - fx, 0, Mathf.Clamp(fz, rect.yMin, rect.yMax) - fz) * MeshReader.GlobalScale;
            if (edge.magnitude < 60) return null;
            Vector3 far = edge - edge.normalized * 15;
            Vector3 gateOut = Arrival - Courtyard; gateOut.y = 0; gateOut.Normalize();
            const float ring = 46;   // just inside the block's edge, on the path ring (FortLevel.MatchGround)
            System.Func<Vector3, Vector3> onRing = d => d / Mathf.Max(Mathf.Abs(d.x), Mathf.Abs(d.z)) * ring;
            var path = new List<Vector3> { new Vector3(Arrival.x, 0, Arrival.z), onRing(gateOut) };
            // Round the ring the short way, corner by corner, to the point facing the city.
            Vector3 target = onRing(edge);
            float from = Mathf.Atan2(path[1].z, path[1].x) * Mathf.Rad2Deg, turn = Mathf.DeltaAngle(from, Mathf.Atan2(target.z, target.x) * Mathf.Rad2Deg);
            foreach (float corner in new[] { 45f, 135f, -135f, -45f }.Where(c => turn > 0 ? Mathf.DeltaAngle(from, c) > 0 && Mathf.DeltaAngle(from, c) < turn
                : Mathf.DeltaAngle(from, c) < 0 && Mathf.DeltaAngle(from, c) > turn).OrderBy(c => Mathf.Abs(Mathf.DeltaAngle(from, c))))
                path.Add(new Vector3(Mathf.Sign(Mathf.Cos(corner * Mathf.Deg2Rad)) * ring, 0, Mathf.Sign(Mathf.Sin(corner * Mathf.Deg2Rad)) * ring));
            path.Add(target); path.Add(far);
            return path.ToArray();
        }
        void LinkPatrol(FortPopulation state)
        {
            if (!CityFort || !CityPatrols || FortConquest.Vacant(this)) return;
            var path = PatrolPath(); if (path == null) return;
            int kind = SoldierKind; FortSoldierRegistry.Register(kind);
            if (state.Patrol == null)
            {
                state.Patrol = new ulong[2];
                for (int i = 0; i < 2; i++)
                {
                    var go = GameObjectHelper.CreateEnemy(FortSoldierRegistry.NameOf(kind), (MobileTypes)kind, path[0] + Vector3.up + Vector3.right * (i * 1.2f), MobileGender.Male, transform, MobileReactions.Passive);
                    var e = go.GetComponent<DaggerfallEnemy>(); e.LoadID = state.Patrol[i] = DaggerfallUnity.NextUID;
                }
            }
            int n = 0;
            foreach (var e in GetComponentsInChildren<DaggerfallEnemy>(true).Where(x => state.Patrol.Contains(x.LoadID) && x.GetComponent<FortSoldier>() == null))
            {
                var soldier = e.gameObject.AddComponent<FortSoldier>(); soldier.Init(e.transform.position); Patrols.Add(soldier);
                e.gameObject.AddComponent<FortPatrol>().Init(this, soldier, path, n++ % 2 == 0 ? 0 : path.Length - 1);
            }
        }
    }

    // Walks a patrol soldier along its fort-local path, out and back. Fresh world points every couple of seconds (the streaming
    // world recentres); none while it is fighting.
    public class FortPatrol : MonoBehaviour
    {
        FortLevel level; FortSoldier soldier; Vector3[] path; int at, step = 1; float refresh, calm;
        EnemySenses senses;
        public int Leg { get { return at; } }
        public FortPatrol Init(FortLevel fort, FortSoldier walker, Vector3[] points, int start)
        {
            level = fort; soldier = walker; path = points; at = start; step = start == 0 ? 1 : -1; senses = GetComponent<EnemySenses>(); return this;
        }
        void Update()
        {
            if (level == null || soldier == null || Time.deltaTime <= 0) return;
            var body = GetComponent<DaggerfallEntityBehaviour>(); if (body == null || body.Entity == null || body.Entity.CurrentHealth <= 0) return;
            var target = senses.Target;
            if (soldier.Hostile || target != null && target != GameManager.Instance.PlayerEntityBehaviour && target.Entity != null && target.Entity.CurrentHealth > 0)
            { soldier.Route.Clear(); calm = 5; return; }   // a fight first
            if ((calm -= Time.deltaTime) > 0) return;
            Vector3 goal = level.transform.TransformPoint(path[at]);
            Vector3 to = goal - transform.position; to.y = 0;
            if (to.magnitude < 1.2f)
            {
                if (at + step < 0 || at + step >= path.Length) step = -step;
                at += step; soldier.Route.Clear(); return;
            }
            if ((refresh -= Time.deltaTime) <= 0 || soldier.Route.Count == 0)
            {
                // A route slip turns the body off; across open country it must not stay off (it would float over dips).
                refresh = 2; soldier.Route.Clear(); soldier.Route.Enqueue(goal); GetComponent<CharacterController>().enabled = true;
            }
        }
    }
}
