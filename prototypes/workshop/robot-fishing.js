// Рыбалка у роботов: углепластиковая удочка и рыба, которая водится в городской реке.
import {Fishing} from './fishing.js';import {carbon} from './robot-tackle.js';import {air,foliage} from './city-light.js';
const FISH=['trout','perch','crucian','carp'];
export const riverside=()=>{const f=new Fishing(carbon,foliage,{above:air.above,sunCol:air.beam});f.kinds=FISH;f.g.traverse(o=>o.frustumCulled=false);return f};
