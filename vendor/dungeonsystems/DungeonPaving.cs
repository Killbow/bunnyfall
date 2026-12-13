using System;
using System.Collections.Generic;
using System.Linq;
using UnityEngine;

namespace DungeonSystems
{
    public static class DungeonPaving
    {
        // shortcut: flat, axis-aligned paving; use authored curved meshes when a site needs smooth curves or slopes.
        // Join rectangular straight/corner/junction pieces, then cut floors out before emitting any faces.
        // The caller owns the returned mesh and supplies its material, collider and lifetime.
        public static Mesh Build(Rect[] pieces, Rect[] cutouts, float top, float thickness, Vector2 tileSize)
        {
            if(pieces==null || cutouts==null || pieces.Length==0 || pieces.Length+cutouts.Length>64 ||
                !Finite(top) || !Finite(thickness) || thickness<=0 || !Finite(top-thickness) ||
                !Finite(tileSize.x) || !Finite(tileSize.y) || tileSize.x<=0 || tileSize.y<=0)
                throw new ArgumentException("Paving needs 1..64 finite rectangles, positive thickness and texture size.");
            var all=pieces.Concat(cutouts).ToArray();
            if(all.Any(r=>!Finite(r.xMin) || !Finite(r.xMax) || !Finite(r.yMin) || !Finite(r.yMax) || r.width<=0 || r.height<=0))
                throw new ArgumentException("Paving rectangles must have finite, positive extents.");
            var xs=all.SelectMany(r=>new[]{r.xMin,r.xMax}).Distinct().OrderBy(x=>x).ToArray();
            var zs=all.SelectMany(r=>new[]{r.yMin,r.yMax}).Distinct().OrderBy(z=>z).ToArray();
            var filled=new bool[xs.Length-1,zs.Length-1];
            for(int x=0;x<xs.Length-1;x++)for(int z=0;z<zs.Length-1;z++)
            {
                var p=new Vector2(xs[x]+(xs[x+1]-xs[x])/2,zs[z]+(zs[z+1]-zs[z])/2);
                filled[x,z]=pieces.Any(r=>r.Contains(p)) && !cutouts.Any(r=>r.Contains(p));
            }
            var vertices=new List<Vector3>();var uv=new List<Vector2>();var triangles=new List<int>();
            Action<Vector3,Vector3,Vector3,Vector3,bool> face=(a,b,c,d,horizontal)=>
            {
                int i=vertices.Count;vertices.AddRange(new[]{a,b,c,d});
                if(horizontal)foreach(var p in new[]{a,b,c,d})uv.Add(new Vector2(p.x/tileSize.x,p.z/tileSize.y));
                else
                {
                    float length=Vector3.Distance(a,b)/tileSize.x;
                    uv.AddRange(new[]{Vector2.zero,new Vector2(length,0),new Vector2(length,thickness/tileSize.y),new Vector2(0,thickness/tileSize.y)});
                }
                triangles.AddRange(new[]{i,i+1,i+2,i,i+2,i+3});
            };
            for(int x=0;x<xs.Length-1;x++)for(int z=0;z<zs.Length-1;z++)if(filled[x,z])
            {
                var a=new Vector3(xs[x],top,zs[z]);var b=new Vector3(xs[x],top,zs[z+1]);
                var c=new Vector3(xs[x+1],top,zs[z+1]);var d=new Vector3(xs[x+1],top,zs[z]);
                face(a,b,c,d,true);
                Vector3 down=Vector3.down*thickness;
                // Clockwise seen from outside, so every exposed edge shows its solid side (inward winding was culled away).
                if(x==0 || !filled[x-1,z])face(a+down,b+down,b,a,false);
                if(z==zs.Length-2 || !filled[x,z+1])face(b+down,c+down,c,b,false);
                if(x==xs.Length-2 || !filled[x+1,z])face(c+down,d+down,d,c,false);
                if(z==0 || !filled[x,z-1])face(d+down,a+down,a,d,false);
            }
            var mesh=new Mesh();mesh.name="Joined paving";mesh.indexFormat=UnityEngine.Rendering.IndexFormat.UInt32;
            mesh.SetVertices(vertices);mesh.SetUVs(0,uv);mesh.SetTriangles(triangles,0);mesh.RecalculateNormals();mesh.RecalculateBounds();return mesh;
        }
        static bool Finite(float value) { return !float.IsNaN(value) && !float.IsInfinity(value); }
    }
}
