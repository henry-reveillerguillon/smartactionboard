export type StorePreset = {
  id: string;
  label: string;
  cityId: string;
};

// POC multi-magasin: 1 magasin actif → 1 ville météo
export const storePresets: StorePreset[] = [
  { id: 'paris_opera', label: 'Paris-Opéra', cityId: 'paris' },
  { id: 'bordeaux_centre', label: 'Bordeaux-Centre', cityId: 'bordeaux' },
  { id: 'toulouse_capitole', label: 'Toulouse-Capitole', cityId: 'toulouse' },
];
