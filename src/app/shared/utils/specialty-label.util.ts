const LABELS: Partial<Record<string, string>> = {
  'espiritualidad y energia': 'Espiritualidad y energía',
  'meditacion y mindfulness': 'Meditación y mindfulness',
  'nutricion y cocina': 'Nutrición y cocina',
  'sonido y vibracion': 'Sonido y vibración',
  energia: 'Energía',
  meditacion: 'Meditación',
  motivacion: 'Motivación',
  nutricion: 'Nutrición',
  psicologia: 'Psicología',
  relajacion: 'Relajación',
};

export function specialtyLabel(name: string): string {
  return LABELS[name.trim().toLowerCase()] ?? name;
}
