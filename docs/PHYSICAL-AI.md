# Easy Twin · Physical AI

## Build a scene object by object

1. [Start with an empty stage](https://untxen.github.io/one-shot-digital-twin/?demo=empty&lang=en) or use **+ Add** in the existing scene. Right-click a group to add geometry to it. Choose **Ball** for a single soft sphere. Set its height under **Transform**, then use **Simulate physics** and **Stop**.
2. Select a mesh and use **Physics → Behavior** to choose **Rigid**, **Soft**, **Water**, **Smoke** or **Particles**. Set water emission to zero for a single release. Use separate static walls and a bottom to contain it. Particle contacts are one-way and smoke is a visual approximation.
3. Select two independent objects using Ctrl or ⌘ and click **Create joint**. Choose a fixed, revolute, prismatic or spherical joint. Check the anchor. Revolute limits use degrees and prismatic limits use scene units. For a hinge, make the first part static and the second dynamic.
4. Select an articulated arm, Panda or FANUC. Open **Robot workflow** or start a blank workflow. **Step** lets you review the image, prompt, answer and elapsed time. The generic arm supports axis motion and camera inspection. The calibrated cells support motion planning and picking.
5. Use **Link** to keep an unchanged template. Editing also links it. Save the USD to keep the graph with its robot. Reopening a file leaves its workflows idle.

The [three-robot impact test](https://untxen.github.io/one-shot-digital-twin/?demo=factory&impact=all&slow=1&lang=en) shows peak compression across twelve cartons per wall. The mesh responds to contact impulses while collision shapes keep their rest dimensions. Replay clears all residual creases.

## End effectors

Select a robot and choose **Properties → End effector → Change**, or open **Physics → End effectors**. The [catalog](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=catalog&lang=en) queries NVIDIA SimReady Central each time it opens. Use **Refresh catalog** for new releases. Search by model or publisher, check the source revision, then click **Mount tool**. For a newly published tool, adjust **Tip axis** and **Roll** if necessary. Try OnRobot RG2 with +Z and 90°. The project remembers the exact source revision and orientation.

SimReady Central indexes tools using publisher metadata. A new public USD package with a pinned Hugging Face revision can appear as soon as Central indexes it. The editor loads original USD layers at physical size in an isolated browser tab. It ships with a [set of original packages](../assets/nvidia/effectors/README.md) and keeps the last successful list. Additional models need a connection on first use. Some shaders may look different in WebGL.

Try [Robotiq 2F-85](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&tool=2f-85&detail=1&lang=en) in the mixed tray. Press **Run** and use **Follow gripper** for a close-up. The 2F-85 and 2F-140 work with all three trays. The original Hand-E opens to 50 mm. The kinematic controller uses 25 mm of inward travel per jaw starting from the authored open pose. The 54 mm cubes require a wider tool. The [soft gripper](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&tool=flex&detail=1&lang=en) lives under **Easy Twin**. Holding is kinematic and does not estimate forces, pressure or leakage.

Insert **Panda · Change tool** (`panda.tool`) before observation. Its menu includes discovered models. Release the part before switching and take a fresh photo afterwards. Automatic grasping requires a compatible controller. On FANUC, the example arm and empty imported +Z flanges, SimReady tools are visual mounts. The R03 cuRobo cycle requires one of the calibrated four- or six-cup heads. Changing tools resets that cycle and disconnects the GPU.

For new grippers, leave **Tip axis** on **Auto** and **Roll** at **0°**. The Panda checks for two symmetric, opposed prismatic joints in metre units. It checks joint limits, pad geometry, reach and contact on both sides. **Properties** shows the result. Try [Franka Hand](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&detail=1&tool=simready:auto:0:frankarobotics/simready-assets/89b84c2e10b49f2ed5b056e08164ece2cfe0fb94/franka_hand/simready_usd/franka_hand.usda&lang=en) in the mixed tray or OnRobot 2FG7 in the shape tray. Tools with other mechanisms can still be mounted for inspection.

## Workflows

[Mixed 50](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=mezcla&lang=en) · [FANUC in a new station](https://untxen.github.io/one-shot-digital-twin/?panel=station&demo=arm&play=0&lang=en) · [R03 on Line 07](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0&lang=en) · [15-second video](../examples/physical-ai-mixed-50.mp4)

Use **Add** in the main editor to place a robot in the open scene. Select it and choose **Physics → Physical AI** to return to its controls. You can inspect the camera, the plan and the motion without switching windows. The language selector changes the interface between English and Spanish. The video and earlier screenshots show the original Panda interface.

| Task | Vision | Motion |
| --- | --- | --- |
| Pick parts with the Franka Panda | In-browser pixel filters or Codex | The editor computes the tool pose, wrist angle and path. |
| Palletize a carton with FANUC R03 | Cosmos Reason2 2B on your NVIDIA GPU | cuRobo plans the six axes on the same GPU. |
| Inspect an editor camera or viewport | Cosmos or Codex | The node returns text for subsequent workflow steps. |

## Try a pick in English

1. Choose **Add → Panda → 50 mixed parts → Add Panda**. The workflow opens under the viewport. The default prompt asks for the blue frame closest to the image center. [Pick by shape](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=formas&lang=en) looks for rings among 20 parts of the same color. [Pick by color](https://untxen.github.io/one-shot-digital-twin/?panel=panda&mode=color&lang=en) looks for blue cubes among five blocks.
2. Click **Run one step** to reach the observation pose, then again to take a 640 × 480 photo with the simulated D405 wrist camera. Open **Panda · Analyze with AI** to edit the prompt and choose an engine. **Apply** saves changes.
3. Keep `engine` set to `local` for offline pixel filtering. For Codex, select `codex`, click **Apply** and **Connect Codex**, then approve the connection. Editing a node resets the current run. Step through the updated workflow from the start.
4. After analysis, compare the numbered detections with the answer. **Panda · Plan motion** selects the first returned target, estimates the wrist angle from its silhouette and checks reach. Inspect the path before **Pick** and **Place**. The `slot` parameter accepts 1–3 or 0 for automatic selection.
5. Under **Properties → Panda · Physical AI**, use **Shuffle parts**, **Reset Panda** or **Open Panda workflow**. Run the workflow again and compare the selected part and yaw. To try a different bin type, add another Panda and select it before running.

The six commands are `panda.observe`, `panda.capture`, `panda.analyze`, `panda.plan`, `panda.pick` and `panda.place`. The template saves the photo reference in `foto`, the detections in `detection` and the plan in `plan`. For example, use `$detection.found` in a condition and read `$plan.yaw` in degrees. A new arrangement requires a fresh photo.

## Run FANUC R03 locally from the web

1. On the Windows GPU computer, follow [the one-time engine setup](../tools/physical-ai/README.md) and register **Instalar conector Codex.cmd** from the same updated project folder. R03 requires no Codex account or credits.
2. Start from [Line 07](https://untxen.github.io/one-shot-digital-twin/?demo=factory&panel=r03&play=0&lang=en) or center the view on free floor space in your scene and choose **Add → FANUC · AI**. The added station includes the wrist camera, conveyor, carton and pallet. Keep its original scale.
3. Click **Connect GPU**. Approve only the Easy Twin connection you just requested in the browser and Windows. Once connected, choose an initial carton angle, such as +18°, and click **Run** or **Step**. You can also launch **Iniciar R03 local.cmd** for the local editor.
4. In **Robot**, review the photo, prompt, response and timings. Cosmos locates the carton in the RGB image. Simulated depth and calibration provide a metric pose. cuRobo receives that pose, the robot configuration and the modeled obstacles. **Monitor** shows the planned path in yellow and the actual tool path in turquoise.
5. Choose **Workflow** in the added station or **Line 07** in Nova Cola. The template checks `$detection.found` before planning. A failed detection stops the pick. After placement, click **Repeat test** in the new station or **Resume line** in the factory.

For the R03 session, **Disconnect GPU** or closing R03 revokes access. Authorization expires after 30 minutes of inactivity. Verify the project path under the shared GitHub Pages origin. See [connector permissions and setup in English](CODEX-WEB.md#english).

Built on NVIDIA Cosmos.

## Inspect any camera in a workflow

Choose **Add → Camera** and select the camera, or use the current viewport. Open **Workflows → … → Camera and vision**. The template contains two nodes.

| Node | Settings and result |
| --- | --- |
| **Take photo** (`camera.capture`) | Set `id` to a scene camera or leave it empty to use the selected camera or current view. The optional vertical `fov` is 1–90°. The template saves `$foto.handle`, `$foto.camera` and `$foto.frame`. |
| **Analyze photo with AI** (`camera.analyze`) | Keep `handle` set to `$foto.handle`. Edit the prompt (1–500 characters) and choose `cosmos` or `codex` in `model`. Later steps can read `$vision.response`, `$vision.model` and `$vision.elapsedMs`. |

On the website, click **Connect GPU** for local Cosmos or **Connect Codex** for Codex. The [Windows connector](CODEX-WEB.md#english) uses your Codex sign-in only for Codex requests. Codex may send the photo and prompt to a remote service and use account quota. The Panda workflow sends a numbered image for the selected parts task. Check the prompt and provider before running. Vision nodes use still images. The camera template analyzes the latest editor photo, so capture again if the photo has changed.

**Run one step** opens its result. Click the **eye** on a completed node or use **Results** and the arrows to revisit earlier steps. A capture shows the image. An analysis shows the prompt, a Markdown response, model and elapsed milliseconds. The inspector retains the latest result per node in memory with a shared 12 MiB image budget. Completing the first step of another run, loading a graph or changing its commands clears the inspector. Download the workflow to keep its instructions and parameters. The photos are excluded.

## Simulation and saved scenes

Panda uses a calibrated camera, a known support plane and a single layer of parts. It simulates grasping and uses inverse kinematics. R03 plans against the obstacles modeled for its station. Adding nearby scene objects does not automatically include them in the plan. Neither workflow controls hardware. See [SimReady asset provenance](../assets/nvidia/NOTICE.md).

Easy Twin saves station transforms on USD `Xform` prims and stores object settings on `Xform` and `Mesh` prims. On reopening, it reconstructs the FANUC station, the Panda bin type and any deformable bodies. The markers do not contain a baked animation or the randomized part poses. Other USD viewers need support for these custom attributes to rebuild the components.

For a separate physics exercise in the same editor, try the [deformable ball](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=ball&lang=en) or [rubber bumper](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=bumper&lang=en). Choose **Physics → Soft bodies**, adjust falling mass, height, stiffness and damping, then click **Drop**. **Pin curve** lets you compare compression, force or dissipated energy after a change. Choose **Workflows → … → Soft body test** with a soft body selected to repeat the test and inspect each step. Without a selected soft body, the template adds a new bumper on each run. The three-second test models axial contact on a local plane. Material presets are illustrative.

## Carton stacking and vibration mounts

Open [Carton stack](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=stack&lang=en) or [Vibration mounts](https://untxen.github.io/one-shot-digital-twin/?panel=soft&mode=isolation&lang=en). To return to an existing test, select it in your scene and choose **Physics → Soft bodies**.

**Add → Carton stack**. Click **Stack** to drop successive cartons onto the first one. Select **Bottom compression** with two cartons, click **Pin curve**, then increase the count to four. With the other defaults unchanged, peak compression rises from about 11.7% to 22.4%. Drag the chart cursor to compare the two runs at the same instant. **Permanent set** tracks irreversible folding in the bottom carton. **Total shortening** sums the height loss in millimeters across the stack. The model assumes centered vertical loads. Cartons can separate and come back into contact. Tipping and sliding are outside the model.

**Add → Vibration mounts**. Click **Start** to excite four parallel mounts with an unbalanced rotor. Pin **Transmitted force** at 630 rpm and repeat at 1,200 rpm. The default natural frequency is about 10.1 Hz, close to the first run's 10.5 revolutions per second. Steady force transmissibility above 100% indicates amplification. The model assumes constant rotor speed and vertical motion about static equilibrium. The viewport magnifies motion 20×. The chart reports the calculated displacement in millimeters.

**Automate a test**. Select the stack or mounts before choosing **Workflows → … → Soft body test**. The template runs `soft.run` and reads the result with `soft.read`. To create the test in your workflow, use `soft.add` with these settings.

| `mode` | Inputs | Outputs for branching |
| --- | --- | --- |
| `stack` | `count` 2–6 cartons, `mass` 2–24 kg per carton, `height` 0.02–0.28 m drop, `stiffness` and `damping` 0–1 | The chart shows percentages. Workflow values `compression`, `peakCompression` and `permanent` use fractions from 0 to 1. Compare `$impacto.peakCompression` with `0.20` for a 20% threshold. |
| `isolation` | `mass` 40–160 kg, `rpm` 180–1,500 r/min, `stiffness` 20–180 kN/m per mount, `damping` 5–50%, `unbalance` 0–10,000 g·mm | `$impacto.peakTravel` in mm, `$impacto.peakTransmitted` in N and `$impacto.transmissibility` in %. Enter `8` for 8% damping. |

## Additional providers in the original demo

The original Panda demo remains available through **Iniciar Physical AI.cmd** in a local checkout. Its **Model settings** support a running NVIDIA NIM service or a vision-capable Chat Completions endpoint. Enter the endpoint and model ID, supply a key if required and check the recipient before running. These provider settings belong to that local demo. The main editor offers the choices in the table above.

## Development

The compiled app runs from `dist` with the Node server. In the source checkout, install the locked dependencies with pnpm, run `node scripts/build.mjs` for both views or `node scripts/build-physical.mjs` for just the demos, then `node --test "tests/physical/*.mjs"` for the offline checks. The browser checks in `tests/physical/*.cjs` use Playwright and Chrome with a local server on port 4288. They run with offline filters or a mock provider.
