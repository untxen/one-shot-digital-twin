# One Shot Digital Twin

**Easy Twin** is a browser-based 3D editor for OpenUSD. Explore a running bottling plant, build a scene from scratch or teach a robot to inspect and pick a part. You can try the editor, physics and visual workflows without installing software or creating an account.

[Start from scratch](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en) · [Explore Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1&lang=en) · [Try a robot workflow](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en) · [Learn to program](https://untxen.github.io/one-shot-digital-twin/?guide=programming&lang=en) · [Check system requirements](#setup)

[![Open Easy Twin](assets/branding/open-easy-twin.svg)](https://untxen.github.io/one-shot-digital-twin/?lang=en)

### Build a simulation one object at a time

[Start with an empty scene in English](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en) · [Open a blank scene in Spanish](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=es) · [Add objects to Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&lang=en) · [Step-by-step guide in Spanish](docs/LEEME.md#crear-una-simulación-desde-cero)

Choose **+ Add** in the scene tree or right-click a group. **Ball** adds a single deformable sphere. Set its starting height under **Transform → Position → Z**, then click **Simulate physics**. Watch it fall, compress on contact and bounce. **Stop** restores the starting pose so you can change the height and try again.

| Add an object | Edit the ball in Nova Cola |
|---|---|
| [![Objects available in a new scene](examples/author-empty.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en) | [![A loose ball in the plant with its physics properties](examples/author-factory.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&lang=en) |

Under **Properties → Physics → Behavior**, choose **Rigid**, **Soft**, **Water**, **Smoke** or **Particles**. To connect two parts, select the first and **Ctrl+click** or **⌘+click** the second. **Create joint** fills in bodies A and B. Choose a fixed, revolute, prismatic or spherical joint.

For a soft object, stiffness controls how far the surface compresses. Damping controls how quickly the vibration dies away. Restitution controls the rebound. Rapier uses the resting collision shape and the surface responds to contact impulses. Try the same drop twice, changing only one setting.

| Select two parts | Set the anchor and limits |
|---|---|
| ![Actions for two selected objects](examples/author-pair.jpg) | ![Joint type, bodies, anchor and limits](examples/author-joint.jpg) |

Select a robot and open **Robot workflow**. Choose **New blank workflow** or start from **Open AI workflow**. **Link** saves the workflow with that robot. Further edits update the linked copy automatically. Use **Step** to inspect each result and **Save** to download the scene with its program.

[![Articulated arm with an inspection workflow, camera and image analysis](examples/author-arm.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en)

In the [slow-motion collision test](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=all&slow=1&lang=en), three MiR robots hit walls of cartons. All **36 cartons** can deform. Compare peak compression and the number of fallen cartons in each lane. Click a wall for a closer look. The circular arrow resets the test and clears the creases.

[![Impact deformation in walls of 1, 5 and 35 kg cartons](examples/author-impact.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=all&slow=1&lang=en)

### [R03 · Physical AI on Line 07](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0&lang=en)

Open R03 from the link above. On Windows, [install the local engine and register the connector](tools/physical-ai/README.md) once. Then click **Connect GPU** in the bottom bar. If your browser or Windows asks for permission, approve only the Easy Twin R03 connection you just requested. Click **Run**. After setup you can run the demo from GitHub Pages without opening a terminal or a local editor.

The FANUC robot photographs a carton on conveyor CV-03. Cosmos Reason2 2B locates the carton, simulated depth reveals its angle and cuRobo plans the motion of all six axes. Both run locally on your NVIDIA GPU without a Codex account or credits. Set the carton angle to **+18°** or **−18°**. The yellow line shows the plan and the turquoise line traces the tool's actual path.

[![R03 plans a grasp on a rotated carton](examples/r03-local.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0&lang=en)

Open **Line 07** to edit the workflow, **Robot** to step through it or **Monitor** to see the camera feed over the scene. After the robot places the carton, **Resume line** returns control to the factory.

To try this in your own scene, choose **Add → FANUC · AI**. Easy Twin looks for space near the center of the view and inserts a station with a camera, conveyor, carton and pallet. [Try the station beside the sample arm](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0&lang=en). Select the station and open **Physics → Physical AI → Workflow** to edit its program. The planner considers the station's predefined obstacles. Use this setup for simulation only.

In **Workflow**, choose **Run one step** to inspect the camera image. Advance to the analysis step to see the prompt, model, reply and elapsed time. The left arrow returns to the image without moving the robot again.

[![Cosmos vision result for a FANUC station added in the editor](examples/r03-analisis.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0&lang=en)

Built on NVIDIA Cosmos.

### [Physical AI · Camera and robot](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en)

Choose **Add → Panda**, select **50 mixed parts** and click **Add Panda**. The robot and workflow open in the editor. In [Mixed 50](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en), the wrist camera photographs a pile of parts. The first task is to pick the blue frame closest to the center of the image.

[![Wrist camera image, prompt and detected blue frame in the editor](examples/physical-ai.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en)

Click **Run one step** until you reach **Panda · Plan motion**. Check the planned path and gripper angle before picking. Use the arrows in **Results** to compare the photo and reply, or click the eye on any completed node. Select the Panda, click **Shuffle parts** in **Properties** and try the same program with a different layout.

| [**By color**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=color&lang=en) | [**By shape**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&lang=en) |
| --- | --- |
| [![Panda identifies both blue cubes in the photo](examples/physical-ai-color.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=color&lang=en) | [![Planned path to a ring among twenty parts of the same color](examples/physical-ai-formas.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&lang=en) |
| Find the two blue cubes among five and pick the one on the left. | Identify rings among twenty same-colored parts, then change the prompt to look for crosses. |

By default, the Panda analyzes pixels in your browser without an account. To use your own Codex account, set `engine` to `codex` in **Panda · Analyze with AI**, apply the change and click **Connect Codex**. This sends the photo and prompt to Codex using your account. [Set up the Windows connector once](docs/CODEX-WEB.md).

To analyze any view, open **Workflows → … → Camera and vision**. Choose Cosmos on your GPU or Codex in the analysis node. Click the eye to see the prompt, Markdown reply, model and analysis time in milliseconds. Use a node's output variable in the next step to act on the reply. The [editor guide](docs/LEEME.md#cámara-y-visión) includes an example.

[Watch the Codex test](examples/physical-ai-mixed-50.mp4) · [Physical AI guide](docs/PHYSICAL-AI.md) · [Open Mixed 50 in English](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en)

### [Robot end effector catalog](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog&lang=en)

Select a robot and choose **Properties → End effector → Change**. Opening the catalog queries **SimReady Central**. Search by name or filter by publisher, then choose **Mount tool**. Refresh to look for newly published grippers without leaving the scene. The project saves the revision you chose.

[![SimReady Central end effector catalog with the Robotiq 2F-140 selected](examples/herramientas-robot.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog&lang=en)

The viewer loads the **original USD at its physical size**. The details link to the source and package. You can mount a new tool on the flange and orient its tip. Before picking, the Panda checks for a compatible controller, enough jaw travel and contact with the part.

**Try automatic recognition.** Open [Panda with Franka Hand](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&detail=1&tool=simready:auto:0:frankarobotics/simready-assets/89b84c2e10b49f2ed5b056e08164ece2cfe0fb94/franka_hand/simready_usd/franka_hand.usda&lang=en) and click **Run**. The editor downloads the publisher's gripper, identifies the two opposing prismatic joints in the USD and checks their travel. You can also try **OnRobot 2FG7** in the shape tray. That gripper cannot close far enough to hold the 17 mm parts in the mixed tray.

[![Panda uses the detected Franka Hand joints to pick up a frame](examples/franka-hand.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&detail=1&tool=simready:auto:0:frankarobotics/simready-assets/89b84c2e10b49f2ed5b056e08164ece2cfe0fb94/franka_hand/simready_usd/franka_hand.usda&lang=en)

| [**Robotiq 2F-85 · Pick**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=2f-85&detail=1&lang=en) | [**OnRobot RG2 · Mount from SimReady Central**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog&lang=en) |
| --- | --- |
| [![Panda lifting a frame with a Robotiq 2F-85](examples/robotiq-2f-85.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=2f-85&detail=1&lang=en) | [![OnRobot RG2 from the catalog mounted on the Panda wrist](examples/onrobot-rg2.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog&lang=en) |

| [**Flexible gripper**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&tool=flex&detail=1&lang=en) | [**Robotiq Hand-E**](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=hand-e&detail=1&lang=en) |
| --- | --- |
| [![Flexible fingers closed around a ring](examples/pinza-flexible.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&tool=flex&detail=1&lang=en) | [![NVIDIA SimReady Hand-E lifting a frame](examples/robotiq-hand-e.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=hand-e&detail=1&lang=en) |
| Easy Twin's flexible fingers follow the part's outline as they close. | The [original NVIDIA package](assets/nvidia/NOTICE.md#efectores-finales-de-simready-central) has a 50 mm opening. Use a 2F gripper for the 54 mm cubes. |

Click **Run** and use **Follow gripper** to switch between the full scene and a close-up. The Panda also supports a parallel gripper and twin suction cups. R03 can use four or six cups. To automate a tool change, insert **Panda · Change tool** before the camera step. See the [simulation limits](docs/LEEME.md#herramientas-del-robot).

### [Soft bodies](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball&lang=en)

| [**Carton stack**](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=stack&lang=en) | [**Vibration mounts**](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=isolation&lang=en) |
| --- | --- |
| [![Bottom carton deformation with two load curves](examples/apilado-cajas.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=stack&lang=en) | [![Motor on four mounts with two vibration curves](examples/amortiguadores.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=isolation&lang=en) |
| Click **Stack**. Compare three and four 10 kg cartons and measure permanent set in the bottom carton. | Click **Start**. At 630 rpm, pin the curve and change the stiffness of each mount from 80 to 20 kN/m. The viewer exaggerates displacement by 20×. The chart uses actual units. |

To add a complete test to an open installation, choose **Add → Complete experiments → Carton stack** or **Vibration mounts**. Click **Pin curve** before changing a parameter. Export the results as CSV or read them in **Workflows → … → Soft body test**.

Try the [deformable ball](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball&lang=en) or [rubber bumper](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=bumper&lang=en) test. To add either test to an open scene, choose **Add → Complete experiments**. In **Physics → Soft bodies**, adjust the drop height, falling mass, stiffness and damping. Click **Drop** and turn on **Strain**.

[![Impact test with a deformable body and its response curve](examples/cuerpos-blandos.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball&lang=en)

Click **Pin curve**, change the material and compare compression, contact force or dissipated energy. Scrub through the three-second test, export the data as CSV or [automate the test in Workflows](docs/LEEME.md#cuerpos-blandos). The model uses axial impact on a local plane. Material values are illustrative.

When you reopen the USD, Easy Twin rebuilds the tests and robot stations from saved markers and settings. Other viewers need to understand these custom attributes to recreate them.

### Draw and preview a robot path

| [Articulated arm](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=1&play=0&lang=en) | [R03 in Nova Cola](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=1&play=0&lang=en) |
| --- | --- |
| [![Five editable waypoints on a spline in the main editor](examples/robot-path.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=1&play=0&lang=en) | [![R03 with a path from the conveyor toward the pallet](examples/robot-path-r03.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=1&play=0&lang=en) |

[Start with a blank path](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&play=0&lang=en) or select an arm in your own scene. Choose **Path** on the toolbar, **Robots → Robot path** or **Robot path** in Properties.

1. Choose **Draw**. Click points on the **XY**, **XZ** or **YZ** plane at the specified offset. Choose **Surface** to pick points on visible geometry. Orbit by dragging the background.
2. Drag a marker in the current plane. Hold **Shift** while dragging to move along the perpendicular axis. You can also type world XYZ coordinates in metres, insert a point, reorder the list or use **Ctrl+Z**.
3. Select a waypoint. Enable **Tool orientation** and set **Roll** (X), **Pitch** (Y) and **Yaw** (Z) in degrees relative to the starting tool pose, about world axes. Use **Apply to all** to hold one orientation or clear the checkbox to leave a point free. The Panda simulation supports yaw only. Under **Jog joints and record TCP**, move a joint and click **Record TCP** to capture both position and orientation.
4. Choose **Linear** or **Spline** and set the speed in m/s. Press **▶** or drag the time slider. The white ring follows the tool center point (TCP). The tool takes the shortest rotation between specified orientations at up to 90°/s at normal speed. Use two points at the same XYZ with different angles for a turn in place.
5. Click **Check path**. The editor checks the approach and the motion between waypoints, including reach, self-collisions and obstacles. It stops at the first problem and selects the next waypoint for editing. In the [blocked example](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=blocked&play=0&lang=en), the gripper strikes a post between P03 and P04. Raise **P04 → Z** to **2.55 m** and check again.
6. Click **Save path** to keep one path per robot. Save the scene to persist positions and orientations relative to the robot in USD. **Save and open workflow** also opens a **Follow robot path** node. Use **Step** to inspect the result or **Run** to play the workflow. If a workflow is already linked, this shortcut opens a preview and preserves the existing graph. To use the path in that graph, open **Edit workflow → + Node → Follow robot path**.

| [Find the collision](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=blocked&play=0&lang=en) | [Run the path on R03](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=1&play=0&lang=en) |
| --- | --- |
| ![Gripper contacting the post between two waypoints](examples/robot-path-blocked.jpg) | ![Follow robot path node with timing and TCP errors on R03](examples/path-workflow-r03.jpg) |

The node reads the robot’s latest saved path and checks it again before moving. A collision, a joint jump or a target error over 1 mm or 1° blocks playback. Adjust the node’s speed factor from 0.1× to 4×. The result shows travel, timing, samples, maximum errors and the final TCP pose. Preview restores the original pose on exit. The workflow leaves the arm at its destination.

**Simulation limits.** Checks sample the paused scene at intervals of up to 10 mm of tool travel or 1.5° of tool rotation, with extra samples for large joint changes. They use visible rigid meshes and exclude adjacent links, cables, skinned and instanced meshes. Thin contacts between samples and moving obstacles can be missed. These checks cannot certify a real robot motion.

### Review a collision-free detour

| [Sample arm with a post](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=path&example=blocked&play=0&lang=en) | [R03 in Nova Cola with a post](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=path&example=blocked&play=0&lang=en) |
| --- | --- |
| ![Sample arm with the original path in orange and the proposed detour in turquoise](examples/replan-gpu-arm.jpg) | ![A cuRobo detour for the R03 suction head with distance, duration and mesh checks](examples/replan-gpu-factory.jpg) |

1. Both examples stop at a collision between P03 and P04. In your own scene, click **Check path**. If **Follow robot path** stopped at an obstacle, click **Review collision** in the workflow.
2. Choose **cuRobo · GPU** and click **Replan**. On GitHub Pages, allow the [local GPU connector](docs/CODEX-WEB.md#english) when prompted. Select **Auto replan** to request a proposal whenever the check finds a collision. **Browser** runs a separate, limited search on the device without the connector.
3. Compare the dashed orange original and the turquoise proposal. The red ring marks the original problem. Scrub or play the new motion and compare distance, duration and TCP error. **Reject** keeps the original. **Accept proposal** inserts editable waypoints while preserving your taught poses. Undo is available.
4. Choose **Save path** or **Save and open workflow**. The workflow checks the saved path again before playback. No proposal is applied or run automatically.

cuRobo runs locally on the sample arm and the calibrated FANUC R03 with its standard tool and no payload. It plans between joint configurations around the obstruction using up to 64 nearby boxes. The editor converts those samples to tool poses and checks the whole route against the paused scene before offering it. A blocked mandatory waypoint must be moved. These simulations do not send motion commands to hardware.

### Ambient occlusion

Look under the pallets and between the cartons. Both images show the same frame and camera in Nova Cola.

| [AO off](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&ao=0&lang=en) | [AO on](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&ao=1&lang=en) |
| --- | --- |
| [![Pallets and cartons without ambient occlusion](examples/ao-loads-off.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&ao=0&lang=en) | [![Contact shadows under the pallets and along carton seams](examples/ao-loads-on.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&ao=1&lang=en) |

Open **AO** next to **RT** in any scene. **Strength** controls how dark the shadows get. **Contact radius** sets how far nearby surfaces can cast them. **Reset** restores the defaults of 100% and 35 cm. The editor remembers your settings in this browser.

The viewport uses visible depth, so objects outside the frame cannot cast these contact shadows. CPU image renders trace short rays into the scene. The GPU path tracer calculates indirect light directly. Wireframe mode and robot sensor images stay unchanged.

### Snap a lid to a tube

[![A moving lid, a hollow tube and a preview of the fit](examples/snap-objects.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=snap&lang=en)

[Try the lid and tube](https://untxen.github.io/one-shot-digital-twin/?demo=snap&lang=en) or add them to your current scene with **Objects → Lid and tube**. The orange outline marks selected parts. Click **Snap** or press **Shift+S**. Select the moving part A, then the target B, in the viewport or the scene tree.

Choose **Bottom center** for the lid and **Top center** for the tube. For a different fit, click a circular face and select the center, one of the four rim points or the point on the rim closest to your click. **Opposite face** reaches the hidden underside. **Align faces** rotates the part so the normals oppose each other. Check the cyan preview and click **Apply snap**. Use **Esc** to cancel or **Ctrl+Z** to undo.

**Keep attached** makes part A follow part B. For a movable physical connection use **Create joint**. The existing **S** shortcut still toggles movement increments. Large meshes support a smaller selection of contact points.

### Explore the editor

[**Quick guide**](https://untxen.github.io/one-shot-digital-twin/?guide=1&lang=en) · [Gallery](https://untxen.github.io/one-shot-digital-twin/?gallery=1&lang=en) · [Walk mode](https://untxen.github.io/one-shot-digital-twin/?walk=1&lang=en) · [Line tour](https://untxen.github.io/one-shot-digital-twin/?demo=factory&tour=1&lang=en) · [CPU mode](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu&lang=en) · [Download the current project ZIP](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip) · [Factory USDZ](examples/Nova_Cola_07.usdz) · [User guide in Spanish](docs/LEEME.md)

The ZIP contains the latest version of the `main` branch at download time. The historical **v1.0.0** release preserves the first published version. Use the live site or the current ZIP for the features described here.

The editor opens in English. Use the footer selector to remember a different language. **All tools** or **Ctrl+K** searches across scene creation, physics, robotics, programming, plant connections, experiments and learning resources. Try searching for `function block`, `joint` or `Cosmos`.

[![All tools grouped by task in the editor](examples/workspace-tools.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en)

The **Quick guide** introduces the editor in 38 steps on your first visit. Jump to a topic or reopen it from **Help → Quick guide**.

Click **Demos** next to **Factory** in the top bar and search by name or topic, such as `R02`. The **Safety** category groups reviews, findings and robot reach envelopes. Choose **Safety review** on the workspace toolbar to [locate a finding on the palletizer](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2&lang=en) and download a preliminary report.

[![Easy Twin showing the Nova Cola bottling line, scene tree and properties panel](examples/planta.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1&lang=en)

[Water and curtain](#water-and-curtain) · [Factory](#nova-cola-factory) · [3D editor](#3d-editor) · [Robot reach](#robot-reach) · [Operators](#operators-in-the-factory) · [Copilot](#signals-copilot-and-mcp) · [EPLAN](#electrical-wiring) · [Safety](#safety-review) · [FMI models](#fmi-models) · [Programming and signals](#programming-and-signals) · [Setup](#setup) · [Repository map](#repository-map)

## Water and curtain

### A mobile robot carrying 62 liters of water

[![Water sloshing in the 62 L tank as the MiR brakes](examples/tanque-mir.gif)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&lang=en)

[Watch the MiR turn at quarter speed](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&detail=1&slow=1&lang=en). Press **Space** to pause and toggle **Refraction** in the panel. Set the frame to `87` to recreate both screenshots from the same camera. Compare the background lines visible through the water.

| [Refraction off](examples/agua-base.jpg) | [Refraction on](examples/agua-refraccion.jpg) |
| --- | --- |
| ![Tank during a turn with straight background lines](examples/agua-base.jpg) | ![The same wave refracting the background](examples/agua-refraccion.jpg) |

Watch the waves reflect from the tank walls as the robot accelerates, turns and brakes. Compare the surface with the orange 62 L mark. The capillary thermometer shows a fixed **20 °C** reference. The demo holds the volume constant and does not model temperature changes or draining through the bottom valve.

**Detail** zooms in on wave crests, foam, droplets and bubbles. **MiR** returns to the vehicle view. [Refraction](docs/LEEME.md#refracci%C3%B3n-del-agua) requires WebGL 2 with **RT** off.

### Water in PET bottles

[Open the filler at quarter speed](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1&lang=en). Pause at frame 24 and toggle **Refraction**. Look through the filled part of the bottles at the background, then look for bubbles under each nozzle.

[![Waves, bubbles and refraction in three PET bottles at the filler](examples/llenado-optica.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1&lang=en)

### Driving through a strip curtain

[Watch the contact at quarter speed](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain&slow=1&lang=en). The vehicle and its load push the PVC strips aside. The panel counts the strips in contact and reports peak deflection.

| [Before contact · frame 79](examples/cortina-antes.jpg) | [Five strips in contact · frame 94](examples/cortina.jpg) |
| --- | --- |
| ![MiR approaching the nine strips before contact](examples/cortina-antes.jpg) | ![Five strips deflected by the load with 49.8 cm peak displacement](examples/cortina.jpg) |

Peak deflection reaches **49.8 cm** in the second screenshot. Choose **Material…**, switch to **Fabric** and click **Apply and test** to compare how quickly the curtain recovers.

<details>
<summary><strong>Compare materials and automate the test</strong></summary>

| [MiR driving through PVC](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=curtain&lang=en) | [PVC and fabric settings](docs/LEEME.md#cortina-de-tiras) |
| --- | --- |
| ![Flexible strips wrapping around the load](examples/PVC.png) | ![Curtain material and response settings](examples/tela.jpg) |

Use **Physics → Curtain material…** to adjust thickness, stiffness, elasticity, damping, opacity and color. The model applies to the factory curtain. The strips react to the vehicle as it follows its programmed route.

Try `/factory.curtain {"material":"fabric","play":true}` in **Copilot**. The [curtain workflow](docs/LINEA.md#ensayo-de-la-cortina) measures deflection and converts it to centimeters.

</details>

## Nova Cola factory

| [Pallets and cartons at shipping](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=loads&play=0&lang=en) | [Bottles at the outfeed](https://untxen.github.io/one-shot-digital-twin/?demo=factory&detailView=bottles&play=0&lang=en) |
| --- | --- |
| ![Shipping pallets with different angles and one top carton projecting toward the aisle](examples/shipping-loads.jpg) | ![Individual bottle orientations and varying gaps before pickup](examples/pet-outfeed.jpg) |

The plant gives 36 pallets, 159 cartons and 48 bottles individual placements that repeat on each run. Look for the top carton that projects over the aisle. Its center stays above the supporting carton. Press **Space** in the outfeed view to follow the labels and spacing as bottles move. Guides center the bottles at processing stations. Robot transfer points, R03 clearance obstacles and the impact test layouts retain their calibrated positions.

During each **50-second simulation cycle**, four FANUC M-710iC/50E robots and one Addverb Syncro10 cobot coordinate 30 axes. Three MiR 100 robots travel through the plant. Production follows programmed routes. Rapier calculates contact between loose loads.

[Tour the running line](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=1&lang=en) or choose from **45 cameras** below the viewport. Drag the background to orbit. The [web gallery](https://untxen.github.io/one-shot-digital-twin/?gallery=1&lang=en) contains 76 demos. This page includes 119 screenshots and an animated GIF, with links to the views and guides.

The factory starts at **0.45×** speed. Open the **fps** menu on the timeline and choose 0.25×, 0.45×, 1× or 2×. The **¼×** button in a process panel slows the current speed by another factor of four. **Impact** has its own speed control.

The **FPS** counter next to **WebGL** or **CPU** shows how many frames the viewport renders each second. It displays a dash when idle. You can set the timeline frame rate independently.

**Simulate** starts Nova Cola with Rapier physics. Choose **Axis control** to pause the cycle at the current frame and move a robot's joints directly or through inverse kinematics. **Resume line** returns to the programmed path at that frame. **Stop** ends the simulation. See [controls and commands](docs/LEEME.md#simular-en-nova-cola).

| [Start the factory with Simulate](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&lang=en) | [Move a robot and resume the line](docs/LEEME.md#simular-en-nova-cola) |
| --- | --- |
| ![Running bottling line with the Axis control button](examples/simular.jpg) | ![Robot controls and Resume line in the factory](examples/control-ejes.jpg) |

**Record the 3D viewport.** Open [the recording panel](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&record=1&lang=en) or click **Record** next to **Simulate**. Choose an available format and 24, 30 or 60 fps. Click **Start recording**, then start the line when ready. The video contains only the 3D canvas, with no audio or editor panels.

[![Video recording panel with format and frame rate controls](examples/grabar.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&play=0&record=1&lang=en)

[Watch a recording made in Easy Twin](examples/Nova-Cola-recorrido.mp4). This 24-second MP4 at 1600 × 806 covers the filler, mobile tank, CNC and palletizer.

Use **Pause recording** and **Resume recording** to skip a section. **Finish and download** saves an MP4 or WebM depending on your browser. Open **Record → View last video** to review it. You can also [control recording from Copilot or MCP](docs/LEEME.md#visor-y-animaci%C3%B3n).

| [Walk through the plant](https://untxen.github.io/one-shot-digital-twin/?walk=1&lang=en) | [Invite someone](https://untxen.github.io/one-shot-digital-twin/?share=1&lang=en) |
| --- | --- |
| ![View from the pedestrian walkway inside the plant](examples/paseo.jpg) | ![Two visitors exploring the factory in first person](examples/visita.jpg) |

**Walk and look around.** Click the viewport or choose **Capture mouse** to look around without dragging. **W** moves forward, **S** moves back and **A** and **D** move sideways. Hold **Shift** to run or press **M** for the map. Adjust sensitivity from **0.25×** to **3×** using **−** and **+** or the mouse wheel during capture. If the browser blocks capture, move the cursor to an edge to turn. Turning stops when the cursor moves back inside or the window loses focus. You can also drag with a mouse or finger.

**Use the controls while walking.** Click the scene again, press **Tab** or **Esc**, or right-click to release the pointer. The bottom bar offers **V · Copilot** on a [solo walk](docs/PASEO.md), **T · Chat** in a shared room and **L · Lights** in both. Opening a panel releases the pointer. Click the scene to look around again. With panels closed and the cursor free, press **Esc** or choose **Exit** to end the walk.

Use **Full screen** for a larger view. During a solo walk you can jump between seven areas and pause the line with **Space**.

**[Shared visit](docs/VISITAS.md).** On the bottom bar beside **Walk**, choose **Share → Create visit**. Leave the host tab open, choose **Copy invitation** and share the link privately. The other visitor joins in a browser. If your network permits WebRTC, you can explore the same running factory together in read-only mode without installing anything.

Click the pencil next to your name, choose **Robot**, **Man** or **Woman** and save your profile. Human avatars can be **1.40 to 2.15 m** tall. Other visitors see your name above your avatar. Press **H** to wave or **T** to chat. Send with **Enter** and return with **Esc**. Chat is temporary. Enable spatial voice to hear each other according to position and distance. The microphone starts off and requires permission.

[![Two visitors exchanging messages in one Nova Cola room](examples/chat-paseo.jpg)](docs/VISITAS.md#escribir-en-el-chat)

### Ask Copilot during a walk

| [Voice guide in the local editor](https://untxen.github.io/one-shot-digital-twin/?walk=1&guide=1&lang=en) | [Central machines from pipework to nozzles](https://untxen.github.io/one-shot-digital-twin/?machines=1&lang=en) |
| --- | --- |
| ![Copilot panel for questions during a walk](examples/guia-voz.jpg) | ![Guards, sensors and filler pipework at the central stations](examples/estaciones.jpg) |

During a [solo walk in the local editor](docs/PASEO.md#gu%C3%ADa-de-voz-con-copilot), face a machine, press **V**, choose **Codex** or **Claude Code** and connect a model. Click **Speak**, allow microphone access and ask “What is this machine doing?” Pause for about 1.66 seconds or click **Finish**. Dictation lasts up to 30 seconds. Review the draft and press **Enter** to send it.

To ask a question hands-free, enable **Send when I finish speaking** with the text field empty. For follow-up questions as you walk, choose **Continuous conversation** and click the factory to hide the panel. The microphone stays on and each pause sends the recognized speech to the assistant. Speak to interrupt a reply. Press **Shift+V** or click the microphone indicator to stop listening.

[Local dictation](docs/LEEME.md#dictado-local) processes audio on your PC. Each question includes simulation data and, by default, [an image of the viewport](docs/LEEME.md#enviar-vista-3d). Clear **Send 3D view** to send only text and data. Solo walks support questions about the scene. The public site explains how to open the local editor. Shared rooms keep the assistant disconnected.

### Tanks and bottling stations

Open a screenshot for an overhead view. At T01–T04, look for the blue agitator gearmotors, handwheel covers and return pipes from the conical bottoms. At the blow molder, follow the pipe from the air receiver to the six solenoid valves.

| [T01–T04 · Process tanks](https://untxen.github.io/one-shot-digital-twin/?detailView=tanks&lang=en) | [BLOW · PET blow molding](https://untxen.github.io/one-shot-digital-twin/?detailView=blow&lang=en) |
| --- | --- |
| [![Steel tanks with agitators and inspection covers](examples/tanques.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=tanks&lang=en) | [![Horizontal air receiver with pressure gauge and valve block](examples/blow.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=blow&lang=en) |

| [RINSE · Rinsing](https://untxen.github.io/one-shot-digital-twin/?detailView=rinse&lang=en) | [FILL · Filling](https://untxen.github.io/one-shot-digital-twin/?detailView=fill&lang=en) |
| --- | --- |
| [![Motor and filter in the rinse circuit](examples/rinse.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=rinse&lang=en) | [![Filler manifold with return pipe and three pilot lines](examples/fill.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=fill&lang=en) |

| [CAP · Capping](https://untxen.github.io/one-shot-digital-twin/?detailView=cap&lang=en) | [LABEL · Labeling](https://untxen.github.io/one-shot-digital-twin/?detailView=label&lang=en) |
| --- | --- |
| [![Red caps on the spiral ramp and exit chute](examples/cap.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=cap&lang=en) | [![Label web between the supply reel, rollers and rewinder](examples/label.jpg)](https://untxen.github.io/one-shot-digital-twin/?detailView=label&lang=en) |

The tank gauges and fittings on the five machines are static details. Open [bottle dosing](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1&lang=en) to see the process in motion. The [camera guide](docs/LEEME.md#c%C3%A1maras-de-detalle) lists the indices for opening each view from Copilot or MCP.

### PET infeed and shipping

| [PET infeed · A05 rollers](https://untxen.github.io/one-shot-digital-twin/?petin=1&lang=en) | [A01 safety gate](https://untxen.github.io/one-shot-digital-twin/?guard=1&play=0&lang=en) |
| --- | --- |
| ![PET preforms entering on rollers between guides](examples/pet-in.jpg) | ![Mesh gate and palletizer hardware](examples/resguardo.jpg) |

| [R03 pallet reserve](https://untxen.github.io/one-shot-digital-twin/?pallet=1&play=0&lang=en) | [A01 stacker](https://untxen.github.io/one-shot-digital-twin/?forklift=1&play=0&lang=en) |
| --- | --- |
| ![Wood grain and nails on reserve pallets](examples/madera.jpg) | ![Shipping stacker mast and forks](examples/apilador.jpg) |

Follow the preforms over the rollers at the PET infeed. The other three views open paused so you can examine the hardware and finishes. Press **Space** to resume.

### Displays, sampling and traceability

| [Dosing HMI](https://untxen.github.io/one-shot-digital-twin/?hmi=1&lang=en) | [CNC console](https://untxen.github.io/one-shot-digital-twin/?hmi=cnc&lang=en) |
| --- | --- |
| ![Industrial display showing the filling curve and volume per nozzle](examples/hmi.jpg) | ![CNC keyboard, axis positions and spindle speed](examples/pupitre.jpg) |

In WebGL, select **Materials** and move within six meters of the front of a display. During simulation, the charts track dosing and spindle speed. The CPU viewer and USDZ use a reference chart. The buttons and keyboard are visual details.

| [Quality control · QA 07](https://untxen.github.io/one-shot-digital-twin/?qa=1&lang=en) | [Track a carton by its label](https://untxen.github.io/one-shot-digital-twin/?label=1&lang=en) |
| --- | --- |
| ![Sampling bench with a scale, calibration weights and a carton of bottles](examples/muestreo.jpg) | ![Code 128 shipping label between the carton straps](examples/trazabilidad.jpg) |

Find the four calibration weights on the sampling bench. Then locate carton `07010101` and press **Space** to follow it to R03. The web factory has 204 Code 128 C labels, including 12 on reserve pallet `EXP 08` at W07. The impact test adds 36 labels with the mass of each carton. See [how the accumulator preserves the code](docs/GEOMETRIA.md#etiquetas-y-trazabilidad).

### Factory processes

<details>
<summary><strong>From preforms to 48 filled bottles</strong></summary>

| [R04 · Feed the line](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=preforms&lang=en) | [PET blow molder](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=source&lang=en) |
| --- | --- |
| ![FANUC R04 picking a batch of preforms](examples/preformas.jpg) | ![Empty bottles leaving the enclosure for the rinsing conveyor](examples/sopladora.jpg) |

R04 carries the preforms to the blow molder. Empty bottles leave the enclosure, pass through rinsing and advance in steps to the three filling heads. Each cycle fills 16 batches of three bottles. Capping and labeling follow. Zoom in on the [quality bench](docs/GEOMETRIA.md#mesa-de-muestreo) to see the ridges on the caps and printing on the curved labels.

| [Follow the MiR tank](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=tank&slow=1&lang=en) | [Inspect dosing](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=fill&slow=1&lang=en) |
| --- | --- |
| ![Water surface during a MiR maneuver](examples/MiR-Agua.png) | ![Three jets metering water into PET bottles](examples/Dosificacion.png) |

The tank's [water model](docs/LEEME.md#agua-en-movimiento) calculates surface waves from acceleration along the route. At the filler, each valve's flow rate sets the water level. Both use the same reflection and absorption calculations. Bottle refraction accounts for the cylindrical wall and water level. The simulation approximates splashes and omits spills, full 3D fluid dynamics and forces from the water on the MiR.

</details>

<details>
<summary><strong>Case packing, closing and double strapping</strong></summary>

| [R01 · Feed the case erector](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=carton&lang=en) | [Pack two rows of three bottles](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=pack&slow=1&lang=en) |
| --- | --- |
| ![FANUC R01 handing carton blanks to the case erector](examples/carton.jpg) | ![Gantry gripper loading bottles into an open carton](examples/Encajonado.png) |

Open **Physics → Packing and strapping**. R01 delivers the carton blank. The gripper sets down three bottles, then another three. The camera follows the carton from loading to the exit of the strapping machine.

| [Close all four flaps](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=close&slow=1&lang=en) | [Tension and cut both straps](https://untxen.github.io/one-shot-digital-twin/?demo=factory&process=strap&slow=1&lang=en) |
| --- | --- |
| ![Folders closing the short flaps before the long ones](examples/solapas.jpg) | ![Two PET straps around the carton under the strapping arch](examples/Flejadora.png) |

A pressure pad holds the carton while the machine tensions, welds and cuts two 14 mm PET straps. The [accumulation buffer](docs/LEEME.md#encajonado-y-flejado) holds six cartons. It counts arrivals and departures without tracking individual cartons inside.

</details>

<details>
<summary><strong>Palletizing, dispatch and pallet replacement</strong></summary>

| [FANUC R02 · Vacuum transfer](docs/LEEME.md#relevo-de-pal%C3%A9s) | [Follow a pallet change](https://untxen.github.io/one-shot-digital-twin/?demo=factory&pallets=1&lang=en) |
| --- | --- |
| ![FANUC placing a carton on a pallet](examples/FANUC-R02.png) | ![Stackers in the shipping and pallet reserve area](examples/palets.jpg) |

The R02 and R03 pallets start with nine cartons each. When they reach twelve, the arms withdraw and the guards open. Stackers AP02 and AP03 each deliver a load to the dock and return with the top pallet from a stack of five. The [**Pallets**](docs/PALETS.md) panel shows each maneuver. A [warehouse operator](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse&lang=en) takes the full load from the dock to rack R05, serving D02 on one turn and D03 on the next.

| [A05 carton conveyor](https://untxen.github.io/one-shot-digital-twin/?conveyor=1&lang=en) | [AGIBOT G2 steering AP03](https://untxen.github.io/one-shot-digital-twin/?g2=1&lang=en) |
| --- | --- |
| ![Three powered roller sections feeding the palletizer](examples/rodillos.jpg) | ![G2 OmniPicker holding the stacker tiller with both grippers](examples/agibot.jpg) |

Three sections of the [NVIDIA A05 conveyor](docs/GEOMETRIA.md#transportadores) carry cartons out. Its 87 rollers turn in zones as cartons pass. An [AGIBOT G2 OmniPicker](docs/GEOMETRIA.md#otros-modelos-integrados) steers each stacker by the tiller. Watch the four steerable wheels during [the G2 turn](docs/PALETS.md#c%C3%B3mo-conduce-el-g2). Open [Clamp · Attachment](https://untxen.github.io/one-shot-digital-twin/?panel=clamp&lang=en) to inspect the two tiller connections. Inverse kinematics sets the grasp. The demo holds the arms in that pose throughout the maneuver.

Look for the detailed A05_01 rollers in eight other sections of the plant. Four are in packaging, two in the CNC shop and one each in the PET preform and cardboard feeders. The palletizing area also includes a mesh gate, control stations, corner protectors and rack anchors.

</details>

<details>
<summary><strong>Aluminum milling and part exchange with the Syncro10</strong></summary>

| [Mill the block on three axes](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=cut&lang=en) | [Exchange the finished part](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=exchange&lang=en) |
| --- | --- |
| ![Cutting tool and grooves in the aluminum workpiece](examples/fresado.jpg) | ![Syncro10 removing the block from the vise](examples/CNC-Syncro.png) |

In the [full CNC cycle](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cnc=auto&lang=en), the machine cuts three grooves in six passes with the door closed. The cobot removes the finished part and loads a fresh blank. An [operator collects the milled part](docs/LEEME.md#tareas-de-los-operarios) at the conveyor exit. The panel reports XYZ position, rpm, feed rate and door and vise states. Cutting and interlocks follow a program. The model omits cutting forces and tool wear.

</details>

## 3D editor

Open a scene from **File** or drag it into the viewport. Choose **File → New scene** to start from scratch. **Ctrl+S** saves a copy. Download your changes before reloading or closing the tab.

### Open a small USDA scene

Save this as `carton.usda` and drag it into the editor. The scene uses meters with Z up. The center of the 40 cm cube starts 1.2 m above the origin.

```usda
#usda 1.0
(
    defaultPrim = "World"
    metersPerUnit = 1
    upAxis = "Z"
)

def Xform "World"
{
    def Cube "Carton"
    {
        double size = 0.4
        double3 xformOp:translate = (0, 0, 1.2)
        uniform token[] xformOpOrder = ["xformOp:translate"]
    }
}
```

Change the last translation value from `1.2` to `2` and reopen the file to check the height. To see the cube fall, give it a dynamic rigid body and enable the ground before starting physics.

### Operators in the factory

| [Monitor the filler](https://untxen.github.io/one-shot-digital-twin/?operator=production&lang=en) | [Weigh bottles](https://untxen.github.io/one-shot-digital-twin/?operator=quality&lang=en) |
| --- | --- |
| ![Operator checking the dosing display](examples/operaria-linea.jpg) | ![Operator weighing a sample bottle at the quality bench](examples/operario-calidad.jpg) |

| [CNC outfeed](https://untxen.github.io/one-shot-digital-twin/?operator=cnc&lang=en) | [Load the rack](https://untxen.github.io/one-shot-digital-twin/?operator=warehouse&lang=en) |
| --- | --- |
| ![Operator carrying a milled part to a cart](examples/operario-cnc.jpg) | ![Operator steering the A01 stacker beside rack R05](examples/operario-almacen.jpg) |

The four operators start their tasks automatically in the factory and during walks. In the editor, [inspect a station and pause or resume a task](docs/LEEME.md#tareas-de-los-operarios) from **Properties**, or use `person.status` and `person.task` through Copilot or MCP.

| [Operators](https://untxen.github.io/one-shot-digital-twin/?people=1&lang=en) | [Set height and motion](docs/LEEME.md#personas-en-la-escena) |
| --- | --- |
| ![One operator waving beside another in a factory aisle](examples/personas.jpg) | ![Preview of a 193 cm operator walking](examples/editor-personas.jpg) |

Try the [operator demo](https://untxen.github.io/one-shot-digital-twin/?people=1&lang=en) or choose **Add → Person…**. Select a man or woman in workwear, set the height including the helmet from 140 to 215 cm and play one of six animations. The [operator guide](docs/LEEME.md#personas-en-la-escena) covers walking speed and distance. The USD saves the visible pose.

[![Ana's workflow from creation to greeting](examples/flujo-persona.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=factory&program=operario&lang=en)

**[Program an inspection](https://untxen.github.io/one-shot-digital-twin/?demo=factory&program=operario&lang=en).** Open **Workflows → Worker** and click **Run**. The [sample workflow](examples/operario.axisflow.json) creates Ana on the walkway. She walks two meters, looks around, waves and stops. Try changing the distance in the **Walk** block.

**[Attach a part to a hand](docs/LEEME.md#anclar-un-objeto-a-una-mano).** In **Physics → Clamp · Attachment…**, choose an object to follow a hand or robot. Lock its position and rotation, preserve its orientation or choose **Wheeled** to keep it at the same height. Click **Release** to leave it at its last position.

### OpenUSD and SimReady Central

| [Open, edit and export OpenUSD](docs/LEEME.md#archivos-openusd) | [Open SimReady Central](https://untxen.github.io/one-shot-digital-twin/?panel=catalog&lang=en) |
| --- | --- |
| ![Layers panel for inspecting USD composition](examples/capas.jpg) | ![Resizable catalog with a category tree on the left](examples/catalogo.jpg) |

- **Files.** Open USD, USDA, USDC and USDZ files or folders containing their dependencies. Inspect layers and variants, edit USDA text and export the scene. When the source supports it, you can save just the edit layer.
- **[Catalog](docs/LEEME.md#simready-central).** Drag the top edge of the bottom panel to resize it. Choose a category, search for `roller conveyor` or `pallet rack` and drag a result into the scene. Queries to NVIDIA's catalog on Hugging Face require internet access.
- **Exchange.** The [factory USDZ](examples/Nova_Cola_07.usdz) includes 30 cameras, robot motion tracks, deforming hoses and curtain strips, and 21 animated liquid meshes. The live refraction shader runs in the viewer. Easy Twin saves linked robot workflows on their objects and exports standalone workflow files separately.
- **Isaac Sim project.** Open [**File → OpenUSD and Isaac Sim…**](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0&lang=en) and choose **Save project…**. In **Save as**, select **Isaac Sim · Layered project (.zip)**. Unzip the package and open `EasyTwin.usda` in Isaac Sim. If that filename was taken, look for `EasyTwin_1.usda` or the next available suffix.

[![OpenUSD and Isaac Sim compatibility panel showing factory axes, drives and warnings](examples/isaac.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=isaac&play=0&lang=en)

The Nova Cola project ZIP includes five arms with 30 driven axes, pallets with fork openings and eight conveyors with PhysX surface velocities. The PET conveyor stores the 16 filling stops. The sample USDZ retains kinematic motion paths. See the [OpenUSD report for the browser export](examples/Comprobacion-OpenUSD.json) and [Isaac Sim verification guide](docs/ISAAC.md). Dynamic behavior in Isaac Sim still needs testing.

<details>
<summary><strong>Model, animate and edit materials</strong></summary>

| [Edit a mesh](docs/LEEME.md#objetos-y-mallas) | [Adjust the finish of a part](docs/LEEME.md#materiales-y-luces) |
| --- | --- |
| ![Geometry controls for moving vertices and extruding faces](examples/mallas.jpg) | ![Inspector for material color, metalness and roughness](examples/material.jpg) |

Create primitives, groups and cameras. Move, rotate and scale along local or world axes. Snap to the grid, duplicate objects and undo changes. **Alt+click** selects a submesh. In **Geometry**, move vertices or extrude a coplanar region of a static mesh with one material.

Apply a library swatch and adjust color, metalness and roughness. Switch between perspective, orthographic and wireframe views. On the [timeline](docs/LEEME.md#visor-y-animaci%C3%B3n), press **I** to insert transform keyframes and adjust playback speed and looping.

</details>

<details>
<summary><strong>Set up bodies, joints and inverse kinematics</strong></summary>

| [Move the sample arm](https://untxen.github.io/one-shot-digital-twin/?demo=arm&lang=en) | [Inspect a FANUC cable assembly](https://untxen.github.io/one-shot-digital-twin/?demo=factory&cables=1&lang=en) |
| --- | --- |
| ![Robot axis and tool center point controls](examples/robot.jpg) | ![Braided hose and pneumatic line attached to the arm](examples/cables.jpg) |

- **Physics.** Choose fixed, dynamic or kinematic bodies. Set gravity, mass, colliders, friction and restitution. Define fixed, revolute, prismatic or spherical joints with anchors and drives where supported.
- **[Axis control](docs/LEEME.md#robots-y-f%C3%ADsica).** On the sample arm or an articulated USD, click **Simulate**. In Nova Cola, also click **Axis control**. Select the end effector and drag the tool or enter an XYZ target. Position inverse kinematics uses the joints and their limits. Add joints first if the model contains only geometry. Adjust the tool center point, check the error and choose **Apply pose**.
- **[Cables](docs/LEEME.md#cableado-de-los-brazos).** Each factory arm carries two lines attached to its links. Free sections respond to gravity, inertia and approximate contact with the arm. Cable motion exerts no force on the robot.

</details>

<details>
<summary><strong>Light a scene and render on the CPU or GPU</strong></summary>

| [Set up lights and environment](docs/LEEME.md#materiales-y-luces) | [Choose a renderer](docs/LEEME.md#render-y-rendimiento) |
| --- | --- |
| ![Lighting panel for emitters, shadows and the environment](examples/luces.jpg) | ![Still image render options](examples/render.jpg) |

**View → Lighting** supports seven light types using UsdLux schemas. Adjust intensity, direction, size, color, temperature, exposure and shadows. Load an HDRI or choose a studio preset. **Scene only** removes the helper lights so you can inspect the lights in the file.

Press **L** and choose **Factory hall** to combine sunlight with four ceiling lights at 4250–5200 K and reduce fill light. To see the window frames cast shadows across the plant, use WebGL at normal quality with **Shadows** on and **RT** off. CPU and **Performance** modes simplify shadows. The floor and walls use local CC0 PBR textures from Poly Haven.

The factory includes 20 JPEG PBR texture maps. The A07 pallets, stackers and A01 pallet truck retain the UV coordinates of their source models. Wood grain, color variations, dirt and wear move with each part.

During a walk or shared visit, **L** opens [lighting settings](docs/LEEME.md#iluminaci%C3%B3n-de-la-nave) for your view only. Ceiling light power ranges from 0 to 3× and temperature from 2700 to 6500 K. **Save as default** remembers the settings in this browser for the next factory visit. **Reset** restores the original values. These display preferences leave the USD unchanged.

[![Factory lighting controls in first-person mode](examples/luz-paseo.jpg)](https://untxen.github.io/one-shot-digital-twin/?walk=1&lang=en)

| Goal | How to do it |
| --- | --- |
| Edit on modest hardware | Choose **View → Viewport quality → Performance** or open the [CPU viewer](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu&lang=en). The latter uses simplified shading and loads the factory paused. |
| See reflections during playback | With WebGL 2, **RT** estimates reflections and contact occlusion at adaptive resolution using only visible screen data. The editor has no direct access to an RTX GPU's RT cores. |
| Render a still image | Pause and choose **View → CPU or GPU render**. The CPU works in the background. Compatible GPUs support progressive tracing, pausing and denoising. Both renderers compute refraction in the factory water independently of the viewport toggle. |
| Save an image | Use **View → PNG screenshot** for the viewport or download the ray tracer's PNG. [Example render from an earlier version](examples/FANUC-Nova-Cola.png). |

</details>

## Programming and signals

### Program in Structured Text

[Open the ST editor](https://untxen.github.io/one-shot-digital-twin/?program=st&example=block&lang=en) · [Guided tank exercise](https://untxen.github.io/one-shot-digital-twin/?guide=programming&lang=en) · [Two motors exercise](https://untxen.github.io/one-shot-digital-twin/?guide=function-block&lang=en) · [Language and editor reference](docs/STRUCTURED-TEXT.md)

[![Structured Text editor with a program, a custom Feeder function block and a live variable monitor](examples/structured-text-editor.jpg)](https://untxen.github.io/one-shot-digital-twin/?program=st&example=block&lang=en)

Choose **Structured Text** on the toolbar. The **FB · Two motors with delay** example uses two independent instances of the same function block. Leave the period at 100 ms and press **Run ST** three times. The first timer reaches 300 ms and starts motor A. Switch on `startB` in the monitor and choose **Cyclic**. Use **Pause** to inspect the two timers.

| [Try the function block in the guided tour](https://untxen.github.io/one-shot-digital-twin/?guide=function-block&lang=en) | [Complete a timer member](docs/STRUCTURED-TEXT.md#edit-navigate-and-diagnose) |
| --- | --- |
| ![Guided practice with two delayed motors](examples/guide-function-block.jpg) | ![Contextual completion of timer inputs and outputs](examples/structured-text-completion.jpg) |

- Declare typed inputs, outputs and locals in `PROGRAM` and `FUNCTION_BLOCK`. Use `IF`, `ELSIF`, `CASE`, on/off-delay timers, edge detectors and counters.
- Press **Ctrl+Space** for suggestions, **F12** for a definition or **Ctrl+Shift+O** to search symbols. Click a diagnostic to jump to the line and column.
- Open [BatchFilling.st](examples/BatchFilling.st) to simulate two dosing heads. Set both sensors to true. At 100 ms per scan the first bottle finishes on scan 3 and the second on scan 5.
- Choose **Add ST node** to use your program in a workflow. Save the result as `batch` and branch on `$batch.filled`. Use **Step** to inspect the last scan, output values and the lines that assigned them.

[![Inspecting the last assignments and elapsed time of a Structured Text workflow node](examples/structured-text-workflow.jpg)](docs/STRUCTURED-TEXT.md#use-the-program-in-a-workflow)

The browser runs a bounded ST subset for simulation. It does not compile programs for real PLCs. The **Code** menu also includes [an editable USDA example](https://untxen.github.io/one-shot-digital-twin/?guide=usda&lang=en), FMI equations and [an example of generated C](https://untxen.github.io/one-shot-digital-twin/?guide=c-source&lang=en).

[Line 07 ST example](examples/linea.st) · [Contact stop example](examples/parada.st) · [ST interpreter](src/automation/flows/structured-text.js)

### Line 07 and impact tests

| [Run the Line 07 workflow](https://untxen.github.io/one-shot-digital-twin/?program=line&lang=en) | [Compare three walls at quarter speed](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1&slow=1&lang=en) |
| --- | --- |
| ![Production workflow with a branch triggered by contact](examples/workflow.jpg) | ![Test lanes with 1, 5 and 35 kg cartons](examples/impacto.jpg) |

In **Workflows**, click **Run**. The [27-step program](docs/LINEA.md) reads a counter, calculates a recipe, moves the robot and decides whether to stop the simulation after contact. Edit the graph with variables, waits, conditions, loops and a subset of **Structured Text**. Run one node at a time and save the [workflow as JSON](examples/linea.axisflow.json).

In the [full-speed test](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=1&lang=en), each 67 kg MiR starts at 1.50 m/s facing twelve cartons. The lanes use **1 kg, 5 kg and 35 kg** cartons. Select a lane to compare [fallen cartons and mean displacement](docs/LEEME.md#comparaci%C3%B3n-de-impactos). The regular factory cycle includes a separate collision with six packages.

### FMI models

[![FMI diagram feeding one input into parallel low-pass and high-pass filters](examples/bloques-fmi.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks&lang=en)

Open [**Parallel filters**](https://untxen.github.io/one-shot-digital-twin/?panel=models&preset=filters&tab=blocks&lang=en) in **FMI models → Blocks**. Move the blocks and connect ports by clicking each one or dragging between them. Click **Test**. The **Monitor** plots both outputs on the same scale. The low-pass output `baja` rises toward 1 and the high-pass output `alta` falls toward 0. Change the cutoff frequency and repeat. Open **Equations** to inspect both calculations.

The [diagram guide](docs/FMI.md#filtros-en-paralelo) explains how to edit connections and restore the layout from JSON or an Easy Twin FMU. Opening the demo preserves your browser's saved model until you edit the example.

Download [Filtros.model.json](examples/Filtros.model.json) or [Filtros.fmu](examples/Filtros.fmu). The FMU passed FMPy validation, and the project tests its C code compiled to WebAssembly. [Compare both curves](docs/FMI.md#comprobar-las-curvas) at 0.5 and 1 second.

| [Test the tank](https://untxen.github.io/one-shot-digital-twin/?model=tank&lang=en) | [Inspect the motor interface](https://untxen.github.io/one-shot-digital-twin/?model=motor&interface=1&lang=en) |
| --- | --- |
| ![Filling equations and level monitor](examples/modelos.jpg) | ![Variables, units and references in the FMI interface](examples/fmu.jpg) |

In **FMI models**, write equations, inspect curves and export CSV data. Link signals to inputs and use outputs to move an axis or dim a light. Try the [conveyor motor](https://untxen.github.io/one-shot-digital-twin/?model=motor&lang=en) next.

#### Build a tank model from JSON

Save this as `Tank.model.json` and open it in **FMI models**. Each second, the inlet adds four liters and the outlet drains 8% of the current volume. The state equation describes the rate of change in liters per second.

```json
{
  "version": 1,
  "name": "Fill a 62 L tank",
  "step": 0.02,
  "variables": [
    {"name":"inflow", "role":"input", "unit":"L/s", "start":4, "expr":""},
    {"name":"volume", "role":"state", "unit":"L", "start":6, "expr":"inflow - 0.08 * volume"},
    {"name":"level", "role":"output", "unit":"%", "start":0, "expr":"100 * volume / 62"}
  ]
}
```

After 10 seconds, expect about **30.23 L** or **48.76%**. Set `inflow` to 0 and repeat to watch the level fall. The [full tank model](examples/Deposito.model.json) also accounts for overflow. The [motor model](examples/Motor.model.json) gives a second example with different units.

Save your models as JSON or as an **FMI 2.0 Co-Simulation source-code FMU**. The [FMI guide](docs/FMI.md) includes downloadable tank and motor models and external FMPy checks. For third-party FMI 2.0 and 3.x FMUs, Easy Twin inspects the interface without loading DLLs or decompiling the models.

| [Run the level controller](https://untxen.github.io/one-shot-digital-twin/?program=deposit&lang=en) | [Open communication profiles](https://untxen.github.io/one-shot-digital-twin/?panel=signals&lang=en) |
| --- | --- |
| ![Tank control workflow with a Structured Text decision](examples/lazo.jpg) | ![Read-only OPC UA profile settings](examples/protocolos.jpg) |

Click **Run** in the [control example](docs/FMI.md#cerrar-el-lazo-de-control). Every half-second of simulated time, a Structured Text node opens or closes the valve according to the level. At 10 seconds, the tank reaches 40.33% with the controller and 48.76% at constant flow. The [downloadable workflow](examples/deposito.axisflow.json) runs the tank equations without a PLC.

**Create a model with Copilot.** In the local editor, **Copilot → Create FMI model** prepares an editable prompt. The assistant can use MCP to build a 200-liter tank and simulate it. In the Codex run shown here, the tank held **110.84475 L** after 60 seconds, or **55.42238%** of capacity.

[![Tank model created by Copilot over MCP and its 60-second test result](examples/modelo-copilot.jpg)](docs/FMI.md)

### Signals, Copilot and MCP

| [Connect a signal to an axis](https://untxen.github.io/one-shot-digital-twin/?demo=arm&panel=signals&lang=en) | [Control the scene with Copilot](https://untxen.github.io/one-shot-digital-twin/?panel=copilot&lang=en) |
| --- | --- |
| ![Signal browser with a mapping to scene variables](examples/senales.jpg) | ![Copilot panel for inspecting and changing the scene](examples/copilot.jpg) |

**[Try it without hardware](docs/SENALES.md#prueba-un-eje-en-el-navegador).** Open the [arm](https://untxen.github.io/one-shot-digital-twin/?demo=arm&lang=en), go to **Signals → Test bench** and map `Robot.J1` to base rotation. Click **Simulate** to move the axis. Other variables can change position, rotation, visibility or light intensity, or supply inputs to a workflow.

**[Industrial profiles](docs/SENALES.md).** Browse OPC UA nodes, discover MQTT topics and read Modbus TCP, Logix EtherNet/IP or EtherCAT variables exposed through TwinCAT ADS. You can also receive JSON over WebSocket. Industrial equipment connections are read-only.

**[Signals → Remote model](docs/MODELO-REMOTO.md).** Connect to a separate simulation at `http://127.0.0.1:4197` by default and map one of its variables to the scene. When the server starts with `--allow-inputs`, **Send to model** can change an input in that simulation.

[![Level and variables of a 62-liter tank read from another process](examples/modelo-remoto.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=signals&remote=1&lang=en)

**Copilot.** Try `/scene.info {}` in the right panel. [Manual commands](docs/LEEME.md#comandos-directos) work without AI. In the local editor, [choose Codex or Claude Code](docs/LEEME.md#elegir-proveedor-y-modelo), select a model and ask it to edit geometry, change lighting or set up a simulation. First-person mode offers the same providers for read-only questions.

Click the **microphone** in the local Copilot panel to dictate a change. Review the text and press **Enter**. In **Continuous conversation**, each phrase goes to the assistant automatically and can change the scene. Press **Shift+V** to stop. See [microphone controls](docs/LEEME.md#conversaci%C3%B3n-continua).

**Send 3D view** starts enabled in the editor and solo walks. With an image-capable model, each typed or dictated AI message includes a JPEG of the 3D canvas up to 960 × 720 pixels and a description of the target. A thumbnail appears next to your message. Clear the checkbox to omit the image. Direct `/` commands, safety reviews and shared visits do not send this capture.

In the example, the user asked Codex to identify the machine, its color and what it was doing in two sentences. With the image and target ID, Copilot recognized the **yellow FANUC M-710iC/50E at R02** and explained how it stacks cartons with suction cups.

[![Copilot identifying the yellow R02 FANUC next to the viewport thumbnail](examples/vision.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=copilot&play=0&lang=en)

**[MCP](docs/LEEME.md#cliente-mcp-externo).** Copilot uses the built-in MCP server. In the local editor you can connect another client to the same tab. Use `axis_inspect` to inspect the scene, `axis_commands` to list actions and `axis_run` to issue a command. External access uses a temporary key that you can revoke. You control file selection and connection permissions.

### Robot reach

[![Blue reach envelopes with estimated radii of 2.433 m over palletizers R02 and R03](examples/alcance.jpg)](https://untxen.github.io/one-shot-digital-twin/?reach=1&lang=en)

[Compare reach envelopes for all five factory arms](https://untxen.github.io/one-shot-digital-twin/?reach=1&lang=en) or choose **View → Robot reach…**. Select an arm or link and turn on **Properties → Robot reach → Show dome**. The [estimated radius](docs/LEEME.md#alcance-de-los-robots) includes the tool. Joint limits and obstacles determine whether a particular pose is reachable. The dome does not establish a safe distance.

### Conveyors

[![One carton falling onto a roller conveyor while contact drives another forward](examples/transporte.jpg)](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor&lang=en)

In the [conveyor test](https://untxen.github.io/one-shot-digital-twin/?demo=conveyor&lang=en), one carton rests on the belt and another drops onto it. Compare how they start moving on contact with the rollers. Reverse the direction or reduce friction in **Physics → Conveyor…**. You can [configure your own conveyor](docs/LEEME.md#cintas-transportadoras) and change its speed with Copilot or MCP.

The demo uses three SimReady A05 sections with 87 rollers. In the factory, loose loads respond to contact. Production cartons follow the robots' programmed cycle and bottles travel along guides to the pickup point.

### Electrical wiring

| [Show cables only](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1&only=1&lang=en) | [Trace the filling circuit](docs/LEEME.md#cableado-el%C3%A9ctrico) |
| --- | --- |
| [![Connection list and cable routes with the building hidden](examples/eplan.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1&only=1&lang=en) | [![Conductor between the PLC cabinet and filler display](examples/eplan-circuito.jpg)](docs/LEEME.md#cableado-el%C3%A9ctrico) |

Open the [Nova Cola wiring example](https://untxen.github.io/one-shot-digital-twin/?panel=wiring&sample=1&lang=en) or choose **File → Electrical wiring · EPLAN…**. The [sample CSV](examples/Nova_Cola_07_EPLAN.csv) lists 147 conductors in 40 cables and connects 41 plant objects. Enable **Cables only**, select `W-FILL-01` and trace conductor `NC07-FILL-01-1` from the PLC cabinet to the filler display. Assign endpoints to 3D objects and save the result as JSON.

The editor reads CSV, TXT, TSV and XLSX lists. Routes without XYZ coordinates are approximate. The [import guide](docs/LEEME.md#cableado-el%C3%A9ctrico) covers preparing an EPLAN export. Native `.elk` and `.zw1` project files are unsupported.

### Safety review

| [All nine profiles without AI](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1&lang=en) | [All nine profiles with Codex](docs/LEEME.md#revisi%C3%B3n-de-seguridad) |
| --- | --- |
| [![Combined report calculated in the browser without AI](examples/seguridad-local.jpg)](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1&lang=en) | [![Copilot mode and the Codex review in the local editor](examples/seguridad-ia.jpg)](docs/LEEME.md#revisi%C3%B3n-de-seguridad) |

| [Safety in the quick guide](https://untxen.github.io/one-shot-digital-twin/?guide=safety&lang=en) | [Safety demos](https://untxen.github.io/one-shot-digital-twin/?gallery=safety&lang=en) |
| --- | --- |
| [![Quick guide highlighting the shield on the top bar](examples/tour-seguridad.jpg)](https://untxen.github.io/one-shot-digital-twin/?guide=safety&lang=en) | [![Four safety demos in the gallery](examples/demos-seguridad.jpg)](https://untxen.github.io/one-shot-digital-twin/?gallery=safety&lang=en) |

| [Review the robot cell](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&lang=en) | [Locate a finding](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2&lang=en) |
| --- | --- |
| ![Robot cell review with observations and items to verify](examples/seguridad.jpg) | ![Red overlay marking the location of a finding](examples/seguridad-3d.jpg) |

Choose **Safety review** on the workspace toolbar or press **Alt+S**. Select a review mode for [one profile or all nine](docs/LEEME.md#revisi%C3%B3n-de-seguridad).

- **Without AI** is the default. Rules run in the browser against the current pose without transmitting data. Choose **Analyze scene without AI** for the selected profile or open [**Analyze all 9 profiles without AI**](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=all&run=1&lang=en).
- **With AI · Copilot** requires [Codex or Claude Code configured on your PC](docs/LEEME.md#elegir-proveedor-y-modelo). Clicking **Analyze scene with AI** or **Analyze all 9 profiles with AI** runs the local rules first and then requests a text review. If the request fails, you keep the report labeled as local.

The combined report groups common findings. Filter by profile or by status, **Observed** or **To verify**.

Choose **Show in scene** to [locate a finding in the factory](https://untxen.github.io/one-shot-digital-twin/?panel=safety&profile=robots&locate=2&lang=en). A pulsing red overlay highlights the area to review. This link opens the second finding at palletizer R02. Choose **Previous** or **Next** to browse the rest. Documentation checks appear in the report.

From Copilot or MCP, run `/safety.audit {"profile":"all"}`, read the report with `/safety.report {"format":"markdown"}` or `/safety.report {"format":"json"}`, then locate a finding with `/safety.locate {"index":2}`. Safety links and commands never trigger an AI request. Scene changes require a preview and human approval. **This preliminary review cannot certify a site or authorize commissioning.**

## Setup

| Use case | Requirements |
| --- | --- |
| Web editor, demos and workflows | [Open Easy Twin](https://untxen.github.io/one-shot-digital-twin/?lang=en) in a modern browser. With WebGL 2 the factory starts running. The [CPU viewer](https://untxen.github.io/one-shot-digital-twin/?viewer=cpu&lang=en) opens it paused. |
| Local editor and MCP | Extract the [main branch ZIP](https://github.com/untxen/one-shot-digital-twin/archive/refs/heads/main.zip). On Windows, open **Iniciar Axis.cmd**. With Node.js 22.15 or later you can also run `node server/server.mjs` and open [the local editor](http://127.0.0.1:4173/?lang=en). The prebuilt web app is in `dist`. |
| [Remote visits](docs/VISITAS.md) | Two WebRTC-capable browsers and internet access. If the network blocks the connection, the host can use **Create with Cloudflare** in a local copy with `cloudflared` installed, or try the [Tailscale option](docs/VISITAS.md#alternativa-privada-con-tailscale). For Cloudflare visits the guest needs only a link and a browser. |
| [AI Copilot](docs/LEEME.md#elegir-proveedor-y-modelo) | On the web, [link your Windows Codex installation](docs/CODEX-WEB.md). The local editor supports a signed-in Codex or Claude Code session. The provider may run remotely and receives your questions, relevant scene data and any view you authorize. |
| [Cosmos and cuRobo on your GPU](tools/physical-ai/README.md) | On Windows with a supported NVIDIA GPU, prepare the local engine once and run **Instalar conector Codex.cmd** from the same project copy. Then click **Connect GPU** on the web. |
| [Dictation in the editor and solo walks](docs/LEEME.md#dictado-local) | Windows with Spanish (Spain) speech recognition. On Windows x64, **scripts/windows/Preparar dictado.cmd** can add Whisper to the app folder with a verified download of about 200 MB. Dictation runs on the CPU and audio stays on the PC. |
| Industrial connectors | On Windows, run **scripts/windows/Preparar conexiones.cmd** with Node.js and Python 3.11 or 3.12 with pip. See [manual setup and profiles](docs/SENALES.md). Industrial profiles are read-only. |

## Compatibility and testing

| Area | Available today | Limits and pending checks |
| --- | --- | --- |
| [OpenUSD and Isaac Sim](docs/ISAAC.md) | Browser editing, USDZ export and project ZIP export. OpenUSD checks in Python and WebAssembly. | Validate the project in Isaac Sim and compare layers, materials, joints and dynamics. The browser does not run Kit, Nucleus, embedded scripts or MDL networks. |
| Robots and physics | Programmed paths, position inverse kinematics and Rapier contacts | Verify final orientation and collision clearance separately. The Line 07 stop affects the simulation only. |
| Signals | OPC UA with a local server, plus MQTT and Modbus TCP with test services | Test EtherNet/IP and TwinCAT ADS with physical equipment. EtherCAT access goes through a TwinCAT master. |
| Rendering | WebGL 2 or CPU viewport and progressive tracing for still images | Live reflections depend on what is visible on screen. Native RTX access remains a future integration. |

Review the [exchange limits](docs/LEEME.md#compatibilidad) and verify results in the target engine.

- [Native RTX with Omniverse Kit and WebRTC](docs/RTX.md) · Technical study of a possible integration
- [Source, build and pnpm tests](docs/LEEME.md#desarrollo-y-pruebas) · [Downloadable examples](examples/) · [Editor commands](src/copilot/commands.js)
- [Factory asset inventory and adaptations](docs/GEOMETRIA.md) · [Factory sources and licenses](assets/plant/simready.txt) · [Library licenses](dist/credits.txt)

[Operators and human avatars](docs/PERSONAS.md) use MakeHuman assets. The fictional factory adapts 24 NVIDIA models under CC BY 4.0, the AGIBOT G2 OmniPicker under Apache 2.0 and DFKI's MiR 100 from `mir_robot` under the three-clause BSD license. Each additional catalog model retains its own terms.

## Repository map

Start in the [editor](src/editor/main.js) to trace a user action. For a specific machine, open its folder in the [factory code](src/factory/). Tests follow the same domain structure. For example, the [CNC cycle](src/factory/cnc/cnc.js) has a corresponding [CNC test](tests/factory/cnc/testcnc.mjs).

| Domain | Code and responsibilities |
| --- | --- |
| Editor and scenes | [UI, guide and gallery](src/editor/) · [Geometry and animation](src/scene/) · [OpenUSD import and export](src/openusd/) · [SimReady catalog](src/catalog/) |
| Factory | [Building and instrumentation](src/factory/) · [Bottling and packaging](src/factory/bottling/) · [CNC](src/factory/cnc/) · [Conveyors, pallets and warehouse](src/factory/logistics/) |
| Simulation | [Robots, kinematics and cables](src/robots/) · [Contacts and flexible materials](src/physics/) · [Fluids](src/physics/fluids/) · [Lighting and CPU/GPU rendering](src/rendering/) |
| Electrical systems | [EPLAN import and scene wiring](src/electrical/) · [Sample CSV](examples/Nova_Cola_07_EPLAN.csv) |
| Industrial safety | [Rules, change review and safety panel](src/safety/) |
| Automation | [Workflows and Structured Text](src/automation/flows/) · [Models and FMI](src/automation/models/) · [Model server](server/models/) · [Signals](src/industrial/) · [Industrial connectors](server/industrial/) |
| Copilot | [Chat, vision and MCP commands](src/copilot/) · [Assistant connections and dictation](server/copilot/) |
| People and visits | [Operators and motion](src/people/) · [Walks, avatars, chat and audio](src/visits/) · [Shared visit server](server/visits/) |

The [documentation](docs/) contains the user guides. [Assets](assets/) holds models and textures. [Examples](examples/) includes scenes, programs and screenshots. The [editor server](server/server.mjs) serves the [web app](dist/) generated by the [build script](scripts/build.mjs).

From the repository root, run `pnpm install --frozen-lockfile`, `pnpm build` and `pnpm test`. To open the included build, run `pnpm start` or launch **Iniciar Axis.cmd**. The [optional Windows helpers](scripts/windows/) set up dictation, drivers and local visits.

<details>
<summary>Where to start for a specific task</summary>

| Task | Starting files | Test |
| --- | --- | --- |
| Read an OpenUSD scene and export edits | [`io.js`](src/openusd/io.js) · [`usd-worker.js`](src/openusd/usd-worker.js) · [`write.js`](src/openusd/write.js) | [`testusd.mjs`](tests/openusd/testusd.mjs) |
| Add a mesh editing tool | [`main.js`](src/editor/main.js) · [`mesh.js`](src/scene/mesh.js) | [`testmesh.mjs`](tests/scene/testmesh.mjs) |
| Search assets by category | [`catalog.js`](src/catalog/catalog.js) | [`testcategories.mjs`](tests/catalog/testcategories.mjs) |
| Coordinate factory operators | [`operators.js`](src/factory/operators.js) | [`testoperators.mjs`](tests/factory/testoperators.mjs) |
| Trace each bottle's route | [`supply.js`](src/factory/bottling/supply.js) · [`bottling.js`](src/factory/bottling/bottling.js) · [`packaging.js`](src/factory/bottling/packaging.js) | [`testbottling.mjs`](tests/factory/bottling/testbottling.mjs) |
| Check conveyor motion | [`conveyor.js`](src/factory/logistics/conveyor.js) · [`conveyor-demo.js`](src/factory/logistics/conveyor-demo.js) | [`testconveyor.mjs`](tests/factory/logistics/testconveyor.mjs) |
| Inspect bottle transport | [`bottle-conveyor.js`](src/factory/logistics/bottle-conveyor.js) | [`testbottleconveyor.mjs`](tests/factory/logistics/testbottleconveyor.mjs) |
| Review the production station | [`operator-production.js`](src/factory/bottling/operator-production.js) | [`testproduction.mjs`](tests/factory/bottling/testproduction.mjs) |
| Check sample weighing | [`operator-quality.js`](src/factory/bottling/operator-quality.js) | [`testquality.mjs`](tests/factory/bottling/testquality.mjs) |
| Review bottle finishing | [`bottle-finish.js`](src/factory/bottling/bottle-finish.js) | [`testbottlefinish.mjs`](tests/factory/bottling/testbottlefinish.mjs) |
| Change the palletizing cycle | [`pallets.js`](src/factory/logistics/pallets.js) · [`driver.js`](src/factory/logistics/driver.js) · [`dispatch.js`](src/factory/logistics/dispatch.js) | [`testpallets.mjs`](tests/factory/logistics/testpallets.mjs) |
| Trace the driver's pose | [`driver.js`](src/factory/logistics/driver.js) · [`driver-kinematics.js`](src/factory/logistics/driver-kinematics.js) | [`testpallets.mjs`](tests/factory/logistics/testpallets.mjs) |
| Follow the warehouse operator | [`operator-warehouse.js`](src/factory/logistics/operator-warehouse.js) · [`warehouse-zone.js`](src/factory/logistics/warehouse-zone.js) | [`testwarehouse.mjs`](tests/factory/logistics/testwarehouse.mjs) |
| Find warehouse zone boundaries | [`warehouse-zone.js`](src/factory/logistics/warehouse-zone.js) | [`testzone.mjs`](tests/factory/logistics/testzone.mjs) |
| Inspect the CNC arm path | [`cnc-arm.js`](src/factory/cnc/cnc-arm.js) · [`kinematics.js`](src/robots/kinematics.js) | [`testcncarm.mjs`](tests/factory/cnc/testcncarm.mjs) |
| Calculate robot reach | [`robot-reach.js`](src/robots/robot-reach.js) | [`testreach.mjs`](tests/robots/testreach.mjs) |
| Display a reach envelope | [`reach-dome.js`](src/robots/reach-dome.js) | [`testdome.mjs`](tests/robots/testdome.mjs) |
| Review the CNC operator station | [`operator-cnc.js`](src/factory/cnc/operator-cnc.js) | [`testoperatorcnc.mjs`](tests/factory/cnc/testoperatorcnc.mjs) |
| Configure object attachments | [`clamp.js`](src/physics/clamp.js) · [`clamp-panel.js`](src/physics/clamp-panel.js) | [`testclamp.mjs`](tests/physics/testclamp.mjs) |
| Import an EPLAN connection list | [`eplan-import.js`](src/electrical/eplan-import.js) · [`eplan-panel.js`](src/electrical/eplan-panel.js) | [`testeplan.mjs`](tests/electrical/testeplan.mjs) |
| Trace a cable in the scene | [`eplan-layer.js`](src/electrical/eplan-layer.js) | [`testeplanlayer.mjs`](tests/electrical/testeplanlayer.mjs) |
| Inspect the wiring controller | [`eplan-controller.js`](src/electrical/eplan-controller.js) | [`testeplancontroller.mjs`](tests/electrical/testeplancontroller.mjs) |
| Review scene safety rules | [`safety-rules.js`](src/safety/safety-rules.js) · [`safety-audit.js`](src/safety/safety-audit.js) | [`testsafety.mjs`](tests/safety/testsafety.mjs) |
| Trace safety changes through review | [`safety-changes.js`](src/safety/safety-changes.js) · [`safety-review.js`](src/safety/safety-review.js) · [`safety-panel.js`](src/safety/safety-panel.js) | [`testsafetyreview.mjs`](tests/safety/testsafetyreview.mjs) |
| Locate safety findings in 3D | [`safety-overlay.js`](src/safety/safety-overlay.js) · [`safety-review.js`](src/safety/safety-review.js) | [`testsafetyreview.mjs`](tests/safety/testsafetyreview.mjs) |
| Study how water responds to motion | [`wave-tank.js`](src/physics/fluids/wave-tank.js) · [`tank-surface.js`](src/physics/fluids/tank-surface.js) · [`water-optics.js`](src/physics/fluids/water-optics.js) | [`testwaves.mjs`](tests/physics/fluids/testwaves.mjs) |
| Adjust still image rendering | [`trace.js`](src/rendering/trace.js) · [`bvh-worker.js`](src/rendering/bvh-worker.js) · [`cpu-worker.js`](src/rendering/cpu-worker.js) | [`testtrace.mjs`](tests/rendering/testtrace.mjs) |
| Program the line with blocks and Structured Text | [`flow.js`](src/automation/flows/flow.js) · [`flow-engine.js`](src/automation/flows/flow-engine.js) · [`structured-text.js`](src/automation/flows/structured-text.js) | [`testline.mjs`](tests/automation/flows/testline.mjs) |
| Trace mathematical model integration | [`models.js`](src/automation/models/models.js) · [`model-engine.js`](src/automation/models/model-engine.js) · [`model-runtime.js`](src/automation/models/model-runtime.js) | [`testmodel.mjs`](tests/automation/models/testmodel.mjs) |
| Edit the FMI block diagram and filters | [`model-diagram.js`](src/automation/models/model-diagram.js) · [`model-blocks.js`](src/automation/models/model-blocks.js) | [`testmodel.mjs`](tests/automation/models/testmodel.mjs) |
| Record and review viewport video | [`record-panel.js`](src/rendering/record-panel.js) · [`recording.js`](src/rendering/recording.js) | [`testrecording.mjs`](tests/rendering/testrecording.mjs) |
| Export a project for Isaac Sim | [`compatibility.js`](src/openusd/compatibility.js) · [`write.js`](src/openusd/write.js) · [`isaac-cameras.js`](src/openusd/isaac-cameras.js) | [`testinterop.mjs`](tests/openusd/testinterop.mjs) |
| Connect signals to a remote model | [`signals.js`](src/industrial/signals.js) · [`remote-model.js`](src/industrial/remote-model.js) | [`testremote.mjs`](tests/industrial/testremote.mjs) |
| Find a Copilot command | [`commands.js`](src/copilot/commands.js) · [`mcp.js`](src/copilot/mcp.js) · [`pilot.js`](src/copilot/pilot.js) | [`testbridge.mjs`](tests/copilot/testbridge.mjs) |
| Identify the object a visitor is facing | [`capture.js`](src/copilot/capture.js) · [`view-target.js`](src/copilot/view-target.js) | [`testviewtarget.mjs`](tests/copilot/testviewtarget.mjs) |
| Adjust an operator's walk | [`person.js`](src/people/person.js) · [`person-motion.js`](src/people/person-motion.js) | [`testmotion.mjs`](tests/people/testmotion.mjs) |
| Trace shared visit audio | [`visit.js`](src/visits/visit.js) · [`voice.js`](src/visits/voice.js) | [`testvoice.mjs`](tests/visits/testvoice.mjs) |

</details>
