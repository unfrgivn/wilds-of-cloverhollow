import * as T from 'three';

// One shared wind. `aSway` is how far a vertex may move; gusts travel across the
// world. Every surface that uses it keeps its own upward normal on both faces,
// because leaves let light through.
const wind = {value: 0};
export const updateWind = t => { wind.value = t; };

const GUST = `
  #include <begin_vertex>
  #ifdef USE_INSTANCING
    vec3 root=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;
  #else
    vec3 root=(modelMatrix*vec4(position,1.)).xyz;
  #endif
  float gust=.55+.45*sin(root.x*.16+root.z*.11-uWind*.7);
  transformed.x+=aSway*gust*(.7*sin(uWind*1.5+root.x*.6+root.z*.4)+.3*sin(uWind*3.7+root.z*1.9));
  transformed.z+=aSway*gust*.55*cos(uWind*1.2+root.x*.8);`;
export function sway(material) {
  material.onBeforeCompile = shader => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'uniform float uWind; attribute float aSway;\n' + shader.vertexShader.replace('#include <begin_vertex>', GUST);
    shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n normal=normalize(vNormal);');
  };
  material.customProgramCacheKey = () => 'cloverhollow-sway';
  return material;
}

// Leaves keep their own green in the shade instead of greying to lilac. A tree
// (`aCrown` is the height of its crown, 0 for anything small) draws its crown
// down onto its stump when it would stand between the reader and the page.
export function leafSway(material) {
  sway(material); const bend = material.onBeforeCompile;
  material.onBeforeCompile = shader => {
    bend(shader);
    shader.vertexShader = 'attribute float aCrown;\n' + shader.vertexShader.replace('#include <project_vertex>', `
      #ifndef USE_INSTANCING
        if(aCrown>0.) {
          vec3 seen=(modelViewMatrix*vec4(0.,aCrown,0.,1.)).xyz; seen.x*=.5;
          transformed=mix(vec3(0.,min(transformed.y,.7),0.),transformed,transformed.y<.7 ? 1. : max(.002,smoothstep(7.4,8.5,length(seen))));
        }
      #endif
      #include <project_vertex>`);
    shader.fragmentShader = shader.fragmentShader.replace('( .12 + .2 * smoothstep( .0, .2, ( bare.g - bare.r ) / bare.g ) )', '.08');
  };
  material.customProgramCacheKey = () => 'cloverhollow-leaf';
  return material;
}
