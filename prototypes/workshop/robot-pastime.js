// Чем посетитель занимается на улице у роботов: летает на дроне у цеха и рыбачит в реке. Площадка дрона далеко от воды, поэтому предлагается всегда что-то одно.
import {Ride} from './drone-ride.js';import {Fishing} from './fishing.js';import {carbon} from './robot-tackle.js';import {air,foliage} from './city-light.js';
/** Кто водится в реке. */
const FISH=['trout','perch','crucian','carp'];
export class Pastime{
 constructor(cam,canvas){this.ride=new Ride(cam,canvas);this.fishing=new Fishing(carbon,foliage,{above:air.above,sunCol:air.beam});this.fishing.kinds=FISH;this.fishing.g.traverse(o=>o.frustumCulled=false)}
 /** Человек смотрит глазами дрона, а не своими. */
 get away(){return this.ride.away}
 /** Где летит дрон. На площадке ответа нет. */
 get flyer(){return this.ride.court.userData.flyer}
 get offer(){return this.ride.offer??this.fishing.offer}
 get busy(){return this.fishing.busy}
 get note(){return this.fishing.note}
 at(court){this.ride.at(court)}
 update(dt,walk,country){this.ride.update(dt,walk);if(!this.away)this.fishing.update(dt,walk,country)}
 act(){if(this.ride.offer)this.ride.act();else this.fishing.act()}
 stop(){this.ride.stop();this.fishing.stop()}
 live(dt){this.ride.live(dt)}
 /** Ставит камеру за дрон. */
 follow(dt){this.ride.follow(dt)}
 /** Даёт человеку в руки удочку. */
 pose(cam){this.fishing.pose(cam)}
 under(e,screen){return this.fishing.under(e,screen)}
 toss(ray,walk,country){if(!this.away)this.fishing.toss(ray,walk,country)}
}
