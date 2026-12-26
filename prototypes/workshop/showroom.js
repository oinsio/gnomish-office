// Подиум витрин: свет, пол и камера. Его показывают gnomes.js и kittens.js.
import * as THREE from 'three';import {OrbitControls} from 'three/addons/controls/OrbitControls.js';import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js';
export const r=new THREE.WebGLRenderer({antialias:true});r.setPixelRatio(Math.min(devicePixelRatio,2));r.shadowMap.enabled=true;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;document.body.prepend(r.domElement);
export const s=new THREE.Scene();s.background=new THREE.Color('#0d1526');s.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;s.environmentIntensity=.35;s.add(new THREE.HemisphereLight('#fff1de','#6a5a78',1.35));
const sun=new THREE.DirectionalLight('#ffe2b8',2.7);sun.position.set(3,5,5);sun.castShadow=true;sun.shadow.mapSize.set(4096,4096);Object.assign(sun.shadow.camera,{left:-8,right:8,top:5,bottom:-5});sun.shadow.bias=-.0006;sun.shadow.normalBias=.02;const rim=new THREE.DirectionalLight('#5fd0ff',1.6);rim.position.set(-3,3,-4);
const floor=new THREE.Mesh(new THREE.CircleGeometry(14,96).rotateX(-Math.PI/2),new THREE.MeshStandardMaterial({color:'#1a2438',roughness:.9}));floor.receiveShadow=true;s.add(sun,rim,floor);
export const cam=new THREE.PerspectiveCamera(30,1,.05,60),ctl=new OrbitControls(cam,r.domElement);Object.assign(ctl,{enableDamping:true,minDistance:1.2,maxDistance:30,maxPolarAngle:1.55});
// Слева стоит панель с выбором, поэтому середина сцены сдвинута вправо на половину её ширины.
export const PANEL=268;const size=()=>{r.setSize(innerWidth,innerHeight);cam.setViewOffset(innerWidth,innerHeight,-PANEL/2,0,innerWidth,innerHeight)};size();addEventListener('resize',size);
