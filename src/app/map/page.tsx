import type { Metadata } from 'next';
import { MapWorkspace } from '@/components/MapWorkspace';

export const metadata: Metadata = { title: 'মানচিত্র · Map' };

export default function MapPage() {
  return <MapWorkspace />;
}
