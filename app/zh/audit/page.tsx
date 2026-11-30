import AuditPage from '@/components/pages/audit';

export const metadata = {
  title: '安全审查 | FAIR',
  description: 'FAIR 协议内部安全审查与链上回归结果，非第三方审计。',
};

export default function Page() {
  return <AuditPage lang="zh" />;
}
