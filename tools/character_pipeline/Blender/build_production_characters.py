# Blender 4.x - production conversion pipeline for the supplied modular GLTF characters.
# Run from Blender: blender --background --python build_production_characters.py -- --input <gltf-folder> --output <fbx-folder>
# This script creates a real armature, joins body/clothing meshes, auto-weights the unified mesh,
# adds facial shape keys, and creates starter actions. Review weights and topology before shipping.

import bpy, os, sys, math
from mathutils import Vector

def arg_after(flag, default):
    argv=sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []
    return argv[argv.index(flag)+1] if flag in argv else default

INPUT=arg_after("--input", os.path.abspath("../Source_Project/School_Characters_Unity/Assets/Characters"))
OUTPUT=arg_after("--output", os.path.abspath("../Exports"))
os.makedirs(OUTPUT,exist_ok=True)

def clear_scene():
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)

def create_armature(name, height):
    # Coordinates are normalized to a 1.7m character, front is -Y, +Z is up.
    s=height/1.7
    specs=[
      ("root",(0,0,0),(0,0,0),None),
      ("pelvis",(0,0,.88*s),(0,0,1.00*s),"root"),
      ("spine",(0,0,1.00*s),(0,0,1.22*s),"pelvis"),
      ("chest",(0,0,1.22*s),(0,0,1.39*s),"spine"),
      ("neck",(0,0,1.39*s),(0,0,1.49*s),"chest"),
      ("head",(0,0,1.49*s),(0,0,1.68*s),"neck"),
      ("jaw",(0,-.015*s,1.52*s),(0,-.055*s,1.46*s),"head"),
      ("shoulder.L",(-.19*s,0,1.34*s),(-.34*s,0,1.32*s),"chest"),
      ("upper_arm.L",(-.34*s,0,1.32*s),(-.48*s,0,1.08*s),"shoulder.L"),
      ("forearm.L",(-.48*s,0,1.08*s),(-.50*s,0,.88*s),"upper_arm.L"),
      ("hand.L",(-.50*s,0,.88*s),(-.50*s,0,.79*s),"forearm.L"),
      ("shoulder.R",(.19*s,0,1.34*s),(.34*s,0,1.32*s),"chest"),
      ("upper_arm.R",(.34*s,0,1.32*s),(.48*s,0,1.08*s),"shoulder.R"),
      ("forearm.R",(.48*s,0,1.08*s),(.50*s,0,.88*s),"upper_arm.R"),
      ("hand.R",(.50*s,0,.88*s),(.50*s,0,.79*s),"forearm.R"),
      ("thigh.L",(-.105*s,0,.91*s),(-.12*s,0,.51*s),"pelvis"),
      ("shin.L",(-.12*s,0,.51*s),(-.12*s,0,.10*s),"thigh.L"),
      ("foot.L",(-.12*s,0,.10*s),(-.12*s,-.13*s,.06*s),"shin.L"),
      ("thigh.R",(.105*s,0,.91*s),(.12*s,0,.51*s),"pelvis"),
      ("shin.R",(.12*s,0,.51*s),(.12*s,0,.10*s),"thigh.R"),
      ("foot.R",(.12*s,0,.10*s),(.12*s,-.13*s,.06*s),"shin.R"),
    ]
    data=bpy.data.armatures.new(name+"_Rig")
    rig=bpy.data.objects.new(name+"_Rig",data); bpy.context.collection.objects.link(rig)
    bpy.context.view_layer.objects.active=rig; rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bones={}
    for n,h,t,parent in specs:
        b=data.edit_bones.new(n); b.head=Vector(h); b.tail=Vector(t); bones[n]=b
        if parent: b.parent=bones[parent]
        if parent and n.endswith((".L",".R")): b.use_connect=False
    bpy.ops.object.mode_set(mode='OBJECT'); rig.select_set(False)
    return rig

def make_shape_keys(obj):
    obj.shape_key_add(name="Basis")
    # Localized facial deformation using head-region vertices. The source meshes are joined,
    # so the face region is selected by normalized upper-body bounds.
    verts=obj.data.vertices
    zs=[v.co.z for v in verts]; zmin,zmax=min(zs),max(zs)
    head=[v.index for v in verts if v.co.z>zmin+(zmax-zmin)*.86]
    def morph(name, fn):
        key=obj.shape_key_add(name=name)
        for i in head: key.data[i].co += fn(obj.data.vertices[i].co.copy())
    morph("Smile",lambda p: Vector((0,-.008, .006 if p.x>=0 else .006)))
    morph("Blink",lambda p: Vector((0,0,-.004)))
    morph("Talk_A",lambda p: Vector((0,-.012,-.012)))
    morph("Talk_O",lambda p: Vector((0,-.009,0.004)))

def create_actions(rig):
    # Starter animation actions. Production motion capture/polish is expected after generation.
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.mode_set(mode='POSE')
    def action(name, keys):
        bpy.ops.object.mode_set(mode='OBJECT')
        bpy.ops.object.select_all(action='DESELECT'); rig.select_set(True); bpy.context.view_layer.objects.active=rig
        bpy.ops.object.mode_set(mode='POSE')
        for frame, values in keys:
            for bone_name, rot in values.items():
                pb=rig.pose.bones.get(bone_name)
                if pb:
                    pb.rotation_mode='XYZ'; pb.rotation_euler=rot
                    pb.keyframe_insert(data_path="rotation_euler",frame=frame)
        act=rig.animation_data.action
        if act: act.name=name
        bpy.ops.object.mode_set(mode='OBJECT')
    action("Idle_Breath",[(1,{"chest":(0,0,0)}),(24,{"chest":(.025,0,0)}),(48,{"chest":(0,0,0)})])
    action("Walk_Cycle",[(1,{"thigh.L":(.45,0,0),"thigh.R":(-.45,0,0),"upper_arm.L":(-.3,0,0),"upper_arm.R":(.3,0,0)}),(13,{"thigh.L":(-.45,0,0),"thigh.R":(.45,0,0),"upper_arm.L":(.3,0,0),"upper_arm.R":(-.3,0,0)}),(25,{"thigh.L":(.45,0,0),"thigh.R":(-.45,0,0),"upper_arm.L":(-.3,0,0),"upper_arm.R":(.3,0,0)})])
    action("Run_Cycle",[(1,{"thigh.L":(.85,0,0),"thigh.R":(-.85,0,0),"upper_arm.L":(-.7,0,0),"upper_arm.R":(.7,0,0)}),(8,{"thigh.L":(-.85,0,0),"thigh.R":(.85,0,0),"upper_arm.L":(.7,0,0),"upper_arm.R":(-.7,0,0)}),(16,{"thigh.L":(.85,0,0),"thigh.R":(-.85,0,0),"upper_arm.L":(-.7,0,0),"upper_arm.R":(.7,0,0)})])
    action("Talk_Gesture",[(1,{"upper_arm.R":(-.15,0,.1)}),(12,{"upper_arm.R":(-.7,0,.18),"forearm.R":(-.5,0,0)}),(24,{"upper_arm.R":(-.15,0,.1)})])

def process(path):
    clear_scene()
    bpy.ops.import_scene.gltf(filepath=path)
    meshes=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    if not meshes: return
    # Keep original transforms, join into one skinned character mesh; material slots are preserved.
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes: o.select_set(True)
    bpy.context.view_layer.objects.active=meshes[0]
    bpy.ops.object.join()
    body=bpy.context.object
    body.name=os.path.splitext(os.path.basename(path))[0]+"_UnifiedMesh"
    # Apply transforms before armature binding.
    bpy.ops.object.transform_apply(location=False,rotation=True,scale=True)
    z=[(body.matrix_world @ v.co).z for v in body.data.vertices]
    height=max(z)-min(z)
    rig=create_armature(body.name,height)
    # Blender automatic weights; inspect shoulder, hip, skirt and sleeve transitions manually.
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    bpy.ops.object.parent_set(type='ARMATURE_AUTO')
    make_shape_keys(body)
    create_actions(rig)
    # Export skinned FBX with armature, mesh and animation takes.
    bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); rig.select_set(True)
    bpy.context.view_layer.objects.active=rig
    out=os.path.join(OUTPUT,body.name.replace("_UnifiedMesh","")+"_Production.fbx")
    bpy.ops.export_scene.fbx(filepath=out,use_selection=True,object_types={'ARMATURE','MESH'},
      add_leaf_bones=False, bake_anim=True, bake_anim_use_all_actions=True,
      mesh_smooth_type='FACE', path_mode='AUTO')
    print("EXPORTED",out)

for f in os.listdir(INPUT):
    if f.lower().endswith(".gltf"):
        try: process(os.path.join(INPUT,f))
        except Exception as e: print("FAILED",f,repr(e))
