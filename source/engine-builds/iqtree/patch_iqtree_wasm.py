#!/usr/bin/env python3
"""Minimal source patches so IQ-TREE 3 compiles to WebAssembly with Emscripten.

Each patch replaces one exact snippet; the script stops if a snippet is not
found exactly once, so it never silently patches the wrong place.
Usage: python3 patch_iqtree_wasm.py /path/to/iqtree3
"""
import sys, pathlib

root = pathlib.Path(sys.argv[1])

PATCHES = [
    # 1. Emscripten produces 32-bit WebAssembly (wasm32). IQ-TREE refuses 32-bit
    #    builds, but its code still supports them via the BINARY32 define.
    ("CMakeLists.txt",
     'if(CMAKE_SIZEOF_VOID_P EQUAL 4 OR IQTREE_FLAGS MATCHES "m32")\n    error("32-bit compilation is not supported")',
     'if(EMSCRIPTEN)\n    set (BINARY32 "TRUE")\n    add_definitions(-DBINARY32)\n    message("Target binary : wasm32 (Emscripten)")\n'
     'elseif(CMAKE_SIZEOF_VOID_P EQUAL 4 OR IQTREE_FLAGS MATCHES "m32")\n    error("32-bit compilation is not supported")'),
    # 2. Emscripten has its own linker; skip the host lld requirement.
    ("CMakeLists.txt",
     'if (CLANG AND UNIX AND NOT APPLE AND NOT __ARM_NEON)\n    find_program(LLD_EXECUTABLE',
     'if (CLANG AND UNIX AND NOT APPLE AND NOT __ARM_NEON AND NOT EMSCRIPTEN)\n    find_program(LLD_EXECUTABLE'),
    # 3. No CPUID instruction in WebAssembly: report the SSE level we compiled for.
    ("vectorclass/instrset_detect.cpp",
     'static inline void cpuid (int output[4], int functionnumber) {\t\n#if defined(__GNUC__)',
     'static inline void cpuid (int output[4], int functionnumber) {\t\n#if defined(__EMSCRIPTEN__)\n'
     '   output[0] = output[1] = output[2] = output[3] = 0;\n#elif defined(__GNUC__)'),
    ("vectorclass/instrset_detect.cpp",
     'static inline int64_t xgetbv (int ctr) {\t\n#if (defined (_MSC_FULL_VER)',
     'static inline int64_t xgetbv (int ctr) {\t\n#if defined(__EMSCRIPTEN__)\n   return 0;\n#elif (defined (_MSC_FULL_VER)'),
    ("vectorclass/instrset_detect.cpp",
     '#if defined( __ARM_NEON )\n    iset = 6;                                              // no SSE4.2 for sse2neon.h\n#else',
     '#if defined( __EMSCRIPTEN__ )\n    iset = INSTRSET;                                       // WebAssembly SIMD: SSE level emulated by Emscripten\n'
     '#elif defined( __ARM_NEON )\n    iset = 6;                                              // no SSE4.2 for sse2neon.h\n#else'),
    ("pll/hardware.c",
     '#elif !defined (__ARM_NEON)\n\t*eax = op;',
     '#elif defined(__EMSCRIPTEN__)\n  *eax = *ebx = *ecx = *edx = 0;\n#elif !defined (__ARM_NEON)\n\t*eax = op;'),
    # 3b. WebAssembly has no MXCSR control register. Emscripten provides
    #     _mm_getcsr (fixed value) but not _mm_setcsr. A no-op is safe only when
    #     vectorclass uses real SSE4.1 rounding instructions (INSTRSET >= 5),
    #     so require that at compile time.
    ("vectorclass/instrset.h",
     '#endif // INSTRSET\n\n#if INSTRSET >= 8 && !defined(__FMA__)',
     '#endif // INSTRSET\n\n#if defined(__EMSCRIPTEN__)\n#if INSTRSET < 5\n'
     '#error "WebAssembly build of IQ-TREE needs -msse4.1 or higher (no MXCSR rounding modes in wasm)"\n#endif\n'
     'static inline void _mm_setcsr(unsigned int) {}       // no MXCSR in WebAssembly; denormals are always computed exactly\n'
     '#endif\n\n#if INSTRSET >= 8 && !defined(__FMA__)'),
    # 3c. Same for PLL (C code): it switches on flush-to-zero via MXCSR.
    ("pll/utils.c",
     '#if !defined(__ARM_NEON) // flush zero always on in NEON\n  _mm_setcsr(',
     '#if !defined(__ARM_NEON) && !defined(__EMSCRIPTEN__) // flush zero always on in NEON\n  _mm_setcsr('),
    # 3d. x86 bit-manipulation inline assembly in vectorclass -> compiler builtins.
    ("vectorclass/vectori128.h",
     '    __asm("popcnt %1, %0" : "=r"(r) : "r"(a) : );',
     '#if defined(__EMSCRIPTEN__)\n    r = __builtin_popcount(a);\n#else\n    __asm("popcnt %1, %0" : "=r"(r) : "r"(a) : );\n#endif'),
    ("vectorclass/vectori128.h",
     '    __asm("bsfl %1, %0" : "=r"(r) : "r"(a) : );',
     '#if defined(__EMSCRIPTEN__)\n    r = __builtin_ctz(a);\n#else\n    __asm("bsfl %1, %0" : "=r"(r) : "r"(a) : );\n#endif'),
    ("vectorclass/vectori128.h",
     '    __asm("bsrl %1, %0" : "=r"(r) : "r"(a) : );',
     '#if defined(__EMSCRIPTEN__)\n    r = 31 - __builtin_clz(a);\n#else\n    __asm("bsrl %1, %0" : "=r"(r) : "r"(a) : );\n#endif'),
    # 5. Upstream bug in the 32-bit-only code path: the memory check uses
    #    'mem_size' outside the block where it is declared. Move it inside.
    ("main/phylotesting.cpp",
     '            outError("Memory required exceeds your computer RAM size!");\n        }\n    }\n'
     '#ifdef BINARY32\n    if (mem_size >= 2000000000) {\n        outError("Memory required exceeds 2GB limit of 32-bit executable");\n    }\n#endif\n',
     '            outError("Memory required exceeds your computer RAM size!");\n        }\n'
     '#ifdef BINARY32\n        if (mem_size >= 2000000000) {\n            outError("Memory required exceeds 2GB limit of 32-bit executable");\n        }\n#endif\n    }\n'),
    # 4. x86 popcnt inline assembly -> compiler builtin.
    ("tree/phylokernel.h",
     'inline UINT fast_popcount(Vec8ui &x) {\n#if (defined (__GNUC__) || defined(__clang__)) && !defined(__ARM_NEON)',
     'inline UINT fast_popcount(Vec8ui &x) {\n#if defined(__EMSCRIPTEN__)\n'
     '    MEM_ALIGN_BEGIN uint64_t vec[4] MEM_ALIGN_END;\n    x.store_a(vec);\n'
     '    return (UINT)(__builtin_popcountll(vec[0]) + __builtin_popcountll(vec[1]) + __builtin_popcountll(vec[2]) + __builtin_popcountll(vec[3]));\n'
     '#elif (defined (__GNUC__) || defined(__clang__)) && !defined(__ARM_NEON)'),
]

for rel, old, new in PATCHES:
    p = root / rel
    with open(p, newline="") as f:          # keep the file's own line endings
        text = f.read()
    if "\r\n" in text:                      # file uses Windows line endings
        old, new = old.replace("\n", "\r\n"), new.replace("\n", "\r\n")
    if new in text:
        print(f"already patched: {rel}")
        continue
    n = text.count(old)
    if n != 1:
        sys.exit(f"ERROR: expected 1 match in {rel}, found {n}:\n{old[:120]}")
    with open(p, "w", newline="") as f:
        f.write(text.replace(old, new))
    print(f"patched: {rel}")
