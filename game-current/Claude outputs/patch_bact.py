import io,sys
p=sys.argv[1]; s=io.open(p,encoding='utf-8').read()
o="    t.act(u.id, { do: String(m.do || ''), card: String(m.card || ''), val: Number(m.val), suit: String(m.suit || '') });"
n="    t.act(u.id, { do: String(m.do || ''), card: String(m.card || ''), val: Number(m.val), suit: String(m.suit || ''), say: !!m.say,\n      kind: String(m.kind || ''), id: String(m.id || ''), cards: Array.isArray(m.cards) ? m.cards.slice(0, 8).map(String) : [] });"
assert s.count(o)==1; s=s.replace(o,n); io.open(p,'w',encoding='utf-8',newline='').write(s); print('bact ok')
