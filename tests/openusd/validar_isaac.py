#!/usr/bin/env python3
"""Comprueba un USD de Easy Twin sin guardar cambios. Usa archivos de confianza.

Con OpenUSD (paquete usd-core) basta para leer la escena y sus relaciones.
    python tests/openusd/validar_isaac.py examples/Nova_Cola_07.usdz --usd-only --factory

Para comprobar también la simulación usa el Python de Isaac Sim.
    python.bat tests/openusd/validar_isaac.py examples/robo.usdc --steps 10 --require-dynamic
    ./python.sh tests/openusd/validar_isaac.py EasyTwin.usda --factory --require-dynamic --steps 10

El JSON se escribe en stdout y los mensajes del motor van a stderr. El código
de salida es 0 si pasa, 1 si la escena no supera las comprobaciones, 2 para
entradas incorrectas, 3 si falta el entorno y 4 si falla el motor o se agota
el tiempo. Se inspeccionan la configuración y las muestras de posición de
los drives de giro y traslación. Contar pasos del motor no prueba que cada
articulación responda a un controlador ni que la dinámica sea estable.
Se cuentan los colisionadores con PhysicsCollisionAPI y collisionEnabled
activo en la escena compuesta. La prueba no verifica si PhysX puede procesar
las mallas.
Los cuerpos sin colisión o anidados sin reiniciar la transformación generan
avisos, salvo en la prueba de Nova Cola con --factory --require-dynamic.

Referencias oficiales
https://openusd.org/release/api/class_usd_stage.html
https://openusd.org/release/api/usd_physics_page_front.html
https://openusd.org/release/api/class_usd_physics_collision_a_p_i.html
https://openusd.org/release/api/class_usd_geom_xformable.html
https://openusd.org/release/api/class_usd_physics_revolute_joint.html
https://docs.isaacsim.omniverse.nvidia.com/latest/python_scripting/manual_standalone_python.html
https://docs.omniverse.nvidia.com/kit/docs/omni.usd/latest/omni.usd/omni.usd.UsdContext.html
https://docs.omniverse.nvidia.com/kit/docs/omni_physics/latest/dev_guide/rigid_bodies_articulations/articulations.html
https://docs.omniverse.nvidia.com/kit/docs/omni_physics/107.3/dev_guide/schemas/physxschema.html
https://docs.isaacsim.omniverse.nvidia.com/latest/py/source/extensions/isaacsim.core.simulation_manager/docs/api.html
https://docs.omniverse.nvidia.com/kit/docs/omni_physics/107.3/extensions/runtime/source/omni.physx/docs/api/python.html
"""

import argparse
from collections import Counter
import json
import math
from pathlib import Path
import subprocess
import sys
import tempfile


def attribute(prim, name, fallback=None):
    attr = prim.GetAttribute(name)
    value = attr.Get() if attr else None
    return fallback if value is None else value


def owning_body(path, bodies):
    """Un prim pertenece al cuerpo más próximo, incluido él mismo."""
    while path and path not in bodies:
        path = path.GetParentPath()
    return path


def inspect_body_hierarchy(stage, bodies, covered, issues):
    """Inspecciona los cuerpos activos sin imponer una convención de nombres."""
    missing = nested = 0
    for path, body in bodies.items():
        if not body["enabled"]:
            continue
        if path not in covered:
            missing += 1
            mode = "dinámico" if body["dynamic"] else "cinemático"
            issues.append(f"{path} es un cuerpo {mode} habilitado sin colisionador efectivo.")

        # El reinicio puede estar en el hijo o en un Xform intermedio.
        # El del propio padre no independiza a sus descendientes.
        prim = stage.GetPrimAtPath(path)
        while prim and not prim.IsPseudoRoot():
            if "!resetXformStack!" in attribute(prim, "xformOpOrder", ()):
                break
            prim = prim.GetParent()
            parent = prim.GetPath()
            if parent in bodies and bodies[parent]["enabled"]:
                nested += 1
                issues.append(f"{path} está anidado en el cuerpo rígido {parent} sin !resetXformStack!.")
                break
    return missing, nested


def inspect_surface_velocity(prim, bodies, covered, errors):
    """Lee los atributos USD aun cuando PhysxSchema no esté instalado."""
    path = prim.GetPath()
    kinematic = bodies.get(path, {}).get("kinematic", False)
    prefix = "physxSurfaceVelocity:surfaceVelocity"
    local = prim.GetAttribute(prefix + "LocalSpace")
    local_space = (local.Get() if local and str(local.GetTypeName()) == "bool"
                   and local.HasAuthoredValueOpinion() else None)
    velocity = prim.GetAttribute(prefix)
    times = velocity.GetTimeSamples() if velocity else []
    vector = velocity and str(velocity.GetTypeName()) == "vector3f" and velocity.HasAuthoredValueOpinion()
    default = velocity.Get() if vector else None
    finite = default is not None and all(map(math.isfinite, default))

    if errors is not None:
        if not kinematic or path not in covered:
            errors.append(f"{path} requiere un cuerpo cinemático habilitado con colisionador efectivo.")
        if local_space is not True or any(local.Get(t) is not True for t in local.GetTimeSamples()):
            errors.append(f"{path} requiere bool {prefix}LocalSpace = true.")
        # USD permite una serie temporal sin valor predeterminado.
        if not vector or (default is None and not times) or (default is not None and not finite):
            errors.append(f"{path} requiere vector3f {prefix} con valores finitos.")
        else:
            for time in times:
                value = velocity.Get(time)
                if value is None or not all(map(math.isfinite, value)):
                    errors.append(f"{path} tiene una muestra inválida de {prefix} en {time}.")
                    break
    return dict(path=str(path), kinematic=kinematic, collider=path in covered,
                localSpace=local_space, defaultVelocity=list(default) if finite else None,
                samples=len(times))


def endpoint(prim, side, bodies, errors):
    """Un extremo puede ser el mundo, un prim estático o un hijo del cuerpo."""
    name = "physics:body" + str(side)
    rel = prim.GetRelationship(name)
    targets = rel.GetForwardedTargets() if rel else []
    if not targets:
        return None, None
    path = targets[0]
    if len(targets) != 1 or not path.IsPrimPath() or not prim.GetStage().GetPrimAtPath(path):
        errors.append(f"{prim.GetPath()} {name} requiere un solo prim existente ({targets}).")
        return str(path), None
    return str(path), bodies.get(owning_body(path, bodies))


def inspect_joint(prim, bodies, errors, warnings):
    path = str(prim.GetPath())
    kind = prim.GetTypeName()
    a, body_a = endpoint(prim, 0, bodies, errors)
    b, body_b = endpoint(prim, 1, bodies, errors)
    if a == b or (body_a and body_a is body_b):
        errors.append(f"{path} necesita dos extremos distintos.")
    if not (body_a or body_b):
        errors.append(f"{path} no conecta ningún PhysicsRigidBodyAPI.")
    for i in (0, 1):
        pos = attribute(prim, f"physics:localPos{i}", ())
        rot = attribute(prim, f"physics:localRot{i}")
        if not all(map(math.isfinite, pos)) or (rot is not None and
                not math.isclose(rot.GetLength(), 1, abs_tol=1e-3)):
            errors.append(f"{path} tiene una posición o un cuaternión local inválido en {i}.")

    result = dict(path=path, type=kind, body0=a, body1=b,
                  enabled=attribute(prim, "physics:jointEnabled", True),
                  dynamicEndpoint=any(body and body["dynamic"] for body in (body_a, body_b)))
    if kind == "PhysicsFixedJoint":
        result["worldAnchor"] = (a is None) != (b is None)
    if kind in ("PhysicsRevoluteJoint", "PhysicsPrismaticJoint", "PhysicsSphericalJoint"):
        result["axis"] = attribute(prim, "physics:axis", "X")
        if result["axis"] not in ("X", "Y", "Z"):
            errors.append(f"{path} tiene un eje distinto de X, Y o Z.")
    if kind in ("PhysicsRevoluteJoint", "PhysicsPrismaticJoint"):
        angular = kind == "PhysicsRevoluteJoint"
        drive = "angular" if angular else "linear"
        low = attribute(prim, "physics:lowerLimit", -math.inf)
        high = attribute(prim, "physics:upperLimit", math.inf)
        if math.isnan(low) or math.isnan(high) or low == math.inf or high == -math.inf:
            errors.append(f"{path} tiene límites inválidos.")
        elif low >= high:
            # La especificación admite límites invertidos para bloquear un eje.
            warnings.append(f"{path} está bloqueado por los límites.")
        result.update(lowerLimit=low if math.isfinite(low) else None,
                      upperLimit=high if math.isfinite(high) else None,
                      unit="degrees" if angular else "stageUnits",
                      drive=f"PhysicsDriveAPI:{drive}" in prim.GetAppliedSchemas())
        if result["drive"]:
            prefix = f"drive:{drive}:physics:"
            target = prim.GetAttribute(prefix + "targetPosition")
            times = target.GetTimeSamples() if target else []
            result["targetSamples"] = len(times)
            for time in [None, *times]:
                if time is None:
                    value, lower, upper = attribute(prim, prefix + "targetPosition", 0), low, high
                else:
                    value = target.Get(time)
                    lower = prim.GetAttribute("physics:lowerLimit").Get(time)
                    upper = prim.GetAttribute("physics:upperLimit").Get(time)
                if value is None or not math.isfinite(value):
                    errors.append(f"{path} tiene una consigna no finita.")
                    break
                if lower is not None and upper is not None and lower < upper and not lower <= value <= upper:
                    warnings.append(f"{path} tiene una consigna fuera de los límites en {time or 0}.")
                    break
            for key in ("stiffness", "damping"):
                value = attribute(prim, prefix + key, 0)
                if not math.isfinite(value) or value < 0:
                    errors.append(f"{path} tiene un valor inválido de {key}.")
    return result


def inspect_factory_arm(root, active, dynamic_bodies, require_dynamic, errors):
    """Cada brazo de Nova Cola tiene seis ejes consecutivos desde su base."""
    joints = [j for j in active if j["path"].startswith(root + "/")]
    axes = [j for j in joints if j["type"] == "PhysicsRevoluteJoint" and j["drive"]
            and j["lowerLimit"] is not None and j["upperLimit"] is not None
            and j["lowerLimit"] < j["upperLimit"]]
    if len(axes) < 6:
        errors.append(f"{root} tiene menos de seis ejes de giro activos con límites y drive.")
        return
    if not require_dynamic:
        return
    anchors = [j for j in joints if j.get("worldAnchor")]
    if len(anchors) != 1:
        errors.append(f"{root} requiere un PhysicsFixedJoint que ancle la base al mundo.")
        return
    base = anchors[0]["body1"] or anchors[0]["body0"]
    visited = set()
    link = base
    while link and link not in visited:
        if link not in dynamic_bodies or not link.startswith(root + "/"):
            errors.append(f"{root} requiere un cuerpo dinámico propio en {link}.")
            return
        visited.add(link)
        next_links = [other for j in axes for current, other in
                      ((j["body0"], j["body1"]), (j["body1"], j["body0"]))
                      if current == link and other not in visited]
        if len(next_links) != 1:
            break
        link = next_links[0]
    if len(visited) != len(axes) + 1:
        errors.append(f"{root} no forma una cadena continua de ejes desde {base}.")


def inspect_stage(Usd, stage, args, report):
    errors, warnings = report["errors"], report["warnings"]
    errors.extend(str(error) for error in stage.GetCompositionErrors())
    default = stage.GetDefaultPrim()
    if not default:
        warnings.append("Falta un defaultPrim válido para referenciar la escena.")
    metrics = dict(upAxis=stage.GetMetadata("upAxis") or "Y",
                   metersPerUnit=stage.GetMetadata("metersPerUnit"),
                   kilogramsPerUnit=stage.GetMetadata("kilogramsPerUnit"),
                   timeCodesPerSecond=stage.GetTimeCodesPerSecond())
    for name in ("upAxis", "metersPerUnit"):
        if not stage.HasAuthoredMetadata(name):
            warnings.append(f"Se utiliza el valor implícito de {name}.")
    if metrics["upAxis"] not in ("Y", "Z"):
        errors.append("El eje vertical debe ser Y o Z.")
    for key in ("metersPerUnit", "kilogramsPerUnit", "timeCodesPerSecond"):
        value = metrics[key]
        if value is None or not math.isfinite(value) or value <= 0:
            metrics[key] = None
            errors.append(f"{key} debe ser positivo y finito.")

    types, schemas, bodies = Counter(), Counter(), {}
    roots, joints, scenes, surfaces = [], [], [], []
    covered = set()
    active_colliders = 0
    unknown = set()
    for prim in Usd.PrimRange.Stage(stage, Usd.TraverseInstanceProxies()):
        path = prim.GetPath()
        kind = prim.GetTypeName()
        types[kind] += 1
        apis = prim.GetAppliedSchemas()
        schemas.update(apis)
        authored = prim.GetMetadata("apiSchemas")
        declared = set(authored.GetAppliedItems()) if authored else set()
        unknown.update(declared.difference(apis))
        if "PhysxSurfaceVelocityAPI" in declared or "PhysxSurfaceVelocityAPI" in apis:
            surfaces.append(prim)
        if kind == "PhysicsScene":
            scenes.append(str(path))
        if "PhysicsArticulationRootAPI" in apis:
            roots.append(str(path))
        if "PhysicsRigidBodyAPI" in apis:
            enabled = attribute(prim, "physics:rigidBodyEnabled", True)
            kinematic = attribute(prim, "physics:kinematicEnabled", False)
            bodies[path] = dict(enabled=enabled, dynamic=enabled and not kinematic,
                                kinematic=enabled and kinematic)
        if "PhysicsCollisionAPI" in apis and attribute(prim, "physics:collisionEnabled", True):
            active_colliders += 1
            # PrimRange visita primero a los padres. No acreditar al padre
            # los colisionadores de otro cuerpo, aunque éste esté desactivado.
            owner = owning_body(path, bodies)
            if owner:
                covered.add(owner)
        if kind.endswith("Joint") and kind.startswith(("Physics", "Physx")):
            joints.append(prim)
    if unknown:
        warnings.append("Esquemas sin registrar en este entorno: " + ", ".join(sorted(unknown)))
    if not types:
        errors.append("El stage no contiene prims activos definidos.")
    if not scenes:
        warnings.append("No se ha definido PhysicsScene.")
    if not roots or not joints:
        warnings.append("El archivo no contiene un robot articulado completo.")

    strict = args.factory and args.require_dynamic
    missing, nested = inspect_body_hierarchy(stage, bodies, covered, errors if strict else warnings)
    velocities = [inspect_surface_velocity(p, bodies, covered, errors if strict else None)
                  for p in surfaces]
    details = [inspect_joint(p, bodies, errors, warnings) for p in joints]
    active = [j for j in details if j["enabled"]]
    no_dynamic = sum(not j["dynamicEndpoint"] for j in active)
    if no_dynamic:
        target = errors if args.require_dynamic else warnings
        target.append(f"{no_dynamic} joints activos sin extremo dinámico. "
                      "La animación cinemática no garantiza que respondan a esfuerzos.")
    if args.require_dynamic and not (roots and active):
        errors.append("Se requiere una raíz de articulación y al menos un joint activo.")
    if args.factory:
        if not (scenes and schemas["PhysicsCollisionAPI"] and len(roots) >= 5):
            errors.append("Nova Cola requiere PhysicsScene, colisionadores y al menos cinco robots.")
        dynamic = {str(path) for path, body in bodies.items() if body["dynamic"]}
        for root in roots:
            inspect_factory_arm(root, active, dynamic, args.require_dynamic, errors)
    report.update(openusd=".".join(map(str, Usd.GetVersion())),
                  stage=dict(defaultPrim=str(default.GetPath()) if default else None,
                             prims=sum(types.values()), types=types, **metrics),
                  schemas=schemas, unknownSchemas=sorted(unknown),
                  physics=dict(scenes=scenes, articulationRoots=roots, rigidBodies=len(bodies),
                               dynamicBodies=sum(b["dynamic"] for b in bodies.values()),
                               kinematicBodies=sum(b["kinematic"] for b in bodies.values()),
                               colliders=schemas["PhysicsCollisionAPI"], activeColliders=active_colliders,
                               bodiesWithoutCollider=missing, nestedBodiesWithoutReset=nested,
                               surfaceVelocities=velocities, surfaceVelocityCount=len(velocities),
                               surfaceVelocitySamples=sum(s["samples"] for s in velocities),
                               joints=len(details),
                               activeJoints=len(active), withoutDynamicEndpoint=no_dynamic,
                               worldAnchors=sum(bool(j.get("worldAnchor")) for j in active),
                               targetSamples=sum(j.get("targetSamples", 0) for j in details),
                               jointTypes=Counter(j["type"] for j in details)),
                  joints=details)


def run_physics(app, report, requested):
    import omni.timeline

    runtime = report["isaac"]
    timeline = omni.timeline.get_timeline_interface()
    try:
        from isaacsim.core.simulation_manager import SimulationManager
        counter = SimulationManager.get_num_physics_steps
        if hasattr(SimulationManager, "get_active_physics_engine"):
            runtime["engine"] = SimulationManager.get_active_physics_engine()
    except (ImportError, AttributeError):
        # Versiones anteriores de Isaac Sim exponen el evento de PhysX directamente.
        import omni.physx
        count = 0

        def after_step(dt):
            nonlocal count
            if dt > 0:
                count += 1

        subscription = omni.physx.get_physx_interface().subscribe_physics_step_events(after_step)
        runtime["engine"] = "physx"

        def counter():
            return count

    baseline = counter()
    try:
        timeline.play()
        while runtime["steps"] < requested:
            if not app.is_running():
                raise RuntimeError("Isaac se ha cerrado antes de completar la simulación.")
            app.update()
            runtime["steps"] = int(counter() - baseline)
    finally:
        timeline.stop()
        app.update()


def validate(args, report):
    # Kit necesita arrancar antes de cualquier importación de omni o pxr.
    app = None
    try:
        if not args.usd_only:
            from isaacsim import SimulationApp
            app = SimulationApp({"headless": True, "disable_viewport_updates": True,
                                 "multi_gpu": False, "fast_shutdown": False})
            import omni.usd
        from pxr import Usd
        try:
            if app is not None:
                context = omni.usd.get_context()
                if not context.open_stage(args.file.as_posix()):
                    raise ValueError("Kit no pudo abrir el stage.")
                stage = context.get_stage()
                stage.GetRootLayer().SetPermissionToSave(False)
                stage.SetEditTarget(stage.GetSessionLayer())
                app.update()
                while hasattr(context, "get_stage_streaming_status") and context.get_stage_streaming_status():
                    app.update()
            else:
                stage = Usd.Stage.Open(str(args.file))
            inspect_stage(Usd, stage, args, report)
        except Exception as exc:
            report["errors"].append(f"Error al abrir o leer el stage: {exc}")
        if report["errors"]:
            return 1
        if app is not None:
            run_physics(app, report, args.steps)
        return 0
    except ImportError as exc:
        hint = ("Utiliza un Python con OpenUSD (pxr)." if args.usd_only else
                "Utiliza el Python de Isaac Sim o prueba --usd-only con OpenUSD.")
        report["errors"].append(f"{hint} {exc}")
        return 3
    finally:
        if app is not None:
            app.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("file", type=Path, help="Archivo USD, USDA, USDC o USDZ local")
    parser.add_argument("--usd-only", action="store_true", help="Leer con pxr sin arrancar Isaac Sim")
    parser.add_argument("--factory", action="store_true",
                        help="Exigir Nova Cola. Con --require-dynamic comprueba también bases "
                             "ancladas, colisiones y anidación de cuerpos rígidos.")
    parser.add_argument("--require-dynamic", action="store_true",
                        help="Exigir un robot y un extremo dinámico en cada joint activo")
    parser.add_argument("--steps", type=int, default=10, help="Mínimo de pasos físicos de Isaac (10)")
    parser.add_argument("--timeout", type=int, default=240, help="Tiempo máximo en segundos (240)")
    parser.add_argument("--_worker", type=Path, help=argparse.SUPPRESS)
    args = parser.parse_args()
    args.file = args.file.resolve()
    report = dict(file=args.file.name, mode="usd-only" if args.usd_only else "isaac",
                  isaac=None if args.usd_only else dict(requestedSteps=args.steps, steps=0),
                  errors=[], warnings=[])
    if args._worker:
        sys.argv = sys.argv[:1]  # Evitar que Kit interprete opciones del verificador.
        try:
            code = validate(args, report)
        except Exception as exc:
            report["errors"].append(f"{type(exc).__name__}: {exc}")
            code = 4
        with args._worker.open("x", encoding="utf-8") as output:
            json.dump(report, output, allow_nan=False)
        return code

    code = 2
    if args.steps < 1 or args.timeout < 1:
        report["errors"].append("--steps y --timeout deben ser positivos.")
    elif not args.file.is_file() or args.file.suffix.lower() not in (".usd", ".usda", ".usdc", ".usdz"):
        report["errors"].append("Se requiere un archivo local USD, USDA, USDC o USDZ existente.")
    else:
        # Aislar el registro nativo, los bloqueos y los fallos de arranque de Kit.
        with tempfile.TemporaryDirectory() as folder:
            result = Path(folder) / "report.json"
            cmd = [sys.executable, "-B", str(Path(__file__).resolve()), "--_worker", str(result),
                   *sys.argv[1:]]
            try:
                worker = subprocess.run(cmd, stdout=sys.stderr, timeout=args.timeout)
                if worker.returncode not in (0, 1, 3, 4) or not result.is_file():
                    raise RuntimeError(f"El proceso terminó sin informe (código {worker.returncode}).")
                report = json.loads(result.read_text(encoding="utf-8"))
                code = worker.returncode
            except subprocess.TimeoutExpired:
                code = 4
                report["errors"].append(f"Se superó el tiempo máximo de {args.timeout} segundos.")
            except (OSError, RuntimeError, ValueError) as exc:
                code = 4
                report["errors"].append(str(exc))
    report.update(ok=code == 0, exitCode=code)
    print(json.dumps(report, indent=2, allow_nan=False))
    return code


if __name__ == "__main__":
    sys.exit(main())
