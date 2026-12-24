import re, sys
from pypdf import PdfReader

ROOT = r'D:\fair\web\public'
FILES = ['audit.pdf', 'audit-en.pdf', 'whitepaper.pdf', 'whitepaper-en.pdf']
BANNED = [
    '127.0.0.1', 'localhost', 'RPC unreachable', 'RPC 暂不可达', 'RPC 500', 'RPC 403',
    'missing env', '主网实际写入 slot 482,686,853',
    'latest mainnet executable write was at slot 482,686,853', 'upgrade_tx fKHaT7',
    'hpIm66jvWThwUkOX6a01JryWVoVibNvVW4PDNMKe2o4',
    '42815b1dfcc37813d1b982bfe70af89c449994100b472753862a0850fa41f513',
    'cUamVQt74qrCFee7dkTKYsl-LN5PKdCSUmQcUnkFqg8',
    '5491d31ad787a5b72f4b1afeec3c42cd9a749a8ce80620bff6ade751169f88e8',
]
AUDIT_REQUIRED = [
    'UuGbNMgUhCDny9JKRnhcdA9gLEEBFCHR12oFQvmq3i4',
    '5aaf48c8ee1dd053e0297befbe04267682b1723f0a63359519005975394a5320',
    '482,633,638', '482,677,425',
    'Fs9heSEr49F2LBB3AenptQc2aZguucsxzrteVmAzhyLi',
    'QZbJJkCKxK3esfVmkuSfctMNimkBvhSJ7tDUcLjqewUTwxn4q8s4afvwLwVJDnNNyc1fcMuX5pE6BzqR6jkPke2',
    '0eV5z4TUiM9l48VbCngHpp5dlFkdEMyuFhafkaYMEnA',
]

fails = 0
for name in FILES:
    path = ROOT + '\\' + name
    reader = PdfReader(path)
    text = '\n'.join((p.extract_text() or '') for p in reader.pages)
    flat = re.sub(r'\s+', '', text)
    urls = []
    for p in reader.pages:
        annots = p.get('/Annots') or []
        for a in annots:
            try:
                act = a.get_object().get('/A')
                if act and '/URI' in act:
                    urls.append(str(act['/URI']))
            except Exception:
                pass
    hits = []
    for b in BANNED:
        if b in text or re.sub(r'\s+', '', b) in flat:
            hits.append(b)
    bad_urls = [u for u in urls if re.search(r'(?:127\.0\.0\.1|localhost)', u, re.I)]
    print(f'{name}: pages={len(reader.pages)} chars={len(text)} links={len(urls)} banned_hits={hits} bad_urls={bad_urls[:3]}')
    if hits or bad_urls:
        fails += 1
    if name.startswith('audit'):
        miss = [s for s in AUDIT_REQUIRED if s not in text and re.sub(r'\s+', '', s) not in flat]
        manifest_urls = [u for u in urls if u.rstrip('/') == 'https://fairbackers.com/anchor-manifest.json']
        print(f'  audit_required_missing={miss} manifest_abs_links={len(manifest_urls)}')
        if miss or not manifest_urls:
            fails += 1

if fails:
    print(f'FAIL  {fails} PDF check(s) failed')
    sys.exit(1)
print('PASS  4 public PDFs clean')