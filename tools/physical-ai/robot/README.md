# R03 motion planning

The worker loads [NVIDIA cuRobo v0.9.0](https://github.com/NVlabs/curobo/releases/tag/v0.9.0)
on the local GPU. Planning uses no external service. The first run may take
longer while NVIDIA Warp and NVRTC compile the installed solver's kernels.
The worker keeps the planner in memory for subsequent requests.

The supported scene is the Nova Cola R03 simulation, with the original FANUC
M-710iC/50E, the four or six suction cups (both use the six-cup collision envelope), the added wrist camera, the CV-03 belt
and the empty pallet slot. The contact point is the centre of the carton's top
face. Positions are metres in R03's base frame. Joint angles and yaw are in
degrees. Zero yaw puts the carton's long edge along the conveyor.

The solver receives the live six-axis state, a measured grasp pose, the slot
pose, and oriented cuboids for the surrounding equipment. Cell-specific
clearance waypoints guide the transfer. Each segment must solve on CUDA,
with joint and collision checks. After pickup, the carton moves from the
stationary collision scene to the tool. A separate box intersection check
tests the carried load against obstacles at each sampled pose. A failed
segment cancels the entire plan.

Collision spheres approximate the arm and tool. The velocity and effort
fields are simulation parameters. This model does not certify physical
clearance or actuator limits. There is no hardware command interface.

## Windows runtime

The tested environment uses Python 3.12, PyTorch 2.10.0+cu130, Warp 1.20.1,
CUDA Bindings 13.5.1, CUDA Runtime 13.5.76 and NVRTC 13.5.79. The
[upstream installation guide](https://nvlabs.github.io/curobo/latest/getting-started/installation.html)
targets Linux. Easy Twin's Windows worker uses its own launch adapter for
the CUDA Driver API and NVRTC through [NVIDIA CUDA Python](https://github.com/NVIDIA/cuda-python).
The adapter supplies the kernel launch functions expected by the pinned
cuRobo package in the isolated worker process. It leaves installed packages
and device policy unchanged. The solver code and CUDA kernels come from
cuRobo. No planner code or weights are loaded from browser input.

## Tests

From the repository root in PowerShell, run the deterministic checks in
the local Python environment. The optional second command requires an
actual NVIDIA GPU and exercises the complete planner with a fixture.

```powershell
Push-Location tools/physical-ai
try {
    & ../../.r03/py312/Scripts/python.exe -X utf8 -m unittest -v robot.test_r03
    $env:R03_CUDA_TEST = '1'
    & ../../.r03/py312/Scripts/python.exe -X utf8 -m unittest -v robot.test_r03.R03.test_cuda
} finally {
    Remove-Item Env:R03_CUDA_TEST -ErrorAction SilentlyContinue
    Pop-Location
}
```

The [FANUC model](https://huggingface.co/datasets/nvidia/isaacsim-assets/tree/c74182d26508a5dcc5fffe8c0915d95f01a19947/fanuc_m710ic_50e)
is © NVIDIA Corporation, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
The conversion to URDF preserves the joint frame signs and adds the R03 TCP.
See [plant asset credits](../../../assets/plant/simready.txt). The separately
installed [cuRobo code](https://github.com/NVlabs/curobo/blob/v0.9.0/LICENSE)
is under Apache 2.0. No endorsement by NVIDIA is implied.
