export interface Cut {
  title: string;
  file: string;
}
export const tracks: Cut[] = [
  'Signal Yard',
  'Courier Heat',
  'Red Oxide',
  'Counterweight',
  'Rooms Without Walls',
  'Sky Lease',
  'Idler Wheel',
  'Teeth of the Clock',
  'Root Radio',
  'Canopy Sprint',
  'Lost Property',
  'No Terminus',
  'Static Pressure',
  'Whiteout',
  'Aperture Array',
  'Parallax Drive',
  'Gardens in Reverse',
  'Impossible Bloom',
  'The Last Blue',
  'Higher Than Home',
].map((title, index) => ({ title, file: String(index).padStart(2, '0') + '.mp3' }));
