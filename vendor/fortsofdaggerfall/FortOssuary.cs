using DaggerfallWorkshop;
using DaggerfallWorkshop.Game;
using DungeonSystems;
using UnityEngine;

namespace FortsOfDaggerfall
{
    public partial class FortLevel
    {
        internal DungeonCombination OssuaryMourners;
        internal DungeonMover OssuarySlab;
        internal Vector3? OssuaryTreasure;

        void BuildOssuary(Vector3 p)
        {
            Box("Ossuary foundation", p + Vector3.down * 0.12f, new Vector3(5.8f, 0.3f, 5.1f), 1);
            pavingCuts.Add(new Rect(p.x - 2.9f, p.z - 2.55f, 5.8f, 5.1f));
            Box("Ossuary rear wall", p + new Vector3(0, 1.45f, -2.35f), new Vector3(5.8f, 2.9f, 0.4f), 0);
            foreach (float side in new[] { -1f, 1f })
            {
                Box("Ossuary side wall", p + new Vector3(side * 2.7f, 1.45f, 0), new Vector3(0.4f, 2.9f, 4.7f), 0);
                Box("Ossuary door pier", p + new Vector3(side * 1.91f, 1.45f, 2.33f), new Vector3(1.58f, 2.9f, 0.44f), 0);
                PlaceFlat("Ossuary burial niche", 206, 29, p + new Vector3(side * 1.75f, 0.05f, -1.45f), transform);
            }
            Box("Ossuary roof", p + Vector3.up * 2.94f, new Vector3(6.05f, 0.25f, 5.28f), 1);
            Box("Ossuary ridge", p + Vector3.up * 3.12f, new Vector3(5.5f, 0.16f, 3.65f), 1);
            Box("Ossuary lintel", p + new Vector3(0, 2.65f, 2.32f), new Vector3(2.25f, 0.5f, 0.52f), 1);
            var pivot = MovingPart("Ossuary sliding slab", p + new Vector3(0, 1.19f, 2.33f));
            Box("Carved tomb slab", Vector3.zero, new Vector3(2.23f, 2.37f, 0.29f), 6, pivot);
            var closed = pivot.localPosition;
            OssuarySlab = Session.AddMover("ossuary-slab", 0, 2.45f, 1.15f, 0, false,
                value => pivot.localPosition = closed + Vector3.down * value);
            MotionSound(pivot, OssuarySlab, 2.45f, SoundClips.ActivateGrind, SoundClips.ActivateGrind);

            var statues = new Transform[3];
            for (int i = 0; i < statues.Length; i++)
            {
                var at = p + new Vector3((i - 1) * 1.9f, 0, i == 1 ? 4.2f : 3.6f);
                Box("Mourner plinth", at + Vector3.up * 0.14f, new Vector3(0.91f, 0.28f, 0.87f), 1);
                var mourner = MovingPart("Stone mourner " + (i + 1), at);
                var hit = mourner.gameObject.AddComponent<BoxCollider>();
                hit.center = Vector3.up * 1.05f;
                hit.size = new Vector3(0.72f, 1.52f, 0.64f);
                Box("Mourner robe", Vector3.up * 0.79f, new Vector3(0.57f, 1.02f, 0.5f), 6, mourner).GetComponent<Collider>().enabled = false;
                Box("Mourner hood", Vector3.up * 1.52f, new Vector3(0.43f, 0.45f, 0.42f), 1, mourner).GetComponent<Collider>().enabled = false;
                Box("Mourner face", new Vector3(0, 1.48f, 0.23f), new Vector3(0.23f, 0.26f, 0.11f), 6, mourner).GetComponent<Collider>().enabled = false;
                Box("Mourner folded hands", new Vector3(0, 0.97f, 0.29f), new Vector3(0.43f, 0.17f, 0.14f), 1, mourner).GetComponent<Collider>().enabled = false;
                statues[i] = mourner;
            }
            OssuaryMourners = Session.AddStatuePuzzle("ossuary-mourners", statues, 4, new[] { 2, 2, 2 }, () =>
            {
                OssuarySlab.OpenPermanently();
                DaggerfallUI.AddHUDText("The tomb slab sinks into the earth.");
            }, new[] { 0, 1, 3 });
            var inscription = Box("Ossuary inscription", p + new Vector3(1.65f, 1.33f, 2.58f), new Vector3(0.85f, 0.46f, 0.12f), 6);
            Session.AddTrigger(inscription, "ossuary-inscription", false, () =>
                Note(new[] { "THE THREE MOURNERS", "Turn each mourner to face the tomb. Only then may the dead receive the living." }));
            OssuaryTreasure = p + new Vector3(0, 0.04f, -1.15f);
        }
    }
}
