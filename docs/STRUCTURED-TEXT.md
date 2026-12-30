# Structured Text in Easy Twin

[Open the editor](https://untxen.github.io/one-shot-digital-twin/?program=st&example=block&lang=en) · [Try the guided exercise](https://untxen.github.io/one-shot-digital-twin/?guide=function-block&lang=en) · [Download the two-head example](../examples/BatchFilling.st)

Choose **Structured Text** on the main toolbar. An editor opens below the 3D viewport with a source pane, test inputs, outputs and a variable monitor. The expand button gives the code more space. Drag the divider to adjust the panes. At any time you can use **All tools** to find programming, robot, physics and plant functions.

## Run two motors

1. Select **FB · Two motors with delay**. It defines `Feeder` once and declares `first` and `second` as separate instances. Each contains a `TON` timer.
2. Keep the period at 100 ms. Set `startA` to `true` and `startB` to `false`. Select **Reset** and then **Run ST** three times. Watch `first.delay.ET` in **Variable monitor**.
3. Switch `startB` on with its checkbox. Run three more scans. Switch `startA` off. On the next scan only motor B runs.
4. Choose **Cyclic** to continue scanning automatically and **Pause** to inspect a value. Edits to the source, period or JSON pause cyclic mode. Editing the source resets the interpreter. Changing test inputs preserves the program state.

| Scan | `first.delay.ET` | `second.delay.ET` | `motorA` | `motorB` |
| --- | --- | --- | --- | --- |
| 1 | 100 ms | 0 ms | FALSE | FALSE |
| 2 | 200 ms | 0 ms | FALSE | FALSE |
| 3 | 300 ms | 0 ms | TRUE | FALSE |
| 4 | 300 ms | 100 ms | TRUE | FALSE |
| 6 | 300 ms | 300 ms | TRUE | TRUE |
| 7 | 0 ms | 300 ms | FALSE | TRUE |

The first active scan advances the timer by one period. The period is simulated time. The browser schedules at most 20 cyclic scans per second and can slow down under load. Periods below 50 ms still advance the program by the specified amount. The preview affects only local variables.

## Edit, navigate and diagnose

| Action | How |
| --- | --- |
| Complete an identifier or insert a snippet | Type in the editor or use **Ctrl+Space**. Use ↑ and ↓ and confirm with **Enter** or **Tab**. |
| Explore the members of a block | Type `first.` or `delay.` in its scope. For a call, start typing `first(`. |
| Locate a declaration | Place the caret on a variable, custom block type or instance member. Press **F12**. |
| Search symbols or jump to a line | Click **Symbols** or press **Ctrl+Shift+O**. Enter a block name, a variable name, a type, or `:12` for line 12. |
| Inspect an error | Click the diagnostic below the code. It selects the source location of the first detected error. Correct it to continue checking. |
| Run a single scan | **Ctrl+Enter** or **Run ST** |
| Load or save source | **Ctrl+O** opens a local `.st` or `.txt` file. **Ctrl+S** downloads the current source. |

Try changing `running := delay.Q;` to `running := delay.ET;`. The destination expects a Boolean and elapsed time has type `TIME`. Restore `.Q` to make the program valid. The editor checks declarations, types and block arguments even in conditional branches you have yet to run. Division by zero and range errors can also occur during a scan. A failed scan leaves the previous committed state intact.

The editor keeps its draft while the current page is open. Save a `.st` file before reloading. The file contains source code. Save the workflow to keep input mappings and the scan period with the code.

## Test a filling station

Open [BatchFilling.st](../examples/BatchFilling.st) in the editor. Set the period to 100 ms. In **Inputs · JSON**, enter the following object.

```json
{"lineEnabled": true, "sensorA": true, "sensorB": true, "clearBatch": false}
```

Run five scans. Heads A and B fill for 300 and 500 ms respectively. The counter `filled` reaches 1 on scan 3 and 2 on scan 5. Leaving the sensors on holds the count at 2. Clear the sensors for one scan before presenting new bottles. Set `clearBatch` for one scan to reset the counters. The station reports `state` as 0 for disabled or reset, 1 for filling, 2 for complete, and 3 for waiting.

## Use the program in a workflow

1. Choose **Add ST node**. The workflow editor opens the inserted node. Under **Store result in**, enter `batch`. Choose **Apply**.
2. Use a workflow input such as `{"sensorA":"$presence.value","sensorB":false}` when a preceding node has stored a digital sensor reading in `presence`. The node editor keeps these references when you open **Open ST editor** and run local tests with literal values.
3. A condition can compare `$batch.filled` with 2. Route its true branch to the next simulated operation. Route the other branch through a wait and back to the same ST node, with a bounded repeat count. Each visit to that node advances the program by one scan. A workflow wait alone does not advance its timers.
4. Use **Step** to inspect **Outputs** and **Latest assignments**. The result shows time spent executing the node separately from simulated time. Opening the eye icon returns to the last result from each node.
5. For robot-specific logic select the robot first, open **Robot workflow** and add the ST node to that graph. Save the scene to keep the bound workflow with the robot. General workflows can also be exported as JSON.

A workflow run keeps separate memory for each ST node and each function block instance. A fresh workflow run starts from the declarations. The editor preview and a running workflow have independent state.

## Language and limits

- One `PROGRAM` and up to 32 custom `FUNCTION_BLOCK` definitions. Use `VAR_INPUT`, `VAR_OUTPUT` and `VAR` with `END_VAR`. Declare typed variables with optional constant initial values. Identifiers are case insensitive.
- Types include `BOOL`, `INT`, `DINT`, `REAL`, `LREAL` and `TIME`. Inputs accept JSON booleans and numbers. Declared Boolean inputs also accept numeric bits 0 and 1. Supply time as whole milliseconds in JSON and use literals such as `T#1s250ms` in source.
- Control flow includes `IF`, `ELSIF`, `ELSE` and `CASE` with integer lists or ranges. Expressions support arithmetic, comparisons, `MOD`, `AND`, `OR`, `XOR`, `NOT`, `ABS`, `MIN`, `MAX` and `LIMIT`.
- `TON` and `TOF` use `IN`, `PT`, `Q` and `ET`. `R_TRIG` and `F_TRIG` use `CLK` and `Q`. `CTU` uses `CU`, `R`, `PV`, `Q` and `CV`. Connect inputs with `:=` and outputs with `=>` or read a public member after the call.
- Declared source supports 65,536 characters and 16,384 tokens. Legacy statement lists support 8,192 characters and 1,024 tokens. Each unit can contain up to 256 declarations. A program accepts up to 64 external inputs and 128 block instances. A scan allows up to 20,000 instructions and 100,000 expression evaluations. The scan period ranges from 1 to 60,000 whole milliseconds.
- Easy Twin runs a bounded subset of Structured Text for simulation. It does not provide complete IEC 61131-3 compatibility, a hard real-time scheduler, native PLC compilation or deployment to hardware. Use workflow nodes for loops. Arrays, strings and recursive calls are unsupported.
