import { dict, type Lang } from '@/lib/i18n';

function renderTable(block: string, key: number) {
  const rows = block
    .trim()
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()))
    .filter((cells) => !cells.every((c) => /^:?-{2,}:?$/.test(c)));

  const [head, ...body] = rows;
  if (!head) return null;

  return (
    <div key={key} className="overflow-x-auto py-2">
      <table className="w-full border-collapse text-left text-xs sm:text-sm">
        <thead>
          <tr>
            {head.map((c, i) => (
              <th key={i} className="border-b border-black/15 px-2 py-2 font-semibold text-black/80">
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((r, ri) => (
            <tr key={ri}>
              {r.map((c, ci) => (
                <td key={ci} className="border-b border-black/5 px-2 py-1.5">
                  {c}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}


export default function HelpPage({ lang }: { lang: Lang }) {
  const t = dict[lang].help;

  return (
    <section className="mx-auto max-w-3xl px-6 py-20">
      <h1 className="text-3xl font-bold text-black">{t.title}</h1>
      <p className="mt-4 text-black/60">{t.lead}</p>

      <div className="mt-10 space-y-6">
        {t.faqs.map((f, i) => (
          <div key={i} className="rounded-lg border border-black/10 bg-white/60 p-5">
            <h2 className="text-base font-semibold text-black">
              {i + 1}. {f.q}
            </h2>
            <div className="mt-2 space-y-2 text-sm leading-6 text-black/60">
              {f.a.split('\n\n').map((para, j) => (para.trimStart().startsWith('|') ? renderTable(para, j) : <p key={j}>{para}</p>))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-lg border border-purple-700/20 bg-purple-50/60 p-5">
        <h2 className="text-base font-semibold text-purple-700">{t.contactTitle}</h2>
        <p className="mt-2 text-sm leading-6 text-black/60">{t.contactDesc}</p>
      </div>
    </section>
  );
}
