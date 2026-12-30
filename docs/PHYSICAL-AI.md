# Easy Twin · Physical AI

[Open Mixed 50 in English](https://untxen.github.io/one-shot-digital-twin/physical.html?demo=mezcla&lang=en) · [Watch the 15-second demo](../examples/physical-ai-mixed-50.mp4)

In the Easy Twin editor, open **Demos → Physical AI → Mixed 50**. The public website can run the entire pick-and-place sequence using local pixel analysis. To use your Windows Codex sign-in, click **Connect my Codex** and approve the connection on this PC. See [one-time setup](CODEX-WEB.md#english). Use the local server for NVIDIA Cosmos and other providers. The video shows a Codex run with a shorter analysis wait and 1.2× motion speed.

## Try a pick in English

Extract the ZIP first. On Windows, double-click **Iniciar Physical AI.cmd**. You can also start the server with Node.js 24 from the EasyTwin directory using `node server/start-physical.mjs --no-browser`. Keep the console open and go to [Mixed 50](http://127.0.0.1:4288/physical.html?demo=mezcla&lang=en). Use the language selector to switch between English and Spanish.

1. Click **Shuffle parts**. Inspect the bin from above and check the wrist camera on the right.
2. Select **Codex** with an active sign-in, or **Local vision** for offline pixel filtering. Choose **Blue frames** to ask for the frame closest to the center.
3. Click **Step** once for each node. After **Take photo**, zoom in on the numbered image. After **Copilot**, compare the highlighted targets with the response. After **Plan motion**, inspect the trajectory, coordinates and yaw. The next steps pick and place the part.
4. Shuffle again and choose **Run workflow**. The target and required wrist angle depend on the new image. Switch to [By shape](http://127.0.0.1:4288/physical.html?demo=formas&lang=en) for twenty parts of the same color or [By color](http://127.0.0.1:4288/physical.html?demo=color&lang=en) for five large blocks.

Click any node to edit it. The side panel edits the first Copilot node. The folder menu lets you import and export workflows, lift without placing, inspect only or sort three parts with three independent queries. Templates replace the current workflow. The browser remembers edits per demo. Changing language reloads the scene. The gallery holds up to 20 photos until reload, so download any images you want to keep.

## Choose a model

Open **Model settings** next to the Copilot selector. **Codex** uses your local sign-in and the default model unless you enter another ID. For **NVIDIA Cosmos**, select a local NIM preset or the NVIDIA catalog. You need a running service and, where required, an API key. For **Other server**, supply the base URL of a vision-capable Chat Completions endpoint. Use HTTPS for remote providers. Local HTTP works on localhost or 127.0.0.1.

Use **List models** or enter the precise model ID, then **Save and use**. Provider configuration lives in the server process. Exported workflows contain prompts and model references and exclude keys and endpoint URLs. Check the recipient under the prompt before running. Each inference sends a numbered JPEG and instructions to the chosen provider and may count toward your usage. Mixed 50 includes close-ups in the same JPEG. The model must return JSON with a short `answer` and an ordered array of integer `ids`. The built-in prompt describes the format. Local vision uses simple shape, color and location filters without AI.

## How the workflow works

| Node | Output or action |
| --- | --- |
| Move robot | Moves the simulated tool center to a specified position in the robot base frame. |
| Take photo | Captures the virtual D405 view at 640 × 480 and stores a reference in `$foto.handle`. |
| Copilot | Resolves numbered parts selected by the model to measured targets in `$vision`. |
| Plan motion | Selects the requested result by rank, calculates the approach and wrist angle, checks reach and stores `$plan`. |
| Pick part | Follows the plan, closes the fingers and lifts the selected part. |
| Place part | Aligns the part with a free or specified slot in the three-position tray. |

The frame is segmented from pixels. Camera projection and known part heights give metric coordinates. Mixed 50 estimates orientation from silhouette fits. Plan motion uses inverse kinematics and checks the scene revision. It stops on an empty target list or an unreachable path. A result rank of 1 means the first returned target, regardless of the number printed on that part.

This is a kinematic simulation with a single layer of parts, a simulated grasp and a known support plane. It does not simulate full contact forces or collision planning for stacked objects and has no hardware control. See [SimReady asset provenance](../assets/nvidia/NOTICE.md). The editor at [Easy Twin](http://127.0.0.1:4288/index.html?lang=en) also supports scene cameras and `camera.capture`. The robot workflow nodes are specific to Physical AI. Some specialized editor content remains in Spanish.

The included MP4 records the three workflows. Current vision nodes send still images. For video input, see the NVIDIA references for [Cosmos Reason 2](https://huggingface.co/nvidia/Cosmos-Reason2-8B) and [Cosmos 3 Reasoner](https://docs.nvidia.com/nim/vision-language-models/1.7.0/examples/cosmos-reason3/api.html).

## Development

The compiled app runs from `dist` with the Node server. In the source checkout, install the locked dependencies with pnpm, run `node scripts/build.mjs` for both views or `node scripts/build-physical.mjs` for just the demos, then `node --test "tests/physical/*.mjs"` for the offline checks. The browser checks in `tests/physical/*.cjs` use Playwright and Chrome with a local server on port 4288. They run with offline filters or a mock provider.
