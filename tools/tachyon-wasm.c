#include "tachyon.h"
#include "parse.h"

int render_tachyon(int width, int height, unsigned char *pixels) {
    rt_initialize_nompi();

    SceneHandle scene = rt_newscene();
    int result = readmodel("scene.dat", scene);
    if (result == PARSENOERR) {
        rt_resolution(scene, width, height);
        rt_outputfile(scene, "");
        rt_rawimage_rgb24(scene, pixels);
        rt_set_numthreads(scene, 1);
        rt_shadermode(scene, RT_SHADER_FULL);
        rt_shadow_filtering(scene, 0);
        rt_renderscene(scene);
    }
    rt_deletescene(scene);
    rt_finalize();

    return result;
}
