import type { Metadata } from 'next';
import { ReportWorkspace } from '@/components/ReportWorkspace';

export const metadata: Metadata = { title: 'বিপদ জানান · Report hazard' };

export default function ReportPage() {
  return <ReportWorkspace />;
}
