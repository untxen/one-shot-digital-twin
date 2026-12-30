"""Windows launch adapter for cuRobo v0.9.0, using NVIDIA's cuda.bindings.

The local Python worker uses the CUDA Driver API and NVRTC directly instead
of relying on the optional cuda.core front end. All kernels, optimizers and
collision checks come from the installed cuRobo package. Only the worker
process uses this adapter. It does not modify any installed package.
"""

import ctypes
from dataclasses import dataclass
from types import SimpleNamespace

import numpy as np
import torch
from cuda.bindings import driver, nvrtc

_context = None


def _call(fn, *args):
    status, *out = fn(*args)
    if int(status):
        raise RuntimeError(f"{fn.__name__}: {status!r}")
    return out[0] if out else None


class Device:
    def set_current(self):
        global _context
        torch.cuda.init()
        torch.cuda.set_device(torch.cuda.current_device())
        _context = _call(driver.cuCtxGetCurrent)
        major, minor = torch.cuda.get_device_capability()
        self.arch = f"{major}{minor}"

    def create_stream(self, wrapped):
        # Borrow the calling PyTorch stream. cuRobo controls CUDA graph capture.
        _, stream = wrapped.__cuda_stream__()
        return SimpleNamespace(handle=driver.CUstream(stream))


@dataclass
class ProgramOptions:
    arch: str
    std: str
    include_path: list
    ftz: bool
    fma: bool
    prec_div: bool
    prec_sqrt: bool
    lineinfo: bool
    device_code_optimize: bool = True
    debug: bool = False

    def flags(self):
        options = [f"--gpu-architecture={self.arch}", f"--std={self.std}"]
        options.extend(f"--include-path={p}" for p in self.include_path)
        for flag, value in (("ftz", self.ftz), ("fmad", self.fma),
                            ("prec-div", self.prec_div), ("prec-sqrt", self.prec_sqrt)):
            options.append(f"--{flag}={str(value).lower()}")
        if self.lineinfo:
            options.append("--generate-line-info")
        if self.debug:
            options.append("--device-debug")
        return [s.encode() for s in options]


class Program:
    def __init__(self, source, code_type, options):
        if code_type != "c++":
            raise ValueError("cuRobo requires CUDA C++")
        self.source, self.flags = source.encode(), options.flags()

    def compile(self, target, name_expressions):
        # PyTorch's autograd workers may not have a driver context bound yet.
        _call(driver.cuCtxSetCurrent, _context)
        if target != "cubin" or len(name_expressions) != 1:
            raise ValueError("Expected one cuRobo kernel per CUBIN")
        name = name_expressions[0].encode()
        prog = _call(nvrtc.nvrtcCreateProgram, self.source, b"r03.cu", 0, [], [])
        try:
            _call(nvrtc.nvrtcAddNameExpression, prog, name)
            status, = nvrtc.nvrtcCompileProgram(prog, len(self.flags), self.flags)
            if int(status):
                log = bytes(_call(nvrtc.nvrtcGetProgramLogSize, prog))
                _call(nvrtc.nvrtcGetProgramLog, prog, log)
                raise RuntimeError(log.decode(errors="replace").strip(chr(0)))
            symbol = _call(nvrtc.nvrtcGetLoweredName, prog, name)
            binary = bytes(_call(nvrtc.nvrtcGetCUBINSize, prog))
            _call(nvrtc.nvrtcGetCUBIN, prog, binary)
            data = np.frombuffer(binary, dtype=np.uint8)
            module = _call(driver.cuModuleLoadData, data.ctypes.data)
            return _Module(module, name, symbol)
        finally:
            _call(nvrtc.nvrtcDestroyProgram, prog)


@dataclass
class _Module:
    module: object
    name: bytes
    symbol: bytes

    def get_kernel(self, name):
        if name.encode() != self.name:
            raise ValueError("Unexpected kernel name")
        function = _call(driver.cuModuleGetFunction, self.module, self.symbol)
        count = _call(driver.cuFuncGetParamCount, function)
        sizes = []
        for i in range(count):
            status, _, size = driver.cuFuncGetParamInfo(function, i)
            if int(status) or size not in (1, 2, 4, 8):
                raise ValueError(f"Unknown parameter {i} of {name}")
            sizes.append(size)
        return SimpleNamespace(_handle=function, sizes=sizes, module=self)


@dataclass
class LaunchConfig:
    grid: object
    block: object
    shmem_size: int = 0


def _dims(value):
    dims = tuple(value) if isinstance(value, (tuple, list)) else (value,)
    return dims + (1,) * (3 - len(dims))


_INT = {1: ctypes.c_uint8, 2: ctypes.c_uint16, 4: ctypes.c_uint32, 8: ctypes.c_uint64}
_FLOAT = {4: ctypes.c_float, 8: ctypes.c_double}


def launch(stream, config, kernel, *args):
    # Query the device ABI instead of guessing pointer widths from argument values.
    types = tuple((_FLOAT if isinstance(a, (float, np.floating)) else _INT)[n]
                  for a, n in zip(args, kernel.sizes, strict=True))
    values = tuple(a.item() if isinstance(a, np.generic) else a for a in args)
    _call(driver.cuLaunchKernel, kernel._handle, *_dims(config.grid), *_dims(config.block),
          config.shmem_size, stream.handle, (values, types), 0)
