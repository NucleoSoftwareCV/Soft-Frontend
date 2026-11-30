const LABELS: Partial<Record<string, string>> = {
  'espiritualidad y energia': 'Espiritualidad y energía',
  'meditacion y mindfulness': 'Meditación y mindfulness',
  'nutricion y cocina': 'Nutrición y cocina',
  'sonido y vibracion': 'Sonido y vibración',
  meditacion: 'Meditación',
  motivacion: 'Motivación',
  nutricion: 'Nutrición',
  psicologia: 'Psicología',
};

export function specialtyLabel(name: string): string {
  return LABELS[name.trim().toLowerCase()] ?? name;
}
