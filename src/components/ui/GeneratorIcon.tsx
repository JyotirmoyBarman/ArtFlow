import { Droplets, Flower2, Hexagon, Mountain, Orbit, Snowflake, Sparkles, Waves, Wind, type LucideProps } from 'lucide-react';

const MAP = { Wind, Hexagon, Snowflake, Sparkles, Droplets, Flower2, Waves, Mountain, Orbit };

export function GeneratorIcon({ name, ...props }: { name: string } & LucideProps) {
  const Icon = MAP[name as keyof typeof MAP] ?? Sparkles;
  return <Icon {...props} />;
}
