using System;
using System.Collections.Generic;
using UnityEngine;
using DaggerfallWorkshop.Game;
using DaggerfallWorkshop.Game.Serialization;

namespace DungeonSystems
{
    // Translation or yaw: the native ground motor carries the player; registered actors use collision Move.
    // shortcut: rigid box groups, one straight move or one yaw arc; paths/meshes need their own fixtures.
    [DefaultExecutionOrder(-100)]
    public class DungeonPlatform : MonoBehaviour
    {
        public string Id { get; private set; }
        public DungeonMotion Motion { get; private set; }
        Transform group;
        Vector3 origin, offset, axis;
        Quaternion turnOrigin;
        float yaw;
        // Farthest corner travel between yaw overlap checks; obstacles thinner than this can be skipped.
        const float MaxTurnSweep = 0.05f;
        BoxCollider[] shapes;
        readonly List<CharacterController> actors = new List<CharacterController>();
        readonly List<CharacterController> supported = new List<CharacterController>();

        internal void Configure(string id, Transform geometry, Vector3 displacement, float speed, DungeonRecord record)
        {
            Validate(geometry, displacement, speed);
            Id = id; group = geometry; origin = group.localPosition;
            offset = group.parent == null ? displacement : group.parent.InverseTransformVector(displacement);
            CollectShapes();
            Motion = new DungeonMotion(0, displacement.magnitude, speed, 0, false, record.Motion);
            record.Motion = Motion.State; ApplyPose();
        }
        internal void ConfigureYaw(string id, Transform geometry, float degrees, float speed, DungeonRecord record)
        {
            ValidateYaw(geometry, degrees, speed);
            Id = id; group = geometry; origin = group.localPosition; offset = Vector3.zero; yaw = degrees;
            turnOrigin = group.localRotation;
            axis = group.parent == null ? Vector3.up : group.parent.InverseTransformDirection(Vector3.up).normalized;
            CollectShapes();
            Motion = new DungeonMotion(0, Mathf.Abs(degrees), speed, 0, false, record.Motion);
            record.Motion = Motion.State; ApplyPose();
        }
        void CollectShapes()
        {
            var boxes = new List<BoxCollider>();
            foreach (var collider in group.GetComponentsInChildren<Collider>(true)) if (!collider.isTrigger) boxes.Add((BoxCollider)collider);
            shapes = boxes.ToArray();
        }
        internal static void Validate(Transform geometry, Vector3 displacement, float speed)
        {
            if (geometry == null || !Finite(displacement) || !Finite(geometry.localPosition) ||
                !DungeonMotion.Finite(displacement.magnitude) || displacement.magnitude < 0.001f || !DungeonMotion.Finite(speed) || speed <= 0)
                throw new ArgumentException("A platform needs geometry, finite nonzero travel and positive finite speed.");
            ValidateBoxes(geometry);
        }
        internal static void ValidateYaw(Transform geometry, float degrees, float speed)
        {
            if (geometry == null || !Finite(geometry.localPosition) || !DungeonMotion.Finite(degrees) || Mathf.Abs(degrees) < 0.01f ||
                Mathf.Abs(degrees) > 360 || !DungeonMotion.Finite(speed) || speed <= 0)
                throw new ArgumentException("A rotating platform needs geometry, a finite turn of 0.01-360 degrees and positive finite speed.");
            ValidateBoxes(geometry);
        }
        static void ValidateBoxes(Transform geometry)
        {
            int count = 0;
            foreach (var collider in geometry.GetComponentsInChildren<Collider>(true))
            {
                if (collider.isTrigger) continue;
                var box = collider as BoxCollider;
                if (box == null || box.attachedRigidbody != null || !Finite(box.size) || !Finite(box.center) ||
                    !Finite(box.transform.lossyScale) || Mathf.Min(box.size.x,box.size.y,box.size.z) <= 0 ||
                    Mathf.Min(box.transform.lossyScale.x,box.transform.lossyScale.y,box.transform.lossyScale.z) <= 0)
                    throw new ArgumentException("Platform collision requires positive-scale boxes without rigidbodies.");
                count++;
            }
            if (count == 0) throw new ArgumentException("A platform needs solid box collision.");
        }
        static bool Finite(Vector3 value) { return DungeonMotion.Finite(value.x) && DungeonMotion.Finite(value.y) && DungeonMotion.Finite(value.z); }
        bool Owns(Collider collider) { return collider.transform == group || collider.transform.IsChildOf(group); }
        internal void Restore(DungeonRecord record)
        {
            Motion.Restore(record.Motion); record.Motion = Motion.State;
            if (GameManager.HasInstance)
            {
                var ground = GameManager.Instance.PlayerObject.GetComponent<PlayerGroundMotor>();
                if (ground.ActivePlatform != null && (ground.ActivePlatform == group || ground.ActivePlatform.IsChildOf(group))) ground.ClearActivePlatform();
            }
            ApplyPose();
        }
        void ApplyPose()
        {
            if (!Motion.State.Moving && Mathf.Abs(Motion.State.Value - Motion.State.Target) < 0.0001f) Motion.State.Value = Motion.State.Target;
            if (yaw == 0) group.localPosition = origin + offset * (Motion.State.Value / Motion.End);
            else group.localRotation = Quaternion.AngleAxis(Mathf.Sign(yaw) * Motion.State.Value, axis) * turnOrigin;
            Physics.SyncTransforms();
        }
        public void AddRider(CharacterController actor)
        {
            if (actor == null || actor.GetComponent<PlayerMotor>() != null || actor.transform == group || actor.transform.IsChildOf(group))
                throw new ArgumentException("Register independent actor controllers only; the player already has native platform riding.");
            if ((actor.transform.lossyScale - Vector3.one).sqrMagnitude > 0.000001f || Vector3.Dot(actor.transform.up, Vector3.up) < 0.999f)
                throw new ArgumentException("Rider controllers must be upright and have unit world scale.");
            if (!actors.Contains(actor)) actors.Add(actor);
        }
        public void RemoveRider(CharacterController actor) { actors.Remove(actor); }
        public void Stop() { Motion.MoveTo(Motion.State.Value, Motion.State.MoveSpeed > 0 ? Motion.State.MoveSpeed : Motion.Speed); }
        void FixedUpdate()
        {
            if (Motion != null && !GameManager.IsGamePaused &&
                (SaveLoadManager.Instance == null || !SaveLoadManager.Instance.LoadInProgress)) Advance(Time.fixedDeltaTime);
        }
        bool Supported(CharacterController body)
        {
            if (body == null || !body.enabled || !body.gameObject.activeInHierarchy) return false;
            RaycastHit nearest = new RaycastHit(); float distance = float.PositiveInfinity;
            Vector3 foot = body.bounds.center - Vector3.up * (body.bounds.extents.y - body.radius - 0.1f);
            foreach (var hit in Physics.SphereCastAll(foot, body.radius * 0.9f, Vector3.down, 0.25f, ~0, QueryTriggerInteraction.Ignore))
            {
                if (hit.collider == body || hit.transform.IsChildOf(body.transform) || hit.distance >= distance) continue;
                nearest = hit; distance = hit.distance;
            }
            return nearest.collider != null && Owns(nearest.collider) && nearest.normal.y > 0.5f;
        }
        bool Obstacle(Collider other, Collider source)
        {
            if (other == source || Owns(other) || Physics.GetIgnoreLayerCollision(source.gameObject.layer, other.gameObject.layer) || Physics.GetIgnoreCollision(source, other)) return false;
            if (!(source is CharacterController)) foreach (var rider in supported)
                if (other == rider || other.transform.IsChildOf(rider.transform)) return false;
            return true;
        }
        bool Blocked(Vector3 delta)
        {
            float distance = delta.magnitude; Vector3 direction = delta / distance;
            foreach (var box in shapes)
            {
                if (box == null || !box.enabled || !box.gameObject.activeInHierarchy) continue;
                Vector3 half = Vector3.Scale(box.size, box.transform.lossyScale) * 0.5f;
                // Keep a small clearance so touching surfaces do not count as initial overlaps on a parallel sweep.
                half -= Vector3.Min(Vector3.one * 0.005f, half * 0.1f);
                foreach (var hit in Physics.BoxCastAll(box.transform.TransformPoint(box.center), half, direction, box.transform.rotation,
                    distance + 0.01f, ~0, QueryTriggerInteraction.Ignore))
                    if (Obstacle(hit.collider, box)) return true;
            }
            foreach (var rider in supported)
            {
                var bounds = rider.bounds; float radius = Mathf.Max(0.001f, rider.radius - 0.01f);
                Vector3 end = Vector3.up * Mathf.Max(0, bounds.extents.y - rider.radius);
                foreach (var hit in Physics.CapsuleCastAll(bounds.center - end, bounds.center + end, radius, direction,
                    distance + rider.skinWidth, ~0, QueryTriggerInteraction.Ignore))
                    if (Obstacle(hit.collider, rider)) return true;
            }
            return false;
        }
        public void Advance(float seconds)
        {
            if (!DungeonMotion.Finite(seconds) || seconds < 0) throw new ArgumentException("Invalid platform delta time.");
            if (Motion == null) throw new InvalidOperationException("Configure the platform before advancing it.");
            if (group == null || !Motion.State.Moving || seconds == 0) return;
            float next = Mathf.MoveTowards(Motion.State.Value, Motion.State.Target,
                (Motion.State.MoveSpeed > 0 ? Motion.State.MoveSpeed : Motion.Speed) * seconds);
            if (yaw != 0) { Turn(seconds, next); return; }
            Vector3 local = origin + offset * (next / Motion.End);
            Vector3 target = group.parent == null ? local : group.parent.TransformPoint(local);
            Vector3 delta = target - group.position;
            if (delta.sqrMagnitude < 0.00000001f) { Motion.Step(seconds); ApplyPose(); return; }
            var player = GatherRiders();
            if (Blocked(delta)) return;
            Motion.Step(seconds); ApplyPose();
            foreach (var actor in supported) if (actor != player) actor.Move(delta);
        }
        CharacterController GatherRiders()
        {
            Physics.SyncTransforms(); supported.Clear(); actors.RemoveAll(actor => actor == null);
            foreach (var actor in actors) if (Supported(actor)) supported.Add(actor);
            CharacterController player = null;
            if (GameManager.HasInstance)
            {
                var gm = GameManager.Instance; player = gm.PlayerObject.GetComponent<CharacterController>();
                if (!gm.AcrobatMotor.Jumping && Supported(player)) supported.Add(player);
            }
            return player;
        }
        void Turn(float seconds, float next)
        {
            float turn = Mathf.Sign(yaw) * (next - Motion.State.Value);
            if (Mathf.Abs(turn) < 0.00001f) { Motion.Step(seconds); ApplyPose(); return; }
            var player = GatherRiders();
            if (TurnBlocked(turn)) return;
            Vector3 pivot = group.position; Quaternion q = Quaternion.AngleAxis(turn, Vector3.up);
            Motion.Step(seconds); ApplyPose();
            foreach (var actor in supported)
            {
                if (actor == player) continue;
                Vector3 arm = actor.transform.position - pivot; arm.y = 0;
                actor.Move(q * arm - arm); actor.transform.rotation = q * actor.transform.rotation;
            }
            // Native adhesion orbits the player's position, but mouse look owns body yaw: turn the view there.
            if (player != null && supported.Contains(player))
            {
                var look = GameManager.Instance.PlayerMouseLook;
                if (look != null) look.SetFacing(look.Yaw + turn, look.Pitch);
            }
        }
        bool TurnBlocked(float turn)
        {
            Vector3 pivot = group.position; float reach = 0;
            foreach (var box in shapes)
            {
                if (box == null) continue;
                Vector3 half = box.size * 0.5f;
                for (int c = 0; c < 8; c++)
                {
                    var sign = new Vector3((c & 1) == 0 ? -1 : 1, (c & 2) == 0 ? -1 : 1, (c & 4) == 0 ? -1 : 1);
                    Vector3 corner = box.transform.TransformPoint(box.center + Vector3.Scale(half, sign)) - pivot;
                    corner.y = 0; reach = Mathf.Max(reach, corner.magnitude);
                }
            }
            foreach (var rider in supported) { Vector3 arm = rider.bounds.center - pivot; arm.y = 0; reach = Mathf.Max(reach, arm.magnitude + rider.radius); }
            int steps = Mathf.Max(1, Mathf.CeilToInt(Mathf.Abs(turn) * Mathf.Deg2Rad * reach / MaxTurnSweep));
            for (int i = 1; i <= steps; i++)
            {
                Quaternion q = Quaternion.AngleAxis(turn * i / steps, Vector3.up);
                foreach (var box in shapes)
                {
                    if (box == null || !box.enabled || !box.gameObject.activeInHierarchy) continue;
                    Vector3 half = Vector3.Scale(box.size, box.transform.lossyScale) * 0.5f;
                    // Same clearance as translation, so touching surfaces are not initial overlaps.
                    half -= Vector3.Min(Vector3.one * 0.005f, half * 0.1f);
                    Vector3 center = pivot + q * (box.transform.TransformPoint(box.center) - pivot);
                    foreach (var other in Physics.OverlapBox(center, half, q * box.transform.rotation, ~0, QueryTriggerInteraction.Ignore))
                        if (Obstacle(other, box)) return true;
                }
                foreach (var rider in supported)
                {
                    var bounds = rider.bounds; float radius = Mathf.Max(0.001f, rider.radius - 0.01f);
                    Vector3 end = Vector3.up * Mathf.Max(0, bounds.extents.y - rider.radius);
                    Vector3 center = pivot + q * (bounds.center - pivot);
                    foreach (var other in Physics.OverlapCapsule(center - end, center + end, radius, ~0, QueryTriggerInteraction.Ignore))
                        if (Obstacle(other, rider)) return true;
                }
            }
            return false;
        }
    }
}
