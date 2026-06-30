import { N } from './constants';
import { isZone, type GameMap } from './grid';
const FLAVOR = [
  'Local llama declares candidacy for mayor … pledges more grass …',
  'Scientists confirm: the sky in Microopolis is, in fact, blue …',
  "City council debates whether roundabouts are 'too European' …",
  'Weather report: pixelated with a chance of prosperity …',
  'Reticulating splines reported in sector 7 … officials unconcerned …',
  'Pigeon union demands more statues …',
  'Mysterious arrow cursor seen hovering over city … residents wave …',
];
interface Milestones { blackout: boolean; broke: boolean; garbage: boolean; pop: Set<number>; }
const POP_MILESTONES: Array<[number, string]> = [
  [100, 'Milestone: population reaches 100! A real village now …'],
  [500, 'Milestone: 500 citizens call Microopolis home! Town status achieved …'],
  [1500, 'Milestone: 1,500 residents! The mayor unveils a commemorative bench …'],
  [4000, 'CITY STATUS! 4,000 people and counting. You did it, Mayor …'],
];
export class NewsService {
  private queue: string[] = [];
  private milestones: Milestones = { blackout: false, broke: false, garbage: false, pop: new Set() };
  push(headline: string): void { this.queue.push(headline); }
  next(): string { return this.queue.shift() ?? FLAVOR[Math.floor(Math.random() * FLAVOR.length)]; }
  monthly(map: GameMap, pop: number, funds: number, wasteOk = true): void {
    let zones = 0, unpowered = 0;
    for (let y = 0; y < N; y++)
      for (let x = 0; x < N; x++) {
        const t = map[y][x];
        if (isZone(t.t)) { zones++; if (!t.powered) unpowered++; }
      }
    if (zones > 0 && unpowered > zones * 0.5 && !this.milestones.blackout) {
      this.milestones.blackout = true;
      this.push('BLACKOUT: most zones have no electricity! Build a coal plant and connect it with power lines or roads …');
    }
    if (unpowered === 0) this.milestones.blackout = false;
    if (!wasteOk && !this.milestones.garbage) {
      this.milestones.garbage = true;
      this.push('Garbage is piling up! Build a landfill or incinerator to handle the trash …');
    }
    if (wasteOk) this.milestones.garbage = false;
    if (funds < 0 && !this.milestones.broke) {
      this.milestones.broke = true;
      this.push('City treasury in the red! Advisors suggest panicking calmly …');
    }
    if (funds >= 0) this.milestones.broke = false;
    for (const [threshold, headline] of POP_MILESTONES) {
      if (pop >= threshold && !this.milestones.pop.has(threshold)) {
        this.milestones.pop.add(threshold);
        this.push(headline);
      }
    }
    if (Math.random() < 0.18) this.push(FLAVOR[Math.floor(Math.random() * FLAVOR.length)]);
  }
}
