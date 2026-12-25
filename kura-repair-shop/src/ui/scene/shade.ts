/** 光の届かない画素では、その灯りの計算を省く。足しても零の分だけなので、絵は変わらない。素材を作る前に一度だけ読み込む */
import * as THREE from 'three';

const KEY = 'lights_fragment_begin', CALL = /\n(\s*)RE_Direct\( directLight,/g, was = THREE.ShaderChunk[KEY];
if (!was.includes('LIT_ONLY')) THREE.ShaderChunk[KEY] = `#define LIT_ONLY( c ) if ( c.r + c.g + c.b > 0.0 )\n${was.replace(CALL, '\n$1LIT_ONLY( directLight.color ) RE_Direct( directLight,')}`;
