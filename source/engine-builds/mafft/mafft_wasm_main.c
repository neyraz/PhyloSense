/*
 * One WebAssembly module holding the MAFFT programs that the `mafft` script
 * uses for the standard strategies (auto, L/G/E-INS-i, FFT-NS-1/2, FFT-NS-i).
 *
 * usage: mafft-wasm <program> <stdin-file> <stdout-file> [program arguments...]
 *
 * Runs one program with stdin/stdout redirected to files, exactly like the
 * script's  "$prefix/<program>" args < infile > outfile.  The JavaScript driver
 * starts a fresh module instance for every program call, so MAFFT's global
 * variables always start clean, and copies the working files between calls.
 */
#include <stdio.h>
#include <string.h>

int countlen_main(int argc, char *argv[]);
int tbfast_main(int argc, char *argv[]);
int disttbfast_main(int argc, char *argv[]);
int dndpre_main(int argc, char *argv[]);
int dvtditr_main(int argc, char *argv[]);
int f2cl_main(int argc, char *argv[]);

static const struct { const char *name; int (*run)(int, char **); } programs[] = {
    {"countlen", countlen_main},
    {"tbfast", tbfast_main},
    {"disttbfast", disttbfast_main},
    {"dndpre", dndpre_main},
    {"dvtditr", dvtditr_main},
    {"f2cl", f2cl_main},
};

int main(int argc, char *argv[])
{
    if (argc < 4) {
        fprintf(stderr, "usage: %s program stdin-file stdout-file [arguments]\n", argv[0]);
        return 2;
    }
    for (size_t i = 0; i < sizeof(programs) / sizeof(programs[0]); i++) {
        if (strcmp(argv[1], programs[i].name) != 0) continue;
        if (!freopen(argv[2], "r", stdin)) { perror(argv[2]); return 2; }
        if (!freopen(argv[3], "w", stdout)) { perror(argv[3]); return 2; }
        argv[3] = argv[1];                        /* the program sees its own name as argv[0] */
        int status = programs[i].run(argc - 3, argv + 3);
        fflush(stdout);
        return status;
    }
    fprintf(stderr, "unknown MAFFT program: %s\n", argv[1]);
    return 2;
}
