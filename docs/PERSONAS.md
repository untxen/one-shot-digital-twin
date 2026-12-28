# Personas en Easy Twin

En el panel de personas puedes elegir **Hombre** o **Mujer** y ajustar la **altura con casco** de 140 a 215 cm. La regla de la vista previa te permite comparar las figuras a la misma escala. Arrastra para girar el modelo, usa las flechas del teclado para verlo de lado o pulsa **Inicio** para restaurar el ángulo.

La altura se mide desde la suela hasta el punto más alto del casco en posición erguida. El control cambia la escala del conjunto, incluidas las extremidades, el calzado y el uniforme. Cada opción conserva sus propias proporciones de adulto.

## Movimientos

La vista previa se mueve en el sitio. Al añadir la persona, pulsa **Reproducir** en la línea de tiempo para verla en la escena. El multiplicador de velocidad admite valores de 0,25× a 2×.

| Acción | Qué se ve en la escena |
|---|---|
| De pie | Respiración y cambios suaves de apoyo. |
| Caminar | Pasos con balanceo de los brazos. |
| Correr | Zancadas con una fase en el aire. |
| Saludar | La persona levanta la mano y saluda. |
| Inspeccionar | El torso y la mirada acompañan el gesto de revisión. |
| Levantar | La persona se agacha, aproxima ambas manos y se incorpora. El gesto se realiza sin carga. |

Para caminar o correr, elige un **recorrido** de hasta 20 m en un pasillo despejado. A 0 m, la figura se mueve en el sitio. Con distancia positiva avanza, da la vuelta y regresa. Es una trayectoria programada. Comprueba que no pase por el interior de otras máquinas.

En una visita compartida también puedes elegir **Robot**, **Hombre** o **Mujer** en **Mi avatar**. La altura de una persona ajusta el punto de vista y el tamaño que ve el otro visitante.

## Geometría y esqueleto

Los dos archivos GLB contienen la figura vestida, los colores por vértice, un esqueleto y los pesos de deformación. Los [movimientos de Easy Twin](../src/people/person-motion.js) se calculan al reproducir la escena. Para crear tus propias animaciones, puedes abrir cualquiera de los GLB en un editor que admita glTF con esqueleto.

| Archivo | Vértices | Triángulos | Altura de referencia con casco |
|---|---:|---:|---:|
| [Operario](../assets/people/operario.glb) | 21 930 | 37 506 | 1,841 m |
| [Operaria](../assets/people/operaria.glb) | 22 381 | 38 324 | 1,731 m |

En el archivo se usan metros, con Y hacia arriba y la cara orientada hacia +Z. El [cargador](../src/people/person.js) adapta la figura al eje vertical y a la unidad de la escena. Hay 25 nodos de articulación con un máximo de cuatro influencias por vértice.

| Parte | Nombres |
|---|---|
| Tronco | `Hips`, `Spine`, `Chest`, `Neck`, `Head` |
| Brazo de cada lado | `Shoulder`, `Arm`, `ForeArm`, `Hand` |
| Pierna de cada lado | `UpLeg`, `Leg`, `Foot`, `ToeBase` |
| Contactos por lado | `Heel`, `ToeTip` |

Las extremidades llevan el prefijo `Left` o `Right`. Por ejemplo, `LeftForeArm` corresponde al antebrazo izquierdo. Los puntos de contacto del talón y de la puntera permiten resolver la cinemática de apoyo del pie. Los dedos de cada mano tienen una posición relajada fija.

## Procedencia

Los recursos base de [MakeHuman Community](https://static.makehumancommunity.org/about/license.html) se distribuyen bajo [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/). Se han utilizado los siguientes recursos en la preparación de ambos GLB.

- Del [repositorio de MakeHuman, revisión a8bc2d54](https://github.com/makehumancommunity/makehuman/tree/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data) proceden la malla `3dobjs/base.obj`, los modificadores de adulto de `targets/macrodetails`, los ojos `eyes/high-poly`, el material de ojo marrón y los archivos `rigs/default.mhskel` y `rigs/default_weights.mhw`.
- De [MakeHuman System Assets](https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html) proceden el uniforme `male_worksuit01`, adaptado a ambos cuerpos, y los colores de piel `young_caucasian_male` y `young_caucasian_female`. Los materiales se muestrearon en los vértices para evitar descargas de texturas en la aplicación.
- Para Easy Twin se adaptaron la jerarquía, los pesos y las manos. Se añadieron cascos con visera, ventilación y ajuste posterior, botas de seguridad con suela de relieve, bandas de alta visibilidad, identificadores ficticios, cabello, cejas y detalles de los ojos. Las animaciones son propias.

## Verificación

Ambos archivos pasaron [Khronos glTF Validator](https://github.com/KhronosGroup/glTF-Validator) 2.0.0-dev.3.10 sin errores ni avisos. Desde la raíz del proyecto, `node tests/people/testmotion.mjs` comprueba las posturas y el apoyo, `node tests/people/testperson.mjs` comprueba la deformación y la escala y `node tests/people/testpeople.mjs` prueba el panel de configuración.
