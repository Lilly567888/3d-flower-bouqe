export type ExperiencePhase =
  | 'intro'
  | 'growing'
  | 'bloomed'
  | 'message'
  | 'surprise';

export interface GardenSettings {
  soundEnabled: boolean;
  breezeStrength: number; // 0.4 to 1.6
  hudVisible: boolean;
  admireMode: boolean;
}
