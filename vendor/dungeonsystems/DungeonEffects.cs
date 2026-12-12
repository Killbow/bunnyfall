using System;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Entity;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Transient swept projectile (turret darts, quake debris). Not saved: a load clears projectiles in flight.
    public class DungeonProjectile : MonoBehaviour
    {
        public Vector3 Velocity;
        public bool Landed { get; private set; }
        public bool AlignToVelocity; // bolts point along their flight
        public bool StrikesTargets; // 0.9.15 (owner): ballista bolts set off attack triggers (hanging logs, powder kegs) they hit
        public DaggerfallEntityBehaviour Source { get; private set; }
        public event Action<DaggerfallEntityBehaviour> HitActor;
        float gravity, radius, life, linger; int damage; Transform ignore;
        internal void Configure(Vector3 velocity, float gravityAcceleration, float sweepRadius, int amount, float seconds, float restSeconds, Transform ignored, DaggerfallEntityBehaviour source = null)
        {
            Source = source; Velocity = velocity; gravity = gravityAcceleration; radius = sweepRadius; damage = amount; life = seconds; linger = restSeconds; ignore = ignored;
        }
        void Update()
        {
            if (GameManager.IsGamePaused || (SaveLoadManager.Instance != null && SaveLoadManager.Instance.LoadInProgress)) return;
            Step(Time.deltaTime);
        }
        public void Step(float seconds)
        {
            if (Landed) { linger -= seconds; if (linger <= 0) Destroy(gameObject); return; }
            life -= seconds; if (life <= 0) { Destroy(gameObject); return; }
            Velocity += Vector3.down * gravity * seconds;
            Vector3 delta = Velocity * seconds; float distance = delta.magnitude;
            if (distance <= 0) return;
            RaycastHit nearest = new RaycastHit(); bool found = false;
            foreach (var hit in Physics.SphereCastAll(transform.position, radius, delta / distance, distance, ~0, QueryTriggerInteraction.Ignore))
            {
                if (ignore != null && hit.collider.transform.IsChildOf(ignore)) continue;
                if (Source != null && hit.collider.transform.IsChildOf(Source.transform)) continue;
                if (!found || hit.distance < nearest.distance) { nearest = hit; found = true; }
            }
            if (AlignToVelocity) transform.rotation = Quaternion.LookRotation(delta);
            if (!found) { transform.position += delta; return; }
            var actor = nearest.collider.GetComponentInParent<DaggerfallEntityBehaviour>();
            if (actor != null)
            {
                if (damage > 0) Damage(actor, damage);
                if (Source != null && actor.Entity != null) actor.HandleAttackFromSource(Source); // aggro and kill credit go to the shooter
                if (HitActor != null) HitActor(actor);
                Destroy(gameObject); return;
            }
            transform.position += delta / distance * nearest.distance;
            var relay = StrikesTargets ? nearest.collider.GetComponent<DungeonAttackRelay>() : null;
            if (relay != null) relay.Struck();
            if (linger > 0) Landed = true; else Destroy(gameObject);
        }
        internal static void Damage(DaggerfallEntityBehaviour actor, int amount)
        {
            if (actor.Entity == null || actor.Entity.CurrentHealth <= 0) return;
            var player = actor.Entity as PlayerEntity; if (player != null && player.GodMode) return;
            actor.Entity.DecreaseHealth(amount);
        }
        internal static Material DefaultMaterial(Color colour)
        {
            var shader = Shader.Find("Daggerfall/Default") ?? Shader.Find("Standard");
            var material = new Material(shader); material.color = colour; return material;
        }
        internal static GameObject Visual(GameObject template, PrimitiveType shape, Vector3 scale, Material material)
        {
            GameObject go;
            if (template != null) go = Instantiate(template);
            else { go = GameObject.CreatePrimitive(shape); go.transform.localScale = scale; go.GetComponent<Renderer>().sharedMaterial = material; }
            foreach (var c in go.GetComponentsInChildren<Collider>()) { c.enabled = false; Destroy(c); } // the sweep does collision
            return go;
        }
    }

    // Duke's skill shooter: Fire() along this transform's forward, or FireAt/FireAtPlayer. A consumer trigger calls it.
    public class DungeonTurret : MonoBehaviour
    {
        public event Action<DungeonProjectile> Fired;
        int damage; float speed, range; GameObject template; Material material;
        public void Configure(int projectileDamage, float metresPerSecond, float maxRange, GameObject projectileTemplate = null)
        {
            if (projectileDamage <= 0 || !DungeonMotion.Finite(metresPerSecond) || metresPerSecond <= 0 || !DungeonMotion.Finite(maxRange) || maxRange <= 0)
                throw new ArgumentException("A turret needs positive damage, speed and range.");
            damage = projectileDamage; speed = metresPerSecond; range = maxRange; template = projectileTemplate;
        }
        public DungeonProjectile Fire() { return Launch(transform.forward); }
        public DungeonProjectile FireAt(Vector3 point) { return Launch(point - transform.position); }
        public DungeonProjectile FireAtPlayer() { return FireAt(GameManager.Instance.PlayerController.bounds.center); }
        DungeonProjectile Launch(Vector3 direction)
        {
            if (speed <= 0) throw new InvalidOperationException("Configure the turret before firing.");
            if (direction.sqrMagnitude < 0.0001f) return null;
            if (template == null && material == null) material = DungeonProjectile.DefaultMaterial(new Color(0.25f, 0.2f, 0.12f));
            var go = DungeonProjectile.Visual(template, PrimitiveType.Sphere, Vector3.one * 0.15f, material);
            go.name = "turret projectile"; go.transform.SetPositionAndRotation(transform.position, Quaternion.LookRotation(direction));
            var projectile = go.AddComponent<DungeonProjectile>();
            projectile.Configure(direction.normalized * speed, 0, 0.08f, damage, range / speed, 0, transform);
            if (Fired != null) Fired(projectile);
            return projectile;
        }
        void OnDestroy() { if (material != null) Destroy(material); }
    }

    // Earthquake: camera tremble while active plus debris falling from the top of a box centred on this transform.
    public class DungeonQuake : MonoBehaviour
    {
        public bool Active { get { return remaining > 0; } }
        public event Action<DungeonProjectile> DebrisSpawned;
        Vector3 area; int damage; float rate, degrees, remaining, spawn; Material material, owned;
        Transform shaken; Quaternion applied, rest; bool shaking;
        public void Configure(Vector3 areaSize, int debrisDamage, float debrisPerSecond, Material debrisMaterial = null)
        {
            if (!DungeonMotion.Finite(areaSize.x) || !DungeonMotion.Finite(areaSize.y) || !DungeonMotion.Finite(areaSize.z) || areaSize.x <= 0 || areaSize.y <= 0 || areaSize.z <= 0 ||
                debrisDamage < 0 || !DungeonMotion.Finite(debrisPerSecond) || debrisPerSecond < 0)
                throw new ArgumentException("A quake needs a positive area and non-negative debris damage and rate.");
            area = areaSize; damage = debrisDamage; rate = debrisPerSecond; material = debrisMaterial;
        }
        public void Begin(float seconds, float shakeDegrees)
        {
            if (!DungeonMotion.Finite(seconds) || seconds <= 0 || !DungeonMotion.Finite(shakeDegrees) || shakeDegrees < 0 || shakeDegrees > 10)
                throw new ArgumentException("A quake needs positive seconds and 0-10 degrees of shake.");
            remaining = Mathf.Max(remaining, seconds); degrees = shakeDegrees;
        }
        public void Stop() { remaining = 0; spawn = 0; Restore(); }
        void Update()
        {
            if (!Active || GameManager.IsGamePaused || (SaveLoadManager.Instance != null && SaveLoadManager.Instance.LoadInProgress)) return;
            Advance(Time.deltaTime);
        }
        public void Advance(float seconds)
        {
            if (!Active) return;
            remaining = Mathf.Max(0, remaining - seconds);
            spawn += rate * seconds;
            for (; spawn >= 1; spawn--) SpawnDebris();
            if (!Active) spawn = 0;
        }
        public DungeonProjectile SpawnDebris()
        {
            if (material == null) material = owned = DungeonProjectile.DefaultMaterial(new Color(0.45f, 0.42f, 0.38f));
            var go = DungeonProjectile.Visual(null, PrimitiveType.Cube, Vector3.one * UnityEngine.Random.Range(0.15f, 0.35f), material);
            go.name = "quake debris";
            go.transform.position = transform.TransformPoint(new Vector3(UnityEngine.Random.Range(-0.5f, 0.5f) * area.x, area.y / 2, UnityEngine.Random.Range(-0.5f, 0.5f) * area.z));
            go.transform.rotation = UnityEngine.Random.rotation;
            var debris = go.AddComponent<DungeonProjectile>();
            debris.Configure(Vector3.zero, 9.8f, 0.12f, damage, 6, 3, null); // the room may parent the quake, so ignore nothing
            if (DebrisSpawned != null) DebrisSpawned(debris);
            return debris;
        }
        // Mouse look rewrites the camera each frame; undo our own offset only if nothing else moved it since.
        void LateUpdate()
        {
            Restore();
            if (!Active || degrees <= 0 || GameManager.IsGamePaused || !GameManager.HasInstance || GameManager.Instance.MainCamera == null) return;
            shaken = GameManager.Instance.MainCamera.transform; rest = shaken.localRotation;
            applied = rest * Quaternion.Euler(UnityEngine.Random.Range(-degrees, degrees), 0, UnityEngine.Random.Range(-degrees, degrees));
            shaken.localRotation = applied; shaking = true;
        }
        void Restore() { if (shaking && shaken != null && shaken.localRotation == applied) shaken.localRotation = rest; shaking = false; }
        void OnDisable() { Restore(); }
        void OnDestroy() { Restore(); if (owned != null) Destroy(owned); }
    }
}
