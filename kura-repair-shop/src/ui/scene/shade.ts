/** 光の届かない画素や、光に背を向けた画素では、その灯りと影の計算を省く。足しても零の分だけなので、絵は変わらない。素材を作る前に一度だけ読み込む */
import * as THREE from 'three';

const KEY = 'lights_fragment_begin', CALL = /\n(\s*)RE_Direct\( directLight,/g, CAST = /\( directLight\.visible && receiveShadow \)/g, was = THREE.ShaderChunk[KEY];
const HEAD = `#define FACING( d ) ( dot( geometryNormal, d ) > 0.0 || dot( geometryClearcoatNormal, d ) > 0.0 )
#define LIT_ONLY( l ) if ( l.color.r + l.color.g + l.color.b > 0.0 && FACING( l.direction ) )
`;
if (!was.includes('LIT_ONLY')) THREE.ShaderChunk[KEY] = HEAD + was.replace(CAST, '( directLight.visible && receiveShadow && FACING( directLight.direction ) )').replace(CALL, '\n$1LIT_ONLY( directLight ) RE_Direct( directLight,');
