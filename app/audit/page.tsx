import type { Metadata } from 'next';
import AuditPage from '@/components/pages/audit';

export const metadata: Metadata = {
  title: 'Security Review | FAIR',
  description: 'Internal security review and on-chain regression for the FAIR protocol. Not a third-party audit.',
};

export default function Page() {
  return <AuditPage lang="en" />;
}
