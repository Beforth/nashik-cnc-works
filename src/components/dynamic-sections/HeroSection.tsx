'use client';

import Hero from '@/src/components/Hero';

export type HeroSectionProps = {
  settings?: any;
  heroImages?: any[];
};

export default function HeroSection({ settings, heroImages }: HeroSectionProps) {
  return <Hero settings={settings} heroImages={heroImages} />;
}
